import firebase_admin
from firebase_admin import credentials, firestore, auth
from fastapi import FastAPI, HTTPException, Depends, status, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
import uvicorn
from datetime import datetime
from dotenv import load_dotenv
import os
from twilio.rest import Client
import json
import logging

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

load_dotenv()

# --- Firebase and Twilio Setup ---
# Initialize Firebase Admin SDK
try:
    if os.path.exists("serviceAccountKey.json"):
        cred = credentials.Certificate("serviceAccountKey.json")
        firebase_admin.initialize_app(cred)
        logger.info("Firebase initialized from local file.")
    elif os.getenv('FIREBASE_SERVICE_ACCOUNT'):
        firebase_config = os.getenv('FIREBASE_SERVICE_ACCOUNT')
        cred_dict = json.loads(firebase_config)
        cred = credentials.Certificate(cred_dict)
        firebase_admin.initialize_app(cred)
        logger.info("Firebase initialized from environment variable.")
    else:
        logger.warning("Firebase not configured - running in basic mode without DB persistence.")

    db = firestore.client()
except Exception as e:
    logger.error(f"Firebase setup failed: {e}")
    db = None

# Initialize Twilio Client 
try:
    twilio_account_sid = os.getenv('TWILIO_SID')
    twilio_auth_token = os.getenv('TWILIO_AUTH_TOKEN')
    twilio_phone_number = os.getenv('TWILIO_FROM')
    ambulance_numbers_str = os.getenv('AMBULANCE_NUMBERS', '')
    
    if twilio_account_sid and twilio_auth_token:
        twilio_client = Client(twilio_account_sid, twilio_auth_token)
        logger.info("Twilio SMS enabled.")
    else:
        twilio_client = None
        logger.warning("Twilio not configured - SMS disabled.")
except Exception as e:
    logger.error(f"Twilio setup failed: {e}")
    twilio_client = None

# --- FastAPI App Configuration ---
app = FastAPI(title="SwiftAid API")

# Enable CORS for the frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic Data Models ---
class Location(BaseModel):
    lat: float
    lng: float

class SOSRequest(BaseModel):
    location: Location
    symptoms: List[int]

class ProfileUpdate(BaseModel):
    name: str = ""
    phone: str = ""
    medical_history: str = ""

class Contact(BaseModel):
    name: str
    phone: str

# --- Dependency to Verify Firebase Auth Token ---
async def verify_token(request: Request):
    """Verifies the Firebase Auth token from the request header."""
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization header missing or invalid."
        )
    
    id_token = auth_header.split(" ")[1]
    
    try:
        decoded_token = auth.verify_id_token(id_token)
        return decoded_token['uid']
    except Exception as e:
        logger.error(f"Token verification failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials."
        )

# --- API Endpoints ---
@app.get("/")
async def root():
    return {"message": "SwiftAid Backend Running", "status": "active"}

