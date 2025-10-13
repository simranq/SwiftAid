import firebase_admin
from firebase_admin import credentials, firestore, auth, messaging
from fastapi import FastAPI, HTTPException, Depends, status, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.openapi.utils import get_openapi
from pydantic import BaseModel
from typing import List, Optional
import uvicorn
from datetime import datetime
from dotenv import load_dotenv
import os
from twilio.rest import Client
import json
import logging
import requests
import math
import time

# ---------------- Logging ---------------- #
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(),
    ]
)
logger = logging.getLogger(__name__)

load_dotenv()

# ---------------- Configuration ---------------- #
DEMO_MODE = os.getenv("DEMO_MODE", "false").lower() == "true"

# ---------------- Firebase Setup ---------------- #
def initialize_firebase():
    """Robust Firebase initialization with error handling"""
    try:
        if os.path.exists("serviceAccountKey.json"):
            cred = credentials.Certificate("serviceAccountKey.json")
            firebase_admin.initialize_app(cred)
            logger.info("✅ Firebase initialized from local file.")
            return firestore.client()
        elif os.getenv("FIREBASE_SERVICE_ACCOUNT"):
            firebase_config = os.getenv("FIREBASE_SERVICE_ACCOUNT")
            try:
                cred_dict = json.loads(firebase_config)
                cred = credentials.Certificate(cred_dict)
                firebase_admin.initialize_app(cred)
                logger.info("✅ Firebase initialized from environment variable.")
                return firestore.client()
            except json.JSONDecodeError as e:
                logger.error(f"❌ Invalid FIREBASE_SERVICE_ACCOUNT JSON: {e}")
                return None
        else:
            logger.warning("⚠️ Firebase not configured - running without DB persistence.")
            return None
    except Exception as e:
        logger.error(f"❌ Firebase setup failed: {e}")
        return None

db = initialize_firebase()

# ---------------- Twilio Setup ---------------- #
try:
    twilio_account_sid = os.getenv("TWILIO_SID")
    twilio_auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    twilio_phone_number = os.getenv("TWILIO_FROM")

    if twilio_account_sid and twilio_auth_token and twilio_phone_number:
        twilio_client = Client(twilio_account_sid, twilio_auth_token)
        logger.info("✅ Twilio SMS enabled.")
    else:
        twilio_client = None
        logger.warning("⚠️ Twilio not configured - SMS disabled.")
except Exception as e:
    logger.error(f"❌ Twilio setup failed: {e}")
    twilio_client = None

# ---------------- FastAPI App ---------------- #
app = FastAPI(
    title="SwiftAid API",
    description="Emergency Response Backend API",
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

security = HTTPBearer()

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------- Security ---------------- #
async def verify_token(request: Request):
    """Verifies the Firebase Auth token from request header."""
    if not firebase_admin or DEMO_MODE:
        logger.info("🔧 Running in demo mode - bypassing authentication")
        return "demo-user-id"

    auth_header = request.headers.get("Authorization")
    if not auth_header:
        logger.error("❌ No Authorization header provided")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="Missing Authorization header"
        )
    
    if not auth_header.startswith("Bearer "):
        logger.error(f"❌ Invalid Authorization header format: {auth_header}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="Invalid token format. Use 'Bearer <token>'"
        )

    id_token = auth_header.split(" ")[1]
    if not id_token:
        logger.error("❌ Empty token after 'Bearer'")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="Empty token"
        )

    try:
        decoded = auth.verify_id_token(id_token)
        logger.info(f"✅ Token verified for user: {decoded['uid']}")
        return decoded["uid"]
    except Exception as e:
        logger.error(f"❌ Token verification failed: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail=f"Invalid token: {str(e)}"
        )

# ---------------- Models ---------------- #
class Location(BaseModel):
    lat: float
    lng: float

class SOSRequest(BaseModel):
    location: Location
    symptoms: List[int]

class ProfileUpdate(BaseModel):
    name: str = ""
    email: str = ""
    diseases: List[str] = []
    fcm_token: str = ""

class Contact(BaseModel):
    name: str
    phone: str

class Notification(BaseModel):
    title: str
    message: str
    location: Location
    timestamp: datetime = datetime.utcnow()

# ---------------- Utility Functions ---------------- #
def haversine(lat1, lon1, lat2, lon2):
    """Calculate distance (km) between two lat/lng points."""
    R = 6371
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    )
    return R * 2 * math.asin(math.sqrt(a))

def send_fcm_notification(token: str, title: str, body: str, data: dict = None):
    """Send push notification via Firebase Cloud Messaging."""
    try:
        message = messaging.Message(
            notification=messaging.Notification(title=title, body=body),
            data={k: str(v) for k, v in (data or {}).items()},
            token=token,
        )
        response = messaging.send(message)
        logger.info(f"✅ FCM notification sent: {response}")
        return True
    except Exception as e:
        logger.error(f"❌ FCM notification failed: {e}")
        return False

