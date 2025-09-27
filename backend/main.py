import firebase_admin
from firebase_admin import credentials, firestore, auth
from fastapi import FastAPI, HTTPException, Depends, status, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.openapi.utils import get_openapi
from pydantic import BaseModel
from typing import List
import uvicorn
from datetime import datetime
from dotenv import load_dotenv
import os
from twilio.rest import Client
import json
import logging
import requests

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

load_dotenv()

# --- Firebase and Twilio Setup ---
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
        firebase_admin = None

    if firebase_admin:
        db = firestore.client()
    else:
        db = None

except Exception as e:
    logger.error(f"Firebase setup failed: {e}")
    db = None
    firebase_admin = None

# --- Twilio Setup ---
try:
    twilio_account_sid = os.getenv('TWILIO_SID')
    twilio_auth_token = os.getenv('TWILIO_AUTH_TOKEN')
    twilio_phone_number = os.getenv('TWILIO_FROM')

    if twilio_account_sid and twilio_auth_token and twilio_phone_number:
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
security = HTTPBearer()

# --- Swagger UI Authorization ---
def custom_openapi():
    if app.openapi_schema:
        return app.openapi_schema
    openapi_schema = get_openapi(
        title="SwiftAid API",
        version="0.1.0",
        description="Emergency routing and SOS API",
        routes=app.routes,
    )
    openapi_schema["components"]["securitySchemes"] = {
        "BearerAuth": {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT"
        }
    }
    openapi_schema["security"] = [{"BearerAuth": []}]
    app.openapi_schema = openapi_schema
    return app.openapi_schema

app.openapi = custom_openapi

# Enable CORS for the frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

#--- Security Dependency ---#
def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    decoded = auth.verify_id_token(token)
    return decoded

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
    # Skip auth if Firebase is not configured
    if not firebase_admin:
        return "demo-user-id"  # Return a demo user ID for testing
    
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

# --- OpenStreetMap Functions ---
def get_nearby_hospitals(lat: float, lng: float, radius: int = 5000):
    """Get nearby hospitals from OpenStreetMap"""
    try:
        url = "https://overpass-api.de/api/interpreter"
        query = f"""
        [out:json];
        (
          node["amenity"="hospital"](around:{radius},{lat},{lng});
          way["amenity"="hospital"](around:{radius},{lat},{lng});
          relation["amenity"="hospital"](around:{radius},{lat},{lng});
        );
        out center;
        """
        
        response = requests.post(url, data=query, timeout=10)
        data = response.json()
        
        hospitals = []
        for element in data.get('elements', [])[:5]:  # Limit to 5 results
            name = element.get('tags', {}).get('name', 'Unknown Hospital')
            address = element.get('tags', {}).get('addr:street', 'Address not available')
            phone = element.get('tags', {}).get('phone', 'Not available')
            
            # Get coordinates
            if 'lat' in element and 'lon' in element:
                hospital_lat = element['lat']
                hospital_lng = element['lon']
            elif 'center' in element:
                hospital_lat = element['center']['lat']
                hospital_lng = element['center']['lon']
            else:
                continue
                
            hospitals.append({
                'name': name,
                'address': address,
                'phone': phone,
                'latitude': hospital_lat,
                'longitude': hospital_lng,
                'maps_link': f"https://maps.google.com/?q={hospital_lat},{hospital_lng}"
            })
        
        return hospitals
        
    except Exception as e:
        logger.error(f"Error fetching hospitals from OSM: {e}")
        # Return mock data as fallback
        return [
            {
                'name': 'City General Hospital',
                'address': '123 Main Street',
                'phone': '+1234567890',
                'latitude': lat + 0.01,
                'longitude': lng + 0.01,
                'maps_link': f"https://maps.google.com/?q={lat+0.01},{lng+0.01}"
            }
        ]

def get_nearby_ambulance_services(lat: float, lng: float, radius: int = 5000):
    """Get nearby ambulance services from OpenStreetMap"""
    try:
        url = "https://overpass-api.de/api/interpreter"
        query = f"""
        [out:json];
        (
          node["amenity"="ambulance_station"](around:{radius},{lat},{lng});
          way["amenity"="ambulance_station"](around:{radius},{lat},{lng});
          relation["amenity"="ambulance_station"](around:{radius},{lat},{lng});
        );
        out center;
        """
        
        response = requests.post(url, data=query, timeout=10)
        data = response.json()
        
        ambulance_services = []
        for element in data.get('elements', [])[:3]:  # Limit to 3 results
            name = element.get('tags', {}).get('name', 'Ambulance Service')
            phone = element.get('tags', {}).get('phone', '911')  # Default to emergency number
            
            # Get coordinates
            if 'lat' in element and 'lon' in element:
                service_lat = element['lat']
                service_lng = element['lon']
            elif 'center' in element:
                service_lat = element['center']['lat']
                service_lng = element['center']['lon']
            else:
                continue
                
            ambulance_services.append({
                'name': name,
                'phone': phone,
                'latitude': service_lat,
                'longitude': service_lng
            })
        
        return ambulance_services
        
    except Exception as e:
        logger.error(f"Error fetching ambulance services from OSM: {e}")
        return []

