import firebase_admin
from firebase_admin import credentials, firestore, auth, messaging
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
import math

# ---------------- Logging ---------------- #
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

load_dotenv()

# ---------------- Firebase Setup ---------------- #
try:
    if os.path.exists("serviceAccountKey.json"):
        cred = credentials.Certificate("serviceAccountKey.json")
        firebase_admin.initialize_app(cred)
        logger.info("Firebase initialized from local file.")
    elif os.getenv("FIREBASE_SERVICE_ACCOUNT"):
        firebase_config = os.getenv("FIREBASE_SERVICE_ACCOUNT")
        cred_dict = json.loads(firebase_config)
        cred = credentials.Certificate(cred_dict)
        firebase_admin.initialize_app(cred)
        logger.info("Firebase initialized from environment variable.")
    else:
        logger.warning("Firebase not configured - running without DB persistence.")
        firebase_admin = None

    db = firestore.client() if firebase_admin else None

except Exception as e:
    logger.error(f"Firebase setup failed: {e}")
    db = None
    firebase_admin = None

# ---------------- Twilio Setup ---------------- #
try:
    twilio_account_sid = os.getenv("TWILIO_SID")
    twilio_auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    twilio_phone_number = os.getenv("TWILIO_FROM")

    if twilio_account_sid and twilio_auth_token and twilio_phone_number:
        twilio_client = Client(twilio_account_sid, twilio_auth_token)
        logger.info("Twilio SMS enabled.")
    else:
        twilio_client = None
        logger.warning("Twilio not configured - SMS disabled.")
except Exception as e:
    logger.error(f"Twilio setup failed: {e}")
    twilio_client = None

# ---------------- FastAPI App ---------------- #
app = FastAPI(title="SwiftAid API")
security = HTTPBearer()


