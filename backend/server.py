from fastapi import FastAPI, APIRouter, Depends, Header, HTTPException, Query, UploadFile, File
from fastapi.responses import Response
from fastapi.concurrency import run_in_threadpool
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import logging
import uuid
import hashlib
import secrets
from pathlib import Path
from typing import List, Optional, Annotated, Any
from datetime import datetime, timezone, timedelta

import bcrypt
import httpx
from pydantic import BaseModel, Field, BeforeValidator, EmailStr

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')
AI_MODEL_PROVIDER = "openai"
AI_MODEL = "gpt-5.4"

# Razorpay
import razorpay
import hmac
RAZORPAY_KEY_ID = os.environ.get('RAZORPAY_KEY_ID', '')
RAZORPAY_KEY_SECRET = os.environ.get('RAZORPAY_KEY_SECRET', '')
razorpay_client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET)) if RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET else None

# Emergent Object Storage
import requests as _requests
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "eventvexa"
_storage_key = None


def init_storage():
    global _storage_key
    if _storage_key:
        return _storage_key
    resp = _requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_LLM_KEY}, timeout=30)
    resp.raise_for_status()
    _storage_key = resp.json()["storage_key"]
    return _storage_key


def storage_put(path: str, data: bytes, content_type: str) -> dict:
    global _storage_key
    key = init_storage()
    resp = _requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type}, data=data, timeout=120,
    )
    if resp.status_code == 503:
        _storage_key = None
        key = init_storage()
        resp = _requests.put(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key, "Content-Type": content_type}, data=data, timeout=120,
        )
    resp.raise_for_status()
    return resp.json()


def storage_get(path: str):
    global _storage_key
    key = init_storage()
    resp = _requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    if resp.status_code == 503:
        _storage_key = None
        key = init_storage()
        resp = _requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Helpers / Base models
# ---------------------------------------------------------------------------
def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def ensure_aware(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


PyObjectId = Annotated[str, BeforeValidator(str)]


# ---------------------------------------------------------------------------
# Domain models
# ---------------------------------------------------------------------------
class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    auth_provider: str = "email"  # email | google
    role: str = "user"  # user | organizer
    interests: List[str] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=now_utc)


class Event(BaseModel):
    event_id: str
    title: str
    category: str
    description: str
    venue: str
    city: str
    date: str  # ISO string
    image_url: str
    price: float
    currency: str = "INR"
    organizer: str
    tags: List[str] = Field(default_factory=list)
    popularity: int = 0
    featured: bool = False
    rating: float = 0.0
    rating_count: int = 0


class Ticket(BaseModel):
    ticket_id: str
    user_id: str
    event_id: str
    event_title: str
    event_venue: str
    event_city: str
    event_date: str
    event_image: str
    section: str
    seat: str
    quantity: int
    price_paid: float
    currency: str = "INR"
    qr_data: str
    status: str = "confirmed"
    items: List[dict] = Field(default_factory=list)
    attendee_name: str = ""
    attendee_mobile: str = ""
    fees: float = 0.0
    purchased_at: datetime = Field(default_factory=now_utc)


# ---------------------------------------------------------------------------
# Request / response schemas
# ---------------------------------------------------------------------------
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    name: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class SessionRequest(BaseModel):
    session_id: str


class OtpRequest(BaseModel):
    mobile: str


class OtpVerify(BaseModel):
    mobile: str
    otp: str
    name: Optional[str] = None
    email: Optional[str] = None


class ReserveRequest(BaseModel):
    quantity: int = 1
    section: str = "GENERAL"


class BookItem(BaseModel):
    name: str
    price: float
    quantity: int


class BookRequest(BaseModel):
    date: Optional[str] = None
    items: List[BookItem]
    attendee_name: str = ""
    attendee_mobile: str = ""
    coupon: Optional[str] = None


class PaymentVerify(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class ChatRequest(BaseModel):
    message: str
    history: List[dict] = Field(default_factory=list)


class InterestsRequest(BaseModel):
    interests: List[str]


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    city: Optional[str] = None


# ---------------------------------------------------------------------------
# Auth utilities
# ---------------------------------------------------------------------------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))
    except Exception:
        return False


async def create_session(user_id: str) -> str:
    session_token = f"st_{uuid.uuid4().hex}{uuid.uuid4().hex}"
    await db.user_sessions.insert_one({
        "session_token": session_token,
        "user_id": user_id,
        "created_at": now_utc(),
        "expires_at": now_utc() + timedelta(days=7),
    })
    return session_token


def user_public(u: dict) -> dict:
    return {
        "user_id": u["user_id"],
        "email": u.get("email", ""),
        "name": u.get("name", ""),
        "picture": u.get("picture"),
        "mobile": u.get("mobile"),
        "city": u.get("city"),
        "wallet_balance": u.get("wallet_balance", 1500),
        "interests": u.get("interests", []),
        "favorites": u.get("favorites", []),
        "role": u.get("role", "user"),
        "auth_provider": u.get("auth_provider", "email"),
    }


async def get_current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization.split(" ", 1)[1].strip()
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    if ensure_aware(session["expires_at"]) < now_utc():
        raise HTTPException(status_code=401, detail="Session expired")
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


CurrentUser = Annotated[dict, Depends(get_current_user)]


# ---------------------------------------------------------------------------
# Auth routes
# ---------------------------------------------------------------------------
@api_router.post("/auth/register")
async def register(body: RegisterRequest):
    email = body.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists")
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    user = User(user_id=user_id, email=email, name=body.name.strip(), auth_provider="email")
    doc = user.model_dump()
    doc["password_hash"] = hash_password(body.password)
    await db.users.insert_one(doc)
    token = await create_session(user_id)
    return {"session_token": token, "user": user_public(doc)}


@api_router.post("/auth/login")
async def login(body: LoginRequest):
    email = body.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not user.get("password_hash") or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = await create_session(user["user_id"])
    return {"session_token": token, "user": user_public(user)}


@api_router.post("/auth/session")
async def google_session(body: SessionRequest):
    async with httpx.AsyncClient(timeout=15) as hc:
        resp = await hc.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": body.session_id},
        )
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    data = resp.json()
    email = data.get("email", "").lower().strip()
    name = data.get("name", email.split("@")[0])
    picture = data.get("picture")

    existing = await db.users.find_one({"email": email})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name or existing.get("name"), "picture": picture}},
        )
        user = await db.users.find_one({"user_id": user_id})
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user = User(user_id=user_id, email=email, name=name, picture=picture, auth_provider="google").model_dump()
        await db.users.insert_one(user)

    token = await create_session(user_id)
    return {"session_token": token, "user": user_public(user)}