# --- API Endpoints ---
@app.get("/")
async def root():
    return {"message": "SwiftAid Backend Running", "status": "active"}

@app.post("/sos")
async def trigger_sos(request: SOSRequest, uid: str = Depends(verify_token)):
    """Triggers an emergency alert with OpenStreetMap hospital data"""
    try:
        # Get nearby hospitals and ambulance services
        hospitals = get_nearby_hospitals(request.location.lat, request.location.lng)
        ambulance_services = get_nearby_ambulance_services(request.location.lat, request.location.lng)
        
        # Get user profile and contacts if Firebase is available
        user_profile = {}
        emergency_contacts = []
        
        if db:
            try:
                # Get user profile
                profile_doc = db.collection('users').document(uid).get()
                if profile_doc.exists:
                    user_profile = profile_doc.to_dict()
                
                # Get emergency contacts
                contacts_ref = db.collection('users').document(uid).collection('contacts')
                contacts_docs = contacts_ref.stream()
                emergency_contacts = [doc.to_dict() for doc in contacts_docs]
                
            except Exception as e:
                logger.error(f"Error fetching user data: {e}")

        # Perform Severity Analysis
        symptom_count = sum(request.symptoms)
        
        severity_levels = [
            {"severity": "Low", "actions": "Monitor your condition."},
            {"severity": "Low to Moderate", "actions": "Consider consulting a doctor."},
            {"severity": "Moderate", "actions": "Seek medical advice promptly."},
            {"severity": "High", "actions": "Seek urgent medical attention."},
            {"severity": "Very High", "actions": "Call an ambulance immediately."},
            {"severity": "Critical", "actions": "Call an ambulance immediately!"}
        ]
        
        level = min(symptom_count, len(severity_levels) - 1) 
        severity_result = severity_levels[level]
        
        # Create emergency message with hospital info
        maps_link = f"https://maps.google.com/?q={request.location.lat},{request.location.lng}"
        symptoms_map = ["Fever", "Cough", "Headache", "Chest Pain", "Breathing Difficulty"]
        present_symptoms = [symptoms_map[i] for i, present in enumerate(request.symptoms) if i < len(symptoms_map) and present]

        # Build hospital information string
        hospital_info = "\n🏥 Nearby Hospitals:\n"
        for i, hospital in enumerate(hospitals[:3], 1):
            hospital_info += f"{i}. {hospital['name']} - {hospital.get('phone', 'N/A')}\n"

        message = (
            f"🚨 EMERGENCY ALERT - SwiftAid 🚨\n\n"
            f"Patient: {user_profile.get('name', 'Unknown User')}\n"
            f"Location: {maps_link}\n"
            f"Symptoms: {', '.join(present_symptoms) if present_symptoms else 'None'}\n"
            f"Severity: {severity_result['severity']}\n"
            f"Action: {severity_result['actions']}\n"
            f"{hospital_info}"
        )

        # Truncate message if too long (SMS limit)
        if len(message) > 1600:
            message = message[:1597] + "..."

        # Send SMS to contacts and ambulance services
        sms_sent = 0
        all_recipients = emergency_contacts + ambulance_services

        if twilio_client:
            for recipient in all_recipients:
                try:
                    phone = recipient.get('phone', recipient.get('number', '')).strip()
                    name = recipient.get('name', 'Unknown')
                    
                    # Skip if phone is empty or invalid
                    if not phone or phone in ['Not available', 'N/A', 'null', 'undefined']:
                        logger.warning(f"Skipping {name} - invalid phone: {phone}")
                        continue
                        
                    # Clean and format phone number for Twilio
                    # Remove all non-digit characters first
                    phone = ''.join(filter(str.isdigit, phone))
                    
                    # Format for Indian numbers
                    if len(phone) == 10:
                        phone = '+91' + phone
                    elif len(phone) == 12 and phone.startswith('91'):
                        phone = '+' + phone
                    elif len(phone) == 13 and phone.startswith('+91'):
                        # Already correct format
                        pass
                    else:
                        logger.warning(f"Invalid phone format for {name}: {phone}")
                        continue
                    
                    # Double-check it starts with +
                    if not phone.startswith('+'):
                        logger.warning(f"Phone doesn't start with + for {name}: {phone}")
                        continue
                    
                    logger.info(f"Attempting to send SMS to {name} at {phone}")
                    
                    # Send SMS with detailed error handling
                    message_obj = twilio_client.messages.create(
                        body=message,
                        from_=twilio_phone_number,
                        to=phone
                    )
                    
                    sms_sent += 1
                    logger.info(f"✅ SMS sent to {name} at {phone}, SID: {message_obj.sid}")
                    
                except Exception as e:
                    logger.error(f"❌ Failed to send SMS to {recipient.get('name', 'Unknown')} at {phone}: {str(e)}")
                    # Log specific Twilio error details
                    if hasattr(e, 'code'):
                        logger.error(f"Twilio error code: {e.code}")
                    if hasattr(e, 'more_info'):
                        logger.error(f"Twilio more info: {e.more_info}")

            logger.info(f"📊 Total SMS sent successfully: {sms_sent}")
        else:
            logger.error("❌ Twilio client not configured properly")

        # Add a test SMS to your own number for debugging
        try:
            # Always send a test SMS to your verified number
            test_phone = "+917021753382"  # Your verified number
            test_message = "🚨 TEST: SwiftAid emergency alert system is working!"
            
            test_message_obj = twilio_client.messages.create(
                body=test_message,
                from_=twilio_phone_number,
                to=test_phone
            )
            logger.info(f"✅ Test SMS sent to {test_phone}, SID: {test_message_obj.sid}")
            
        except Exception as e:
            logger.error(f"❌ Test SMS failed: {str(e)}")
        # Log emergency to Firebase if available
        if db:
            try:
                emergencies_ref = db.collection('users').document(uid).collection('emergencies')
                new_emergency = {
                    "uid": uid,
                    "timestamp": datetime.now(),
                    "location": request.location.dict(),
                    "symptoms": request.symptoms,
                    "predicted_severity": severity_result['severity'],
                    "recommended_actions": severity_result['actions'],
                    "hospitals_notified": [h['name'] for h in hospitals],
                    "sms_sent_count": sms_sent
                }
                emergencies_ref.add(new_emergency)
            except Exception as e:
                logger.error(f"Error logging emergency: {e}")

        return {
            "success": True,
            "message": "Emergency alert processed!",
            "contacts_notified": sms_sent,
            "hospitals_found": len(hospitals),
            "ambulance_services": len(ambulance_services),
            "location_link": maps_link,
            "hospitals": hospitals[:3]  # Return first 3 hospitals to frontend
        }
        
    except Exception as e:
        logger.error(f"SOS trigger failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Emergency alert failed: {str(e)}"
        )