# ---------------- OSM Services ---------------- #
def get_nearby_hospitals(lat: float, lng: float, radius: int = 5000):
    """Get nearby hospitals with graceful degradation"""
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
        for element in data.get("elements", [])[:5]:
            name = element.get("tags", {}).get("name", "Unknown Hospital")
            phone = element.get("tags", {}).get("phone", "Not available")
            if "lat" in element and "lon" in element:
                hlat, hlng = element["lat"], element["lon"]
            elif "center" in element:
                hlat, hlng = element["center"]["lat"], element["center"]["lon"]
            else:
                continue
            hospitals.append({
                "name": name,
                "phone": phone,
                "latitude": hlat,
                "longitude": hlng,
                "maps_link": f"https://maps.google.com/?q={hlat},{hlng}",
            })
        logger.info(f"✅ Found {len(hospitals)} hospitals nearby")
        return hospitals
    except Exception as e:
        logger.error(f"❌ Hospital fetch error: {e}")
        return []

def get_nearby_ambulance_services(lat: float, lng: float, radius: int = 5000):
    """Get nearby ambulance services with graceful degradation"""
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
        services = []
        for element in data.get("elements", [])[:3]:
            name = element.get("tags", {}).get("name", "Ambulance Service")
            phone = element.get("tags", {}).get("phone", "911")
            if "lat" in element and "lon" in element:
                slat, slng = element["lat"], element["lon"]
            elif "center" in element:
                slat, slng = element["center"]["lat"], element["center"]["lon"]
            else:
                continue
            services.append({"name": name, "phone": phone, "latitude": slat, "longitude": slng})
        logger.info(f"✅ Found {len(services)} ambulance services nearby")
        return services
    except Exception as e:
        logger.error(f"❌ Ambulance fetch error: {e}")
        return []

# ---------------- API Endpoints ---------------- #
@app.get("/")
async def root():
    return {
        "message": "SwiftAid Backend Running", 
        "status": "active",
        "version": "2.0.0",
        "timestamp": datetime.utcnow().isoformat()
    }

@app.get("/health")
async def health_check():
    """Basic health check for monitoring"""
    return {
        "status": "healthy",
        "service": "SwiftAid Backend",
        "timestamp": datetime.utcnow().isoformat(),
        "firebase_configured": firebase_admin is not None,
        "twilio_configured": twilio_client is not None,
        "demo_mode": DEMO_MODE
    }

@app.get("/health/deep")
async def deep_health_check():
    """Comprehensive health check with service testing"""
    health_status = {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "services": {}
    }
    
    # Check Firebase
    try:
        if db:
            test_ref = db.collection('health_checks').document('test')
            test_ref.set({'timestamp': datetime.utcnow()})
            test_ref.delete()
            health_status["services"]["firestore"] = "connected"
        else:
            health_status["services"]["firestore"] = "demo_mode"
    except Exception as e:
        health_status["services"]["firestore"] = f"error: {str(e)}"
        health_status["status"] = "degraded"
    
    # Check Twilio
    try:
        if twilio_client:
            twilio_client.api.accounts(twilio_account_sid).fetch()
            health_status["services"]["twilio"] = "connected"
        else:
            health_status["services"]["twilio"] = "disabled"
    except Exception as e:
        health_status["services"]["twilio"] = f"error: {str(e)}"
        health_status["status"] = "degraded"
    
    # Check External APIs
    try:
        hospitals = get_nearby_hospitals(0, 0)
        health_status["services"]["overpass_api"] = "connected"
    except Exception as e:
        health_status["services"]["overpass_api"] = f"error: {str(e)}"
        health_status["status"] = "degraded"
    
    return health_status

@app.get("/public-test")
async def public_test_endpoint():
    """Public endpoint for testing without authentication"""
    return {
        "message": "Backend is working!",
        "status": "active",
        "timestamp": datetime.utcnow().isoformat(),
        "demo_mode": DEMO_MODE,
        "endpoints": {
            "docs": "/docs",
            "health": "/health",
            "deep_health": "/health/deep"
        }
    }

@app.post("/demo-token")
async def create_demo_token():
    """
    Create a demo Firebase token for testing
    WARNING: Disable in production by setting DEMO_MODE=false
    """
    if not DEMO_MODE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo mode disabled in production"
        )
    
    try:
        # Create a demo user
        demo_user = auth.create_user(
            email=f"demo_{int(time.time())}@swiftaid.com",
            password="demo123"
        )
        
        custom_token = auth.create_custom_token(demo_user.uid)
        
        return {
            "message": "Demo token created - FOR TESTING ONLY",
            "user_id": demo_user.uid,
            "custom_token": custom_token.decode('utf-8') if isinstance(custom_token, bytes) else custom_token,
            "warning": "This endpoint should be disabled in production"
        }
    except Exception as e:
        logger.error(f"Demo token creation failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to create demo token")

@app.post("/sos")
async def trigger_sos(request: SOSRequest, uid: str = Depends(verify_token)):    
    try:        
        try:
            hospitals = get_nearby_hospitals(request.location.lat, request.location.lng)
        except Exception as e:
            logger.error(f"Hospital fetch failed: {e}")
            hospitals = []
        
        try:
            ambulance_services = get_nearby_ambulance_services(request.location.lat, request.location.lng)
        except Exception as e:
            logger.error(f"Ambulance fetch failed: {e}")
            ambulance_services = []
        
        user_profile, emergency_contacts, fcm_token = {}, [], None
        if db:
            try:
                profile_doc = db.collection("users").document(uid).get()
                if profile_doc.exists:
                    user_profile = profile_doc.to_dict()
                    fcm_token = user_profile.get("fcm_token")

                contacts_ref = db.collection("users").document(uid).collection("contacts")
                emergency_contacts = [doc.to_dict() for doc in contacts_ref.stream()]
            except Exception as e:
                logger.error(f"User data fetch failed: {e}")

        # Calculate severity
        symptom_count = sum(request.symptoms)
        levels = [
            {"severity": "Low", "actions": "Monitor your condition."},
            {"severity": "Moderate", "actions": "Seek medical advice promptly."},
            {"severity": "High", "actions": "Seek urgent medical attention."},
            {"severity": "Critical", "actions": "Call ambulance immediately!"},
        ]
        level = min(symptom_count, len(levels) - 1)
        severity = levels[level]

        # Emergency message
        maps_link = f"https://maps.google.com/?q={request.location.lat},{request.location.lng}"
        message = (
            f"🚨 EMERGENCY ALERT - SwiftAid 🚨\n"
            f"Patient: {user_profile.get('name','Unknown')}\n"
            f"Location: {maps_link}\n"
            f"Severity: {severity['severity']}\n"
            f"Action: {severity['actions']}\n"
        )

        # SMS logic 
        sms_sent = 0
        if twilio_client:
            for recipient in emergency_contacts + ambulance_services:
                phone = recipient.get("phone")
                if not phone:
                    continue
                try:
                    twilio_client.messages.create(
                        body=message, 
                        from_=twilio_phone_number, 
                        to=phone
                    )
                    sms_sent += 1
                    logger.info(f"✅ SMS sent to {phone}")
                except Exception as e:
                    logger.error(f"❌ SMS failed for {phone}: {e}")

        # Store emergency data according to preferred structure
        if db:
            try:
                emergency_data = {
                    "uid": uid,
                    "location": {
                        "lat": request.location.lat,
                        "lng": request.location.lng
                    },
                    "predicted_severity": severity['severity'],
                    "recommended_actions": severity['actions'],
                    "sms_sent_count": sms_sent,
                    "hospitals_notified": [h["name"] for h in hospitals],
                    "symptoms": request.symptoms,
                    "timestamp": datetime.utcnow()  # Using timestamp instead of created_at
                }
                # Store in emergencies sub-collection under user
                db.collection('users').document(uid).collection('emergencies').add(emergency_data)
                logger.info("✅ Emergency data stored in Firestore with preferred structure")
            except Exception as e:
                logger.error(f"❌ Failed to store emergency data: {e}")
        
        # Send FCM notification
        if fcm_token:
            try:
                send_fcm_notification(
                    fcm_token, 
                    "🚨 Emergency Alert", 
                    message, 
                    {"lat": str(request.location.lat), "lng": str(request.location.lng)}
                )
            except Exception as e:
                logger.error(f"❌ FCM notification failed: {e}")

        return {
            "success": True, 
            "message": "Emergency alert processed!", 
            "sms_sent": sms_sent,
            "predicted_severity": severity['severity'],
            "recommended_actions": severity['actions'],
            "nearby_hospitals": hospitals,
            "nearby_ambulances": ambulance_services,
            "location_link": maps_link
        }

    except Exception as e:
        logger.error(f"❌ SOS trigger failed: {e}")
        return {
            "success": False,
            "message": "Emergency system temporarily unavailable",
            "fallback_advice": "Please call emergency services directly: 108",
            "error": str(e)
        }