# ---------------- Swagger Auth ---------------- #
def custom_openapi():
    if app.openapi_schema:
        return app.openapi_schema
    openapi_schema = get_openapi(
        title="SwiftAid API",
        version="0.2.0",
        description="Emergency routing, SOS, and notification API",
        routes=app.routes,
    )
    openapi_schema["components"]["securitySchemes"] = {
        "BearerAuth": {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"}
    }
    openapi_schema["security"] = [{"BearerAuth": []}]
    app.openapi_schema = openapi_schema
    return app.openapi_schema


app.openapi = custom_openapi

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
    if not firebase_admin:
        return "demo-user-id"

    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing token")

    id_token = auth_header.split(" ")[1]
    try:
        decoded = auth.verify_id_token(id_token)
        return decoded["uid"]
    except Exception as e:
        logger.error(f"Token verification failed: {e}")
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")


# ---------------- Models ---------------- #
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
    fcm_token: str = ""  # store device token for push notifications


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
            hospitals.append(
                {
                    "name": name,
                    "phone": phone,
                    "latitude": hlat,
                    "longitude": hlng,
                    "maps_link": f"https://maps.google.com/?q={hlat},{hlng}",
                }
            )
        return hospitals
    except Exception as e:
        logger.error(f"Hospital fetch error: {e}")
        return []


def get_nearby_ambulance_services(lat: float, lng: float, radius: int = 5000):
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
        return services
    except Exception as e:
        logger.error(f"Ambulance fetch error: {e}")
        return []


# ---------------- API Endpoints ---------------- #
@app.get("/")
async def root():
    return {"message": "SwiftAid Backend Running", "status": "active"}


@app.post("/sos")
async def trigger_sos(request: SOSRequest, uid: str = Depends(verify_token)):
    """Trigger emergency alert: sends SMS + creates FCM notifications."""
    try:
        hospitals = get_nearby_hospitals(request.location.lat, request.location.lng)
        ambulance_services = get_nearby_ambulance_services(request.location.lat, request.location.lng)

        # User profile + contacts
        user_profile, emergency_contacts, fcm_token = {}, [], None
        if db:
            profile_doc = db.collection("users").document(uid).get()
            if profile_doc.exists:
                user_profile = profile_doc.to_dict()
                fcm_token = user_profile.get("fcm_token")

            contacts_ref = db.collection("users").document(uid).collection("contacts")
            emergency_contacts = [doc.to_dict() for doc in contacts_ref.stream()]

        # Severity
        symptom_count = sum(request.symptoms)
        levels = [
            {"severity": "Low", "actions": "Monitor your condition."},
            {"severity": "Moderate", "actions": "Seek medical advice promptly."},
            {"severity": "High", "actions": "Seek urgent medical attention."},
            {"severity": "Critical", "actions": "Call ambulance immediately!"},
        ]
        level = min(symptom_count, len(levels) - 1)
        severity = levels[level]

        # Build message
        maps_link = f"https://maps.google.com/?q={request.location.lat},{request.location.lng}"
        message = (
            f"🚨 EMERGENCY ALERT - SwiftAid 🚨\n"
            f"Patient: {user_profile.get('name','Unknown')}\n"
            f"Location: {maps_link}\n"
            f"Severity: {severity['severity']}\n"
            f"Action: {severity['actions']}\n"
        )

        # Send SMS
        sms_sent = 0
        if twilio_client:
            for recipient in emergency_contacts + ambulance_services:
                phone = recipient.get("phone")
                if not phone:
                    continue
                try:
                    twilio_client.messages.create(body=message, from_=twilio_phone_number, to=phone)
                    sms_sent += 1
                except Exception as e:
                    logger.error(f"SMS failed: {e}")

        # Store + send notification
        notification_data = {
            "title": "🚨 Emergency Nearby!",
            "message": message,
            "location": request.location.dict(),
            "timestamp": datetime.utcnow(),
        }
        if db:
            db.collection("notifications").add(notification_data)

        if fcm_token:
            send_fcm_notification(fcm_token, "🚨 Emergency Alert", message, {"lat": str(request.location.lat), "lng": str(request.location.lng)})

        return {"success": True, "message": "Emergency alert processed!", "sms_sent": sms_sent}

    except Exception as e:
        logger.error(f"SOS trigger failed: {e}")
        raise HTTPException(status_code=500, detail="Emergency alert failed")


@app.post("/notify")
async def send_notification(notification: Notification, uid: str = Depends(verify_token)):
    """Create + send a notification manually."""
    try:
        if db:
            db.collection("notifications").add(notification.dict())

        # Optionally send push to user’s device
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
    """Fetch notifications within given radius."""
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
    """Save/update user profile + FCM token."""
    if not db:
        return {"message": "DB not available"}
    try:
        db.collection("users").document(uid).set(profile.dict(), merge=True)
        return {"message": "Profile updated", "profile": profile.dict()}
    except Exception as e:
        logger.error(f"Profile save failed: {e}")
        raise HTTPException(status_code=500, detail="Profile save failed")


@app.get("/profile")
async def get_profile(uid: str = Depends(verify_token)):
    if not db:
        return {"profile": {}}
    try:
        doc = db.collection("users").document(uid).get()
        return {"profile": doc.to_dict() if doc.exists else {}}
    except Exception as e:
        logger.error(f"Profile fetch failed: {e}")
        raise HTTPException(status_code=500, detail="Profile fetch failed")


@app.post("/contacts")
async def add_contact(contact: Contact, uid: str = Depends(verify_token)):
    if not db:
        return {"message": "DB not available"}
    try:
        db.collection("users").document(uid).collection("contacts").add(contact.dict())
        return {"message": "Contact added"}
    except Exception as e:
        logger.error(f"Add contact failed: {e}")
        raise HTTPException(status_code=500, detail="Add contact failed")


@app.get("/contacts")
async def get_contacts(uid: str = Depends(verify_token)):
    if not db:
        return {"contacts": []}
    try:
        docs = db.collection("users").document(uid).collection("contacts").stream()
        return {"contacts": [doc.to_dict() for doc in docs]}
    except Exception as e:
        logger.error(f"Get contacts failed: {e}")
        raise HTTPException(status_code=500, detail="Get contacts failed")


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