@app.put("/profile")
async def save_profile(profile_data: ProfileUpdate, uid: str = Depends(verify_token)):
    """Saves or updates user profile"""
    if not db:
        return {"message": "Profile saved locally (DB not available)", "profile": profile_data.dict()}
        
    try:
        user_ref = db.collection('users').document(uid)
        user_ref.set(profile_data.dict(), merge=True)
        return {"message": "Profile saved successfully.", "profile": profile_data.dict()}
    except Exception as e:
        logger.error(f"Save profile failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save profile: {e}"
        )

@app.get("/profile")
async def get_profile(uid: str = Depends(verify_token)):
    """Retrieves user profile"""
    if not db:
        return {"profile": {}}
        
    try:
        profile_doc = db.collection('users').document(uid).get()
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
    """Adds emergency contact"""
    if not db:
        return {"message": "Contact added locally (DB not available)"}
        
    try:
        user_contacts_ref = db.collection('users').document(uid).collection('contacts')
        user_contacts_ref.add(contact_data.dict())
        return {"message": "Contact added successfully."}
    except Exception as e:
        logger.error(f"Add contact failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to add contact: {e}"
        )

@app.get("/contacts")
async def get_contacts(uid: str = Depends(verify_token)):
    """Retrieves emergency contacts"""
    if not db:
        return {"contacts": [], "count": 0}
        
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

@app.get("/nearby-hospitals")
async def get_nearby_hospitals_endpoint(lat: float, lng: float):
    """API endpoint to get nearby hospitals"""
    try:
        hospitals = get_nearby_hospitals(lat, lng)
        return {
            "hospitals": hospitals,
            "count": len(hospitals),
            "user_location": {"lat": lat, "lng": lng}
        }
    except Exception as e:
        logger.error(f"Get nearby hospitals failed: {e}")
        return {"hospitals": [], "count": 0, "error": str(e)}


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)