@app.get("/nearby-help")
async def get_nearby_help(lat: float, lng: float, uid: str = Depends(verify_token)):
    """Get nearby hospitals and ambulance services"""
    try:
        hospitals = get_nearby_hospitals(lat, lng)
        ambulance_services = get_nearby_ambulance_services(lat, lng)
        
        return {
            "success": True,
            "nearby_hospitals": hospitals,
            "nearby_ambulances": ambulance_services,
            "user_location": {"lat": lat, "lng": lng}
        }
    except Exception as e:
        logger.error(f"Nearby help fetch failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch nearby help")

@app.post("/notify")
async def send_notification(notification: Notification, uid: str = Depends(verify_token)):
    """Create + send a notification"""
    try:
        # Store notification in top-level notifications collection
        if db:
            notification_data = notification.dict()
            notification_data["timestamp"] = datetime.utcnow()
            db.collection("notifications").add(notification_data)

        # Send FCM notification to user
        if db:
            profile_doc = db.collection("users").document(uid).get()
            if profile_doc.exists:
                fcm_token = profile_doc.to_dict().get("fcm_token")
                if fcm_token:
                    send_fcm_notification(fcm_token, notification.title, notification.message)

        return {"success": True, "notification": notification.dict()}
    except Exception as e:
        logger.error(f"Notification error: {e}")
        raise HTTPException(status_code=500, detail="Failed to send notification")

@app.get("/notifications/nearby")
async def get_nearby_notifications(lat: float, lng: float, radius_km: float = 5.0):
    """Fetch notifications within given radius"""
    try:
        if not db:
            return {"notifications": [], "count": 0}

        docs = db.collection("notifications").stream()
        nearby = []
        for doc in docs:
            data = doc.to_dict()
            nlat, nlng = data["location"]["lat"], data["location"]["lng"]
            if haversine(lat, lng, nlat, nlng) <= radius_km:
                nearby.append(data)

        return {"notifications": nearby, "count": len(nearby)}
    except Exception as e:
        logger.error(f"Fetch nearby notifications failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch notifications")

@app.put("/profile")
async def save_profile(profile: ProfileUpdate, uid: str = Depends(verify_token)):
    """Save/update user profile with preferred structure"""
    if not db:
        return {"message": "DB not available - running in demo mode"}
    try:
        # Prepare profile data according to preferred structure
        profile_data = profile.dict()
        profile_data["userId"] = uid
        profile_data["createdAt"] = datetime.utcnow().isoformat()
        
        # Remove fcm_token from the main profile data (we'll store it separately if needed)
        fcm_token = profile_data.pop("fcm_token", None)
        if fcm_token:
            profile_data["fcm_token"] = fcm_token
            
        db.collection("users").document(uid).set(profile_data, merge=True)
        logger.info(f"✅ Profile updated for user: {uid}")
        return {"message": "Profile updated", "profile": profile_data}
    except Exception as e:
        logger.error(f"Profile save failed: {e}")
        raise HTTPException(status_code=500, detail="Profile save failed")

@app.get("/profile")
async def get_profile(uid: str = Depends(verify_token)):
    if not db:
        return {"profile": {}, "demo_mode": True}
    try:
        doc = db.collection("users").document(uid).get()
        profile_data = doc.to_dict() if doc.exists else {}
        
        # Ensure the profile has the required fields
        if profile_data and "createdAt" not in profile_data:
            profile_data["createdAt"] = datetime.utcnow().isoformat()
            db.collection("users").document(uid).set(profile_data, merge=True)
            
        return {"profile": profile_data}
    except Exception as e:
        logger.error(f"Profile fetch failed: {e}")
        raise HTTPException(status_code=500, detail="Profile fetch failed")

@app.post("/contacts")
async def add_contact(contact: Contact, uid: str = Depends(verify_token)):
    """Add contact to user's contacts sub-collection"""
    if not db:
        return {"message": "DB not available - running in demo mode"}
    try:
        contact_data = contact.dict()
        db.collection("users").document(uid).collection("contacts").add(contact_data)
        logger.info(f"✅ Contact added for user: {uid}")
        return {"message": "Contact added"}
    except Exception as e:
        logger.error(f"Add contact failed: {e}")
        raise HTTPException(status_code=500, detail="Add contact failed")

@app.get("/contacts")
async def get_contacts(uid: str = Depends(verify_token)):
    """Get contacts from user's contacts sub-collection"""
    if not db:
        return {"contacts": [], "demo_mode": True}
    try:
        docs = db.collection("users").document(uid).collection("contacts").stream()
        contacts = [doc.to_dict() for doc in docs]
        return {"contacts": contacts, "count": len(contacts)}
    except Exception as e:
        logger.error(f"Get contacts failed: {e}")
        raise HTTPException(status_code=500, detail="Get contacts failed")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)