@app.post("/sos")
async def trigger_sos(request: SOSRequest, uid: str = Depends(verify_token)):
    """Triggers an emergency alert, analyzes severity, and logs to Firestore."""
    try:
        user_ref = db.collection('users').document(uid)
        
        # 1. Get emergency contacts from Firestore
        contacts_ref = user_ref.collection('contacts')
        contacts_docs = contacts_ref.stream()
        
        emergency_contacts = []
        for doc in contacts_docs:
            emergency_contacts.append(doc.to_dict())
            
        # 2. Get user's profile info
        profile_doc = user_ref.get()
        user_profile = profile_doc.to_dict() if profile_doc.exists else {}

        # 3. Perform Severity Analysis (now integrated)
        symptom_count = sum(request.symptoms)
        
        severity_levels = [
            {"severity": "Low", "actions": "Monitor your condition."},
            {"severity": "Low to Moderate", "actions": "Consider consulting a doctor."},
            {"severity": "Moderate", "actions": "Seek medical advice promptly."},
            {"severity": "High", "actions": "Seek urgent medical attention."},
            {"severity": "Very High", "actions": "Call an ambulance immediately."},
            {"severity": "Critical", "actions": "Call an ambulance immediately!"}
        ]
        
        level = min(symptom_count, 5)
        severity_result = severity_levels[level]

        # 4. Create a location link and message
        maps_link = f"https://maps.google.com/?q={request.location.lat},{request.location.lng}"
        symptoms_list = ["Fever", "Cough", "Headache", "Chest Pain", "Breathing Difficulty"]
        present_symptoms = [symptoms_list[i] for i, present in enumerate(request.symptoms) if present]
        
        message = (
            f"🚨 EMERGENCY: {user_profile.get('name', 'User')} needs help! "
            f"Location: {maps_link}. "
            f"Symptoms: {', '.join(present_symptoms) if present_symptoms else 'None'}. "
            f"Profile Phone: {user_profile.get('phone', 'N/A')}. "
            f"Medical History: {user_profile.get('medical_history', 'N/A')}. "
            f"Predicted Severity: {severity_result['severity']}. "
            f"Recommended Actions: {severity_result['actions']}"
        )

        # 5. Send SMS to contacts and ambulance numbers
        sms_sent = 0
        if twilio_client:
            all_recipients = emergency_contacts + [{'name': 'Ambulance', 'phone': p} for p in ambulance_numbers_str.split(',') if p]
            
            for recipient in all_recipients:
                try:
                    phone = recipient.get('phone', '').strip()
                    if phone:
                        twilio_client.messages.create(
                            body=message,
                            from_=twilio_phone_number,
                            to=phone
                        )
                        sms_sent += 1
                except Exception as e:
                    logger.error(f"Failed to send SMS to {recipient.get('name')}: {e}")

        # 6. Log the emergency to Firestore
        emergencies_ref = db.collection('emergencies')
        new_emergency = {
            "uid": uid,
            "timestamp": datetime.now(),
            "location": request.location.dict(),
            "symptoms": request.symptoms,
            "predicted_severity": severity_result['severity'],
            "recommended_actions": severity_result['actions'],
            "contacts_notified": [c.get('phone') for c in emergency_contacts],
            "sms_sent_count": sms_sent
        }
        await emergencies_ref.add(new_emergency)

        return {
            "message": "Emergency alert processed!",
            "contacts_notified": sms_sent,
            "location_link": maps_link
        }
    except Exception as e:
        logger.error(f"SOS trigger failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An error occurred: {e}"
        )

@app.put("/profile")
async def save_profile(profile_data: ProfileUpdate, uid: str = Depends(verify_token)):
    """Saves or updates a user's profile in Firestore."""
    try:
        user_ref = db.collection('users').document(uid)
        await user_ref.set(profile_data.dict(), merge=True)
        return {"message": "Profile saved successfully.", "profile": profile_data.dict()}
    except Exception as e:
        logger.error(f"Save profile failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save profile: {e}"
        )

@app.get("/profile")
async def get_profile(uid: str = Depends(verify_token)):
    """Retrieves a user's profile from Firestore."""
    try:
        profile_doc = await db.collection('users').document(uid).get()
        if not profile_doc.exists:
            return {"profile": {}}
        return {"profile": profile_doc.to_dict()}
    except Exception as e:
        logger.error(f"Get profile failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get profile: {e}"
        )

@app.post("/contacts")
async def add_contact(contact_data: Contact, uid: str = Depends(verify_token)):
    """Adds a new emergency contact to Firestore."""
    try:
        user_contacts_ref = db.collection('users').document(uid).collection('contacts')
        await user_contacts_ref.add(contact_data.dict())
        return {"message": "Contact added successfully."}
    except Exception as e:
        logger.error(f"Add contact failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to add contact: {e}"
        )

@app.get("/contacts")
async def get_contacts(uid: str = Depends(verify_token)):
    """Retrieves all emergency contacts for a user from Firestore."""
    try:
        user_contacts_ref = db.collection('users').document(uid).collection('contacts')
        contacts_docs = user_contacts_ref.stream()
        contacts = [doc.to_dict() for doc in contacts_docs]
        return {"contacts": contacts, "count": len(contacts)}
    except Exception as e:
        logger.error(f"Get contacts failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get contacts: {e}"
        )

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