TWILIO_SID = os.environ.get("TWILIO_ACCOUNT_SID")
TWILIO_TOKEN = os.environ.get("TWILIO_AUTH_TOKEN")
TWILIO_VERIFY = os.environ.get("TWILIO_VERIFY_SERVICE")
TWILIO_ENABLED = bool(TWILIO_SID and TWILIO_TOKEN and TWILIO_VERIFY)


def normalize_mobile(raw: str) -> str:
    digits = "".join(ch for ch in raw if ch.isdigit() or ch == "+")
    digits = digits.replace("+", "")
    if len(digits) == 10:
        return "+91" + digits
    if digits.startswith("91") and len(digits) == 12:
        return "+" + digits
    return "+" + digits


@api_router.post("/auth/otp/request")
async def otp_request(body: OtpRequest):
    mobile = normalize_mobile(body.mobile)
    if len(mobile) < 12:
        raise HTTPException(status_code=400, detail="Please enter a valid mobile number")

    existing = await db.otp_codes.find_one({"mobile": mobile}, sort=[("created_at", -1)])
    if existing and (now_utc() - ensure_aware(existing["created_at"])).total_seconds() < 30:
        raise HTTPException(status_code=429, detail="Please wait a moment before requesting another code")

    code = f"{secrets.randbelow(1000000):06d}"
    await db.otp_codes.delete_many({"mobile": mobile})
    await db.otp_codes.insert_one({
        "mobile": mobile,
        "code_hash": hashlib.sha256(code.encode()).hexdigest(),
        "attempts": 0,
        "created_at": now_utc(),
        "expires_at": now_utc() + timedelta(minutes=5),
    })

    if TWILIO_ENABLED:
        try:
            from twilio.rest import Client as TwilioClient
            tw = TwilioClient(TWILIO_SID, TWILIO_TOKEN)
            tw.verify.v2.services(TWILIO_VERIFY).verifications.create(to=mobile, channel="sms")
        except Exception as e:
            logger.error(f"Twilio send failed: {e}")
            raise HTTPException(status_code=502, detail="Could not send OTP right now")
        return {"sent": True, "dev_mode": False, "mobile": mobile}

    # Dev mode: no SMS provider configured — return code so the flow is testable.
    logger.info(f"[DEV OTP] {mobile} -> {code}")
    return {"sent": True, "dev_mode": True, "dev_otp": code, "mobile": mobile}


@api_router.post("/auth/otp/verify")
async def otp_verify(body: OtpVerify):
    mobile = normalize_mobile(body.mobile)

    if TWILIO_ENABLED:
        try:
            from twilio.rest import Client as TwilioClient
            tw = TwilioClient(TWILIO_SID, TWILIO_TOKEN)
            check = tw.verify.v2.services(TWILIO_VERIFY).verification_checks.create(to=mobile, code=body.otp)
            if check.status != "approved":
                raise HTTPException(status_code=401, detail="Invalid or expired code")
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(status_code=401, detail="Invalid or expired code")
    else:
        record = await db.otp_codes.find_one({"mobile": mobile}, sort=[("created_at", -1)])
        if not record:
            raise HTTPException(status_code=401, detail="Please request a code first")
        if ensure_aware(record["expires_at"]) < now_utc():
            raise HTTPException(status_code=401, detail="Code expired, please request a new one")
        if record.get("attempts", 0) >= 5:
            raise HTTPException(status_code=429, detail="Too many attempts, request a new code")
        if hashlib.sha256(body.otp.encode()).hexdigest() != record["code_hash"]:
            await db.otp_codes.update_one({"_id": record["_id"]}, {"$inc": {"attempts": 1}})
            raise HTTPException(status_code=401, detail="Incorrect code")

    await db.otp_codes.delete_many({"mobile": mobile})

    user = await db.users.find_one({"mobile": mobile})
    if not user:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        chosen_email = f"{mobile.replace('+', '')}@otp.eventra"
        if body.email and body.email.strip():
            candidate = body.email.strip().lower()
            if not await db.users.find_one({"email": candidate}):
                chosen_email = candidate
        user = User(
            user_id=user_id,
            email=chosen_email,
            name=(body.name or "").strip() or "Guest",
            auth_provider="mobile",
        ).model_dump()
        user["mobile"] = mobile
        user["wallet_balance"] = 1500
        await db.users.insert_one(user)
    else:
        if body.name and body.name.strip():
            await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"name": body.name.strip()}})
            user["name"] = body.name.strip()

    token = await create_session(user["user_id"])
    return {"session_token": token, "user": user_public(user)}


@api_router.get("/auth/me")
async def me(user: CurrentUser):
    return {"user": user_public(user)}


@api_router.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ", 1)[1].strip()
        await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


@api_router.post("/auth/interests")
async def set_interests(body: InterestsRequest, user: CurrentUser):
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"interests": body.interests}})
    user["interests"] = body.interests
    return {"user": user_public(user)}


@api_router.post("/auth/profile")
async def update_profile(body: ProfileUpdate, user: CurrentUser):
    updates = {}
    if body.name is not None:
        name = body.name.strip()
        if len(name) < 2:
            raise HTTPException(status_code=400, detail="Please enter a valid name")
        updates["name"] = name
    if body.city is not None:
        updates["city"] = body.city.strip()
    if updates:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": updates})
        user.update(updates)
    return {"user": user_public(user)}


@api_router.post("/auth/avatar")
async def upload_avatar(user: CurrentUser, file: UploadFile = File(...)):
    data = await file.read()
    if len(data) > 8 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image too large (max 8MB)")
    ext = "jpg"
    ct = file.content_type or "image/jpeg"
    if "png" in ct:
        ext = "png"
    elif "webp" in ct:
        ext = "webp"
    path = f"{APP_NAME}/uploads/{user['user_id']}/{uuid.uuid4().hex}.{ext}"
    try:
        await run_in_threadpool(storage_put, path, data, ct)
    except Exception as e:
        logger.error(f"Avatar upload failed: {e}")
        raise HTTPException(status_code=502, detail="Upload failed, please try again")
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"picture": path}})
    user["picture"] = path
    return {"user": user_public(user), "path": path}


@api_router.get("/files/{path:path}")
async def serve_file(path: str, token: Optional[str] = Query(None), authorization: Optional[str] = Header(None)):
    tok = token
    if not tok and authorization and authorization.startswith("Bearer "):
        tok = authorization.split(" ", 1)[1].strip()
    if not tok:
        raise HTTPException(status_code=401, detail="Not authenticated")
    session = await db.user_sessions.find_one({"session_token": tok}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    # Ownership: uploads path is {app}/uploads/{user_id}/...
    parts = path.split("/")
    if len(parts) >= 3 and parts[1] == "uploads" and parts[2] != session["user_id"]:
        raise HTTPException(status_code=403, detail="Forbidden")
    try:
        content, ctype = await run_in_threadpool(storage_get, path)
    except Exception:
        raise HTTPException(status_code=404, detail="File not found")
    return Response(content=content, media_type=ctype, headers={"Cache-Control": "public, max-age=86400"})


# ---------------------------------------------------------------------------
# Events
# ---------------------------------------------------------------------------
CATEGORIES = ["Music", "Tech", "Sports", "Arts", "Comedy", "Food"]


@api_router.get("/categories")
async def get_categories():
    return {"categories": CATEGORIES}


@api_router.get("/events")
async def list_events(
    q: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    city: Optional[str] = Query(None),
):
    query: dict = {}
    if category and category.lower() != "all":
        query["category"] = category
    if city and city.lower() != "all":
        query["city"] = city
    if q:
        query["$or"] = [
            {"title": {"$regex": q, "$options": "i"}},
            {"description": {"$regex": q, "$options": "i"}},
            {"venue": {"$regex": q, "$options": "i"}},
            {"city": {"$regex": q, "$options": "i"}},
            {"tags": {"$regex": q, "$options": "i"}},
        ]
    events = await db.events.find(query, {"_id": 0}).sort("date", 1).to_list(200)
    return {"events": events}


@api_router.get("/cities")
async def get_cities():
    cities = await db.events.distinct("city")
    return {"cities": sorted(cities)}


@api_router.get("/events/{event_id}")
async def get_event(event_id: str):
    event = await db.events.find_one({"event_id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    return {"event": event}


# ---------------------------------------------------------------------------
# Favorites (discovery parity with web — heart button)
# ---------------------------------------------------------------------------
@api_router.get("/favorites")
async def list_favorites(user: CurrentUser):
    ids = user.get("favorites", [])
    events = await db.events.find({"event_id": {"$in": ids}}, {"_id": 0}).to_list(200)
    return {"event_ids": ids, "events": events}


@api_router.post("/events/{event_id}/favorite")
async def toggle_favorite(event_id: str, user: CurrentUser):
    event = await db.events.find_one({"event_id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    favorites = user.get("favorites", [])
    if event_id in favorites:
        await db.users.update_one({"user_id": user["user_id"]}, {"$pull": {"favorites": event_id}})
        favorited = False
    else:
        await db.users.update_one({"user_id": user["user_id"]}, {"$addToSet": {"favorites": event_id}})
        favorited = True
    return {"favorited": favorited, "event_id": event_id}


# ---------------------------------------------------------------------------
# Tickets
# ---------------------------------------------------------------------------
@api_router.post("/events/{event_id}/reserve")
async def reserve_ticket(event_id: str, body: ReserveRequest, user: CurrentUser):
    event = await db.events.find_one({"event_id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    qty = max(1, min(10, body.quantity))
    ticket_id = f"tk_{uuid.uuid4().hex[:14]}"
    seat_hash = hashlib.sha256(ticket_id.encode()).hexdigest()[:6].upper()
    row = chr(65 + (int(seat_hash, 16) % 20))
    num = (int(seat_hash, 16) % 40) + 1
    ticket = Ticket(
        ticket_id=ticket_id,
        user_id=user["user_id"],
        event_id=event_id,
        event_title=event["title"],
        event_venue=event["venue"],
        event_city=event["city"],
        event_date=event["date"],
        event_image=event["image_url"],
        section=body.section.upper(),
        seat=f"{row}{num}",
        quantity=qty,
        price_paid=round(event["price"] * qty, 2),
        currency=event.get("currency", "INR"),
        qr_data=f"EVENTRA|{ticket_id}|{user['user_id']}|{event_id}",
    )
    await db.tickets.insert_one(ticket.model_dump())
    await db.events.update_one({"event_id": event_id}, {"$inc": {"popularity": qty}})
    out = ticket.model_dump()
    out["purchased_at"] = out["purchased_at"].isoformat()
    return {"ticket": out}


@api_router.post("/events/{event_id}/book")
async def book_tickets(event_id: str, body: BookRequest, user: CurrentUser):
    event = await db.events.find_one({"event_id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    selected = [i for i in body.items if i.quantity > 0]
    total_qty = sum(i.quantity for i in selected)
    if total_qty == 0:
        raise HTTPException(status_code=400, detail="Please select at least one ticket")
    if total_qty > 20:
        raise HTTPException(status_code=400, detail="Maximum 20 tickets per booking")

    subtotal = round(sum(i.price * i.quantity for i in selected), 2)
    fees = 50.0 if subtotal > 0 else 0.0
    total = round(subtotal + fees, 2)

    ticket_id = f"tk_{uuid.uuid4().hex[:14]}"
    seat_hash = hashlib.sha256(ticket_id.encode()).hexdigest()[:6].upper()
    row = chr(65 + (int(seat_hash, 16) % 20))
    num = (int(seat_hash, 16) % 40) + 1
    summary = ", ".join(f"{i.name} ×{i.quantity}" for i in selected)

    ticket = Ticket(
        ticket_id=ticket_id,
        user_id=user["user_id"],
        event_id=event_id,
        event_title=event["title"],
        event_venue=event["venue"],
        event_city=event["city"],
        event_date=body.date or event["date"],
        event_image=event["image_url"],
        section=summary,
        seat=f"{row}{num}",
        quantity=total_qty,
        price_paid=total,
        currency=event.get("currency", "INR"),
        qr_data=f"EVENTRA|{ticket_id}|{user['user_id']}|{event_id}",
        items=[i.model_dump() for i in selected],
        attendee_name=body.attendee_name.strip(),
        attendee_mobile=body.attendee_mobile.strip(),
        fees=fees,
    )
    await db.tickets.insert_one(ticket.model_dump())
    await db.events.update_one({"event_id": event_id}, {"$inc": {"popularity": total_qty}})
    out = ticket.model_dump()
    out["purchased_at"] = out["purchased_at"].isoformat()
    return {"ticket": out, "subtotal": subtotal, "fees": fees, "total": total}


# ---------------------------------------------------------------------------
# Razorpay payments
# ---------------------------------------------------------------------------
def _server_unit_price(event: dict, item_name: str) -> float:
    """Trusted unit price derived from the event — never trust client price."""
    base = float(event.get("price", 0))
    if "vip" in item_name.lower():
        return round(base * 2)
    return base


def _compute_booking(event: dict, body: BookRequest):
    selected = [i for i in body.items if i.quantity > 0]
    total_qty = sum(i.quantity for i in selected)
    if total_qty == 0:
        raise HTTPException(status_code=400, detail="Please select at least one ticket")
    if total_qty > 20:
        raise HTTPException(status_code=400, detail="Maximum 20 tickets per booking")
    subtotal = round(sum(_server_unit_price(event, i.name) * i.quantity for i in selected), 2)
    fees = 50.0 if subtotal > 0 else 0.0
    total = round(subtotal + fees, 2)
    return selected, total_qty, subtotal, fees, total


async def _create_ticket_for_booking(event: dict, event_id: str, user: dict, body: BookRequest,
                                     selected, total_qty, subtotal, fees, total,
                                     payment_id: Optional[str] = None) -> dict:
    ticket_id = f"tk_{uuid.uuid4().hex[:14]}"
    seat_hash = hashlib.sha256(ticket_id.encode()).hexdigest()[:6].upper()
    row = chr(65 + (int(seat_hash, 16) % 20))
    num = (int(seat_hash, 16) % 40) + 1
    summary = ", ".join(f"{i.name} ×{i.quantity}" for i in selected)
    ticket = Ticket(
        ticket_id=ticket_id,
        user_id=user["user_id"],
        event_id=event_id,
        event_title=event["title"],
        event_venue=event["venue"],
        event_city=event["city"],
        event_date=body.date or event["date"],
        event_image=event["image_url"],
        section=summary,
        seat=f"{row}{num}",
        quantity=total_qty,
        price_paid=total,
        currency=event.get("currency", "INR"),
        qr_data=f"EVENTVEXA|{ticket_id}|{user['user_id']}|{event_id}",
        items=[i.model_dump() for i in selected],
        attendee_name=body.attendee_name.strip(),
        attendee_mobile=body.attendee_mobile.strip(),
        fees=fees,
    )
    doc = ticket.model_dump()
    if payment_id:
        doc["payment_id"] = payment_id
    await db.tickets.insert_one(doc)
    await db.events.update_one({"event_id": event_id}, {"$inc": {"popularity": total_qty}})
    out = ticket.model_dump()
    out["purchased_at"] = out["purchased_at"].isoformat()
    if payment_id:
        out["payment_id"] = payment_id
    return out


@api_router.post("/payments/razorpay/order")
async def create_razorpay_order(event_id: str, body: BookRequest, user: CurrentUser):
    if razorpay_client is None:
        raise HTTPException(status_code=503, detail="Payments are not configured")
    event = await db.events.find_one({"event_id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    selected, total_qty, subtotal, fees, total = _compute_booking(event, body)
    if total <= 0:
        raise HTTPException(status_code=400, detail="This is a free event; no payment required")

    amount_paise = int(round(total * 100))
    receipt = f"evx_{uuid.uuid4().hex[:16]}"
    order = razorpay_client.order.create({
        "amount": amount_paise,
        "currency": event.get("currency", "INR"),
        "receipt": receipt,
        "notes": {"event_id": event_id, "user_id": user["user_id"]},
    })

    await db.payment_orders.insert_one({
        "razorpay_order_id": order["id"],
        "user_id": user["user_id"],
        "event_id": event_id,
        "amount": amount_paise,
        "currency": event.get("currency", "INR"),
        "status": "created",
        "booking": body.model_dump(),
        "created_at": now_utc(),
    })

    return {
        "order_id": order["id"],
        "amount": amount_paise,
        "currency": event.get("currency", "INR"),
        "key_id": RAZORPAY_KEY_ID,
        "subtotal": subtotal,
        "fees": fees,
        "total": total,
    }


@api_router.post("/payments/razorpay/verify")
async def verify_razorpay_payment(body: PaymentVerify, user: CurrentUser):
    if razorpay_client is None:
        raise HTTPException(status_code=503, detail="Payments are not configured")

    saved = await db.payment_orders.find_one({"razorpay_order_id": body.razorpay_order_id})
    if not saved or saved.get("user_id") != user["user_id"]:
        raise HTTPException(status_code=404, detail="Unknown payment order")

    # Verify signature using the server-stored order id
    message = f"{saved['razorpay_order_id']}|{body.razorpay_payment_id}"
    expected = hmac.new(RAZORPAY_KEY_SECRET.encode(), message.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, body.razorpay_signature):
        raise HTTPException(status_code=400, detail="Invalid payment signature")

    # Idempotent: if already paid, return the existing ticket
    if saved.get("status") == "paid" and saved.get("ticket_id"):
        existing = await db.tickets.find_one({"ticket_id": saved["ticket_id"]}, {"_id": 0})
        if existing:
            if isinstance(existing.get("purchased_at"), datetime):
                existing["purchased_at"] = existing["purchased_at"].isoformat()
            return {"ticket": existing, "status": "paid"}

    event = await db.events.find_one({"event_id": saved["event_id"]}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    book_body = BookRequest(**saved["booking"])
    selected, total_qty, subtotal, fees, total = _compute_booking(event, book_body)
    out = await _create_ticket_for_booking(
        event, saved["event_id"], user, book_body,
        selected, total_qty, subtotal, fees, total,
        payment_id=body.razorpay_payment_id,
    )
    await db.payment_orders.update_one(
        {"razorpay_order_id": saved["razorpay_order_id"]},
        {"$set": {"status": "paid", "razorpay_payment_id": body.razorpay_payment_id,
                   "ticket_id": out["ticket_id"], "paid_at": now_utc()}},
    )
    return {"ticket": out, "status": "paid"}


@api_router.get("/payments/history")
async def payment_history(user: CurrentUser):
    tickets = await db.tickets.find({"user_id": user["user_id"]}, {"_id": 0}).sort("purchased_at", -1).to_list(300)
    history = []
    for t in tickets:
        pa = t.get("purchased_at")
        history.append({
            "id": t["ticket_id"],
            "event_id": t.get("event_id"),
            "event_title": t.get("event_title", ""),
            "event_image": t.get("event_image", ""),
            "amount": t.get("price_paid", 0),
            "fees": t.get("fees", 0),
            "quantity": t.get("quantity", 1),
            "section": t.get("section", ""),
            "currency": t.get("currency", "INR"),
            "status": t.get("status", "confirmed"),
            "method": "Razorpay" if t.get("payment_id") else "Free",
            "purchased_at": pa.isoformat() if isinstance(pa, datetime) else pa,
        })
    total_spent = round(sum(h["amount"] for h in history), 2)
    return {"history": history, "total_spent": total_spent, "count": len(history)}


@api_router.get("/tickets/{ticket_id}")
async def get_ticket(ticket_id: str, user: CurrentUser):
    t = await db.tickets.find_one({"ticket_id": ticket_id, "user_id": user["user_id"]}, {"_id": 0})
    if not t:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if isinstance(t.get("purchased_at"), datetime):
        t["purchased_at"] = t["purchased_at"].isoformat()
    return {"ticket": t}


@api_router.get("/tickets")
async def my_tickets(user: CurrentUser):
    tickets = await db.tickets.find({"user_id": user["user_id"]}, {"_id": 0}).sort("purchased_at", -1).to_list(200)
    for t in tickets:
        if isinstance(t.get("purchased_at"), datetime):
            t["purchased_at"] = t["purchased_at"].isoformat()
    return {"tickets": tickets}


# ---------------------------------------------------------------------------
# AI features
# ---------------------------------------------------------------------------
def _compact_events(events: List[dict]) -> str:
    lines = []
    for e in events:
        lines.append(
            f'{e["event_id"]} | {e["title"]} | {e["category"]} | {e["city"]} | {e["date"][:10]} | ₹{e["price"]:.0f} | tags: {", ".join(e.get("tags", []))}'
        )
    return "\n".join(lines)


async def _llm_json(system: str, prompt: str) -> Optional[dict]:
    if not EMERGENT_LLM_KEY:
        return None
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"tickerai_{uuid.uuid4().hex[:8]}",
            system_message=system,
        ).with_model(AI_MODEL_PROVIDER, AI_MODEL)
        resp = await chat.send_message(UserMessage(text=prompt))
        text = resp if isinstance(resp, str) else str(resp)
        text = text.strip()
        if "```" in text:
            text = text.split("```")[1]
            if text.startswith("json"):
                text = text[4:]
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1:
            return json.loads(text[start:end + 1])
    except Exception as e:
        logger.error(f"LLM error: {e}")
    return None


@api_router.get("/recommendations")
async def recommendations(user: CurrentUser):
    events = await db.events.find({}, {"_id": 0}).to_list(200)
    interests = user.get("interests", [])
    tickets = await db.tickets.find({"user_id": user["user_id"]}, {"_id": 0, "event_title": 1, "event_id": 1}).to_list(50)
    past = ", ".join(t.get("event_title", "") for t in tickets) or "none yet"

    system = (
        "You are Eventra's recommendation engine for a live-events ticketing app. "
        "Pick the best events for this user and return STRICT JSON only."
    )
    prompt = (
        f"User interests: {', '.join(interests) if interests else 'unknown'}.\n"
        f"Events previously attended/booked: {past}.\n\n"
        f"Available events (id | title | category | city | date | price | tags):\n{_compact_events(events)}\n\n"
        'Return JSON: {"picks":[{"event_id":"...","reason":"short punchy reason under 12 words"}]}. '
        "Choose 4 to 6 best matches, most relevant first."
    )
    result = await _llm_json(system, prompt)

    by_id = {e["event_id"]: e for e in events}
    recs = []
    if result and isinstance(result.get("picks"), list):
        for p in result["picks"]:
            ev = by_id.get(p.get("event_id"))
            if ev:
                recs.append({"event": ev, "reason": p.get("reason", "Recommended for you")})
    if not recs:
        # fallback: most popular
        popular = sorted(events, key=lambda e: e.get("popularity", 0), reverse=True)[:5]
        recs = [{"event": e, "reason": "Trending right now"} for e in popular]
    return {"recommendations": recs}


@api_router.post("/ai/chat")
async def ai_chat(body: ChatRequest, user: CurrentUser):
    events = await db.events.find({}, {"_id": 0}).to_list(200)
    by_id = {e["event_id"]: e for e in events}

    history_text = ""
    for h in body.history[-6:]:
        role = "User" if h.get("role") == "user" else "Assistant"
        history_text += f"{role}: {h.get('content', '')}\n"

    system = (
        "You are Eventra, a friendly, energetic event-discovery assistant inside a ticketing app. "
        "Help users find live events (concerts, tech, sports, arts, comedy, food). "
        "Be concise and conversational. Always answer using ONLY the events in the catalog. "
        "Return STRICT JSON only, no markdown."
    )
    prompt = (
        f"Event catalog (id | title | category | city | date | price | tags):\n{_compact_events(events)}\n\n"
        f"Conversation so far:\n{history_text}\n"
        f"User: {body.message}\n\n"
        'Return JSON: {"reply":"a warm, helpful 1-3 sentence reply","event_ids":["ids of up to 4 matching events"]}. '
        "If nothing matches, return an empty event_ids list and suggest broadening the search."
    )
    result = await _llm_json(system, prompt)

    if not result:
        reply = "I'm having trouble reaching my brain right now. Try browsing the Discover tab in the meantime!"
        matched: List[dict] = []
    else:
        reply = result.get("reply", "Here are some events you might like.")
        matched = [by_id[i] for i in result.get("event_ids", []) if i in by_id]

    # persist chat
    await db.chat_messages.insert_many([
        {"user_id": user["user_id"], "role": "user", "content": body.message, "created_at": now_utc()},
        {"user_id": user["user_id"], "role": "assistant", "content": reply, "created_at": now_utc()},
    ])
    return {"reply": reply, "events": matched}


# ---------------------------------------------------------------------------
# Seed & startup
# ---------------------------------------------------------------------------
SEED_VERSION = 2

SEED_EVENTS = [
    {
        "title": "Standup Comedy Tour: Live", "category": "Comedy",
        "description": "India's sharpest comics on one stage for a no-holds-barred night of stand-up. Two cities, two unforgettable shows — expect crowd work, fresh material, and zero filler.",
        "venue": "Comedy Arena", "city": "Mumbai", "date": "2026-08-21T20:00:00Z",
        "image_url": "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?crop=entropy&cs=srgb&fm=jpg&q=85&w=940",
        "price": 399, "organizer": "LOL Live", "tags": ["comedy", "standup", "nightlife"],
        "popularity": 340, "featured": True, "rating": 4.6, "rating_count": 128,
    },
    {
        "title": "Sufi Nights: Live Concert", "category": "Music",
        "description": "An intimate evening of soul-stirring Sufi music under the stars. Traditional qawwali reimagined with a live ensemble that will leave you spellbound.",
        "venue": "Riverside Amphitheatre", "city": "Ahmedabad", "date": "2026-08-22T19:30:00Z",
        "image_url": "https://images.pexels.com/photos/26447525/pexels-photo-26447525.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
        "price": 799, "organizer": "Raag Collective", "tags": ["sufi", "concert", "live"],
        "popularity": 410, "featured": True, "rating": 4.5, "rating_count": 92,
    },
    {
        "title": "T20 Premier Clash", "category": "Sports",
        "description": "The biggest rivalry in the league comes to town. Ninety minutes of edge-of-your-seat cricket under floodlights, with a full fan festival before the toss.",
        "venue": "Narendra Stadium", "city": "Ahmedabad", "date": "2026-08-29T18:00:00Z",
        "image_url": "https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?crop=entropy&cs=srgb&fm=jpg&q=85&w=940",
        "price": 999, "organizer": "Premier League", "tags": ["cricket", "sports", "live"],
        "popularity": 610, "featured": True, "rating": 4.8, "rating_count": 240,
    },
    {
        "title": "Neon Pulse Festival", "category": "Music",
        "description": "A high-energy night of electronic and synthwave with immersive light installations. One night only, direct from the underground.",
        "venue": "The Warehouse", "city": "Bengaluru", "date": "2026-07-18T21:00:00Z",
        "image_url": "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?crop=entropy&cs=srgb&fm=jpg&q=85&w=940",
        "price": 1299, "organizer": "Pulse Collective", "tags": ["electronic", "festival", "nightlife"],
        "popularity": 300, "featured": False, "rating": 4.3, "rating_count": 74,
    },
    {
        "title": "AI Futures Summit", "category": "Tech",
        "description": "The defining conference on applied AI. Keynotes from founders, hands-on labs, and the sharpest minds shipping the future.",
        "venue": "Convention Centre", "city": "Hyderabad", "date": "2026-08-02T09:00:00Z",
        "image_url": "https://images.unsplash.com/photo-1540575467063-178a50c2df87?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzNTl8MHwxfHNlYXJjaHwxfHx0ZWNoJTIwY29uZmVyZW5jZSUyMHNwZWFrZXJ8ZW58MHx8fHwxNzg4NTE2NTYyfDA&ixlib=rb-4.1.0&q=85",
        "price": 2499, "organizer": "FutureStack", "tags": ["ai", "startups", "conference"],
        "popularity": 520, "featured": False, "rating": 4.7, "rating_count": 156,
    },
    {
        "title": "Midnight Jazz Sessions", "category": "Music",
        "description": "Intimate late-night jazz in a candle-lit room. Standards, improvisation, and a house trio that never plays it the same way twice.",
        "venue": "Blue Room", "city": "Mumbai", "date": "2026-07-25T22:30:00Z",
        "image_url": "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?crop=entropy&cs=srgb&fm=jpg&q=85&w=940",
        "price": 599, "organizer": "Blue Room", "tags": ["jazz", "live", "intimate"],
        "popularity": 210, "featured": False, "rating": 4.4, "rating_count": 61,
    },
    {
        "title": "City Marathon 2026", "category": "Sports",
        "description": "42.2 km through the heart of the city. Cheer the runners or lace up yourself. Finish-line festival included.",
        "venue": "Marine Drive", "city": "Mumbai", "date": "2026-09-13T06:00:00Z",
        "image_url": "https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?crop=entropy&cs=srgb&fm=jpg&q=85&w=940",
        "price": 499, "organizer": "City Road Runners", "tags": ["running", "marathon", "outdoor"],
        "popularity": 430, "featured": False, "rating": 4.5, "rating_count": 88,
    },
    {
        "title": "Modern Art Showcase", "category": "Arts",
        "description": "A curated walk through contemporary painting and mixed media from emerging local artists. Opening night with the artists present.",
        "venue": "Gallery 9", "city": "Delhi", "date": "2026-07-30T18:00:00Z",
        "image_url": "https://images.unsplash.com/photo-1531243269054-5ebf6f34081e?crop=entropy&cs=srgb&fm=jpg&q=85&w=940",
        "price": 299, "organizer": "Gallery 9", "tags": ["art", "exhibition", "modern"],
        "popularity": 160, "featured": False, "rating": 4.2, "rating_count": 34,
    },
    {
        "title": "DevCon: Build Weekend", "category": "Tech",
        "description": "A 48-hour hackathon and builder festival. Ship something real, meet your next co-founder, win prizes.",
        "venue": "Innovation Hub", "city": "Bengaluru", "date": "2026-09-05T10:00:00Z",
        "image_url": "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?crop=entropy&cs=srgb&fm=jpg&q=85&w=940",
        "price": 0, "organizer": "DevCon", "tags": ["hackathon", "coding", "startups"],
        "popularity": 180, "featured": False, "rating": 4.6, "rating_count": 45,
    },
    {
        "title": "Symphony Under Stars", "category": "Arts",
        "description": "A full orchestra performing film classics beneath an open sky. Bring a blanket and let the music carry you.",
        "venue": "Open Air Theatre", "city": "Pune", "date": "2026-08-21T20:00:00Z",
        "image_url": "https://images.unsplash.com/photo-1465847899084-d164df4dedc6?crop=entropy&cs=srgb&fm=jpg&q=85&w=940",
        "price": 899, "organizer": "City Philharmonic", "tags": ["orchestra", "classical", "outdoor"],
        "popularity": 240, "featured": False, "rating": 4.7, "rating_count": 53,
    },
    {
        "title": "Street Food Carnival", "category": "Food",
        "description": "50+ vendors, live cooking demos, and flavours from every corner of the country. Bring your appetite and your friends.",
        "venue": "Riverside Grounds", "city": "Delhi", "date": "2026-08-16T12:00:00Z",
        "image_url": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?crop=entropy&cs=srgb&fm=jpg&q=85&w=940",
        "price": 199, "organizer": "Taste Collective", "tags": ["food", "festival", "family"],
        "popularity": 390, "featured": False, "rating": 4.4, "rating_count": 110,
    },
    {
        "title": "Indie Rock Night", "category": "Music",
        "description": "Three rising indie bands on one stage. Raw guitars, big choruses, and the kind of energy you can only get live.",
        "venue": "The Quarter", "city": "Bengaluru", "date": "2026-07-22T19:30:00Z",
        "image_url": "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?crop=entropy&cs=srgb&fm=jpg&q=85&w=940",
        "price": 699, "organizer": "Quarter Live", "tags": ["indie", "rock", "live"],
        "popularity": 300, "featured": False, "rating": 4.3, "rating_count": 67,
    },
]


async def seed_events():
    marker = await db.app_settings.find_one({"_id": "seed"})
    if marker and marker.get("version") == SEED_VERSION:
        return
    await db.events.delete_many({})
    docs = []
    for e in SEED_EVENTS:
        doc = dict(e)
        doc["event_id"] = f"ev_{uuid.uuid4().hex[:12]}"
        doc["currency"] = "INR"
        docs.append(doc)
    await db.events.insert_many(docs)
    await db.app_settings.update_one(
        {"_id": "seed"}, {"$set": {"version": SEED_VERSION}}, upsert=True
    )
    logger.info(f"Seeded {len(docs)} events (v{SEED_VERSION})")


@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("user_id")
    await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)
    await db.events.create_index("event_id", unique=True)
    await db.tickets.create_index("user_id")
    await db.otp_codes.create_index("mobile")
    await db.otp_codes.create_index("expires_at", expireAfterSeconds=0)
    await db.payment_orders.create_index("razorpay_order_id", unique=True)
    try:
        await run_in_threadpool(init_storage)
        logger.info("Object storage initialized")
    except Exception as e:
        logger.error(f"Storage init failed: {e}")
    await seed_events()
    await ensure_demo_account()


async def ensure_demo_account():
    """Idempotent demo reviewer account for App/Play Store review."""
    email = "demo@eventvexa.app"
    password = "EventVexa@2026"
    existing = await db.users.find_one({"email": email})
    if not existing:
        user = User(user_id="user_demoreviewer01", email=email, name="Play Reviewer",
                    auth_provider="email", role="user")
        doc = user.model_dump()
        doc["password_hash"] = hash_password(password)
        await db.users.insert_one(doc)
        logger.info("Seeded demo reviewer account")
    else:
        # keep the documented password valid on every boot
        await db.users.update_one({"email": email}, {"$set": {"password_hash": hash_password(password)}})


@api_router.get("/")
async def root():
    return {"message": "Eventra API"}


@api_router.get("/health")
async def health():
    """Readiness check: verifies DB connectivity, storage config and key env vars."""
    checks = {}
    ok = True
    # MongoDB
    try:
        await db.command("ping")
        checks["database"] = "ok"
    except Exception as e:
        checks["database"] = f"error: {e}"
        ok = False
    # Object storage config
    checks["object_storage"] = "configured" if EMERGENT_LLM_KEY else "missing_key"
    # Payments config
    checks["razorpay"] = "configured" if razorpay_client is not None else "not_configured"
    status = "ok" if ok else "degraded"
    return {
        "status": status,
        "service": "eventvexa-mobile-backend",
        "checks": checks,
        "timestamp": now_utc().isoformat(),
    }


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
