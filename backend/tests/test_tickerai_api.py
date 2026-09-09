"""TickerAI backend API tests"""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL') or 'https://ticker-phone-app.preview.emergentagent.com'
BASE_URL = BASE_URL.rstrip('/')
API = f"{BASE_URL}/api"

DEMO_EMAIL = "demo@tickerai.com"
DEMO_PASSWORD = "Demo1234"


@pytest.fixture(scope="module")
def http():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def demo_token(http):
    r = http.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD}, timeout=30)
    assert r.status_code == 200, f"demo login failed: {r.status_code} {r.text}"
    tok = r.json().get("session_token")
    assert tok
    return tok


@pytest.fixture(scope="module")
def auth_headers(demo_token):
    return {"Authorization": f"Bearer {demo_token}", "Content-Type": "application/json"}


# ---------------- Health ----------------
def test_root(http):
    r = http.get(f"{API}/", timeout=15)
    assert r.status_code == 200
    assert "Eventra" in r.json().get("message", "")


# ---------------- Auth ----------------
class TestAuth:
    def test_login_success(self, http):
        r = http.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD})
        assert r.status_code == 200
        data = r.json()
        assert "session_token" in data and data["session_token"].startswith("st_")
        assert data["user"]["email"] == DEMO_EMAIL

    def test_login_bad_password(self, http):
        r = http.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": "wrongpass"})
        assert r.status_code == 401

    def test_me_without_token(self, http):
        r = http.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_me_with_token(self, http, auth_headers):
        r = http.get(f"{API}/auth/me", headers=auth_headers)
        assert r.status_code == 200
        assert r.json()["user"]["email"] == DEMO_EMAIL

    def test_register_new_user(self, http):
        email = f"test_{uuid.uuid4().hex[:8]}@example.com"
        r = http.post(f"{API}/auth/register", json={"email": email, "password": "Pass1234!", "name": "Test User"})
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["session_token"].startswith("st_")
        assert data["user"]["email"] == email
        # verify /me works with new token
        me = http.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {data['session_token']}"})
        assert me.status_code == 200

    def test_register_duplicate_email(self, http):
        r = http.post(f"{API}/auth/register", json={"email": DEMO_EMAIL, "password": "whatever", "name": "Dup"})
        assert r.status_code == 400

    def test_update_interests(self, http, auth_headers):
        interests = ["Music", "Tech"]
        r = http.post(f"{API}/auth/interests", json={"interests": interests}, headers=auth_headers)
        assert r.status_code == 200
        assert set(r.json()["user"]["interests"]) == set(interests)


# ---------------- Events ----------------
class TestEvents:
    def test_categories(self, http):
        r = http.get(f"{API}/categories")
        assert r.status_code == 200
        cats = r.json()["categories"]
        assert isinstance(cats, list) and len(cats) >= 5
        assert "Music" in cats

    def test_list_events(self, http):
        r = http.get(f"{API}/events")
        assert r.status_code == 200
        events = r.json()["events"]
        assert isinstance(events, list) and len(events) >= 12
        e = events[0]
        for k in ("event_id", "title", "category", "venue", "city", "date", "price", "image_url"):
            assert k in e
        assert "_id" not in e

    def test_events_search(self, http):
        r = http.get(f"{API}/events", params={"q": "jazz"})
        assert r.status_code == 200
        events = r.json()["events"]
        assert len(events) >= 1
        assert any("jazz" in (e["title"] + e["description"]).lower() or "jazz" in e.get("tags", []) for e in events)

    def test_events_category_filter(self, http):
        r = http.get(f"{API}/events", params={"category": "Music"})
        assert r.status_code == 200
        events = r.json()["events"]
        assert len(events) >= 1
        assert all(e["category"] == "Music" for e in events)

    def test_event_detail(self, http):
        events = http.get(f"{API}/events").json()["events"]
        eid = events[0]["event_id"]
        r = http.get(f"{API}/events/{eid}")
        assert r.status_code == 200
        assert r.json()["event"]["event_id"] == eid

    def test_event_detail_404(self, http):
        r = http.get(f"{API}/events/does_not_exist")
        assert r.status_code == 404


# ---------------- Tickets ----------------
class TestTickets:
    def test_reserve_and_list(self, http, auth_headers):
        events = http.get(f"{API}/events").json()["events"]
        eid = events[0]["event_id"]
        r = http.post(f"{API}/events/{eid}/reserve",
                      json={"quantity": 2, "section": "GA"}, headers=auth_headers)
        assert r.status_code == 200, r.text
        t = r.json()["ticket"]
        for k in ("ticket_id", "seat", "section", "qr_data", "quantity", "price_paid"):
            assert k in t
        assert t["section"] == "GA"
        assert t["qr_data"].startswith("EVENTRA|")
        # verify listing
        lst = http.get(f"{API}/tickets", headers=auth_headers)
        assert lst.status_code == 200
        tickets = lst.json()["tickets"]
        assert any(x["ticket_id"] == t["ticket_id"] for x in tickets)

    def test_reserve_requires_auth(self, http):
        events = http.get(f"{API}/events").json()["events"]
        eid = events[0]["event_id"]
        r = http.post(f"{API}/events/{eid}/reserve", json={"quantity": 1})
        assert r.status_code == 401

    def test_reserve_bad_event(self, http, auth_headers):
        r = http.post(f"{API}/events/bad_id/reserve", json={"quantity": 1}, headers=auth_headers)
        assert r.status_code == 404


# ---------------- AI ----------------
class TestAI:
    def test_recommendations_requires_auth(self, http):
        r = http.get(f"{API}/recommendations")
        assert r.status_code == 401

    def test_recommendations(self, http, auth_headers):
        r = http.get(f"{API}/recommendations", headers=auth_headers, timeout=60)
        assert r.status_code == 200
        recs = r.json()["recommendations"]
        assert isinstance(recs, list) and 4 <= len(recs) <= 6
        for rec in recs:
            assert "event" in rec and "reason" in rec
            assert rec["event"].get("event_id")

    def test_ai_chat_requires_auth(self, http):
        r = http.post(f"{API}/ai/chat", json={"message": "any"})
        assert r.status_code == 401

    def test_ai_chat(self, http, auth_headers):
        r = http.post(f"{API}/ai/chat",
                      json={"message": "Find me a jazz event", "history": []},
                      headers=auth_headers, timeout=60)
        assert r.status_code == 200
        data = r.json()
        assert "reply" in data and isinstance(data["reply"], str) and len(data["reply"]) > 0
        assert "events" in data and isinstance(data["events"], list)


# ---------------- Eventra v2: currency + featured/rating ----------------
class TestEventraV2Fields:
    def test_events_have_inr_and_featured_rating(self, http):
        r = http.get(f"{API}/events")
        assert r.status_code == 200
        events = r.json()["events"]
        assert len(events) >= 12
        for e in events:
            assert e.get("currency") == "INR", f"expected INR currency, got {e.get('currency')} on {e['title']}"
            assert "featured" in e and isinstance(e["featured"], bool)
            assert "rating" in e and isinstance(e["rating"], (int, float))
            assert "rating_count" in e and isinstance(e["rating_count"], int)
        # at least a few featured events per seed
        assert sum(1 for e in events if e["featured"]) >= 1

    def test_reserve_uses_inr(self, http, auth_headers):
        events = http.get(f"{API}/events").json()["events"]
        eid = events[0]["event_id"]
        r = http.post(f"{API}/events/{eid}/reserve",
                      json={"quantity": 1, "section": "GENERAL"}, headers=auth_headers)
        assert r.status_code == 200
        t = r.json()["ticket"]
        assert t["currency"] == "INR"


# ---------------- NEW: Favorites ----------------
class TestFavorites:
    def test_favorites_requires_auth(self, http):
        r = http.get(f"{API}/favorites")
        assert r.status_code == 401
        # events = http.get(f"{API}/events").json()["events"]
        # eid = events[0]["event_id"]
        r2 = http.post(f"{API}/events/any/favorite")
        assert r2.status_code == 401

    def test_favorite_toggle_and_list(self, http, auth_headers):
        events = http.get(f"{API}/events").json()["events"]
        eid = events[1]["event_id"]  # pick a stable id

        # ensure clean state: if already favorited, unfavorite first
        initial = http.get(f"{API}/favorites", headers=auth_headers).json()
        if eid in initial.get("event_ids", []):
            http.post(f"{API}/events/{eid}/favorite", headers=auth_headers)

        # toggle ON
        r = http.post(f"{API}/events/{eid}/favorite", headers=auth_headers)
        assert r.status_code == 200
        body = r.json()
        assert body["favorited"] is True
        assert body["event_id"] == eid

        # verify persistence via GET /favorites
        fav = http.get(f"{API}/favorites", headers=auth_headers)
        assert fav.status_code == 200
        favdata = fav.json()
        assert "event_ids" in favdata and "events" in favdata
        assert eid in favdata["event_ids"]
        assert any(e["event_id"] == eid for e in favdata["events"])

        # toggle OFF
        r2 = http.post(f"{API}/events/{eid}/favorite", headers=auth_headers)
        assert r2.status_code == 200
        assert r2.json()["favorited"] is False

        # verify removed
        fav2 = http.get(f"{API}/favorites", headers=auth_headers).json()
        assert eid not in fav2["event_ids"]

    def test_favorite_bad_event(self, http, auth_headers):
        r = http.post(f"{API}/events/does_not_exist/favorite", headers=auth_headers)
        assert r.status_code == 404


# ---------------- NEW: Cities & city filter ----------------
class TestCities:
    def test_cities_list(self, http):
        r = http.get(f"{API}/cities")
        assert r.status_code == 200
        data = r.json()
        assert "cities" in data
        cities = data["cities"]
        assert isinstance(cities, list) and len(cities) >= 5
        # sorted
        assert cities == sorted(cities)
        for expected in ("Ahmedabad", "Mumbai", "Bengaluru"):
            assert expected in cities

    def test_events_city_filter(self, http):
        r = http.get(f"{API}/events", params={"city": "Ahmedabad"})
        assert r.status_code == 200
        events = r.json()["events"]
        assert len(events) >= 1
        assert all(e["city"] == "Ahmedabad" for e in events)

    def test_events_city_and_category_filter(self, http):
        r = http.get(f"{API}/events", params={"city": "Ahmedabad", "category": "Music"})
        assert r.status_code == 200
        events = r.json()["events"]
        assert len(events) >= 1
        for e in events:
            assert e["city"] == "Ahmedabad"
            assert e["category"] == "Music"


# ---------------- NEW: Mobile OTP auth ----------------
import time as _time


def _fresh_mobile():
    return f"98{_time.time_ns() % 100000000:08d}"[:10]


class TestMobileOTP:
    def test_otp_request_dev_mode_returns_dev_otp(self, http):
        mobile = _fresh_mobile()
        r = http.post(f"{API}/auth/otp/request", json={"mobile": mobile})
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["sent"] is True
        assert data["dev_mode"] is True
        assert "dev_otp" in data and len(data["dev_otp"]) == 6 and data["dev_otp"].isdigit()

    def test_otp_request_rate_limit_within_30s(self, http):
        mobile = _fresh_mobile()
        r1 = http.post(f"{API}/auth/otp/request", json={"mobile": mobile})
        assert r1.status_code == 200
        r2 = http.post(f"{API}/auth/otp/request", json={"mobile": mobile})
        assert r2.status_code == 429

    def test_otp_verify_wrong_code(self, http):
        mobile = _fresh_mobile()
        r = http.post(f"{API}/auth/otp/request", json={"mobile": mobile})
        assert r.status_code == 200
        v = http.post(f"{API}/auth/otp/verify", json={"mobile": mobile, "otp": "000000"})
        assert v.status_code == 401

    def test_otp_verify_creates_account_and_me_works(self, http):
        mobile = _fresh_mobile()
        r = http.post(f"{API}/auth/otp/request", json={"mobile": mobile})
        assert r.status_code == 200
        otp = r.json()["dev_otp"]
        v = http.post(f"{API}/auth/otp/verify", json={
            "mobile": mobile, "otp": otp, "name": "TEST OtpUser",
            "email": f"TEST_otp_{uuid.uuid4().hex[:6]}@example.com",
        })
        assert v.status_code == 200, v.text
        data = v.json()
        assert data["session_token"].startswith("st_")
        user = data["user"]
        assert user["auth_provider"] == "mobile"
        assert user["wallet_balance"] == 1500
        assert user["mobile"].endswith(mobile)  # normalized to +91XXXXXXXXXX
        assert user["mobile"].startswith("+91")
        assert user["name"] == "TEST OtpUser"

        # /auth/me works with OTP-issued token
        me = http.get(f"{API}/auth/me",
                      headers={"Authorization": f"Bearer {data['session_token']}"})
        assert me.status_code == 200
        mu = me.json()["user"]
        assert mu["mobile"] == user["mobile"]
        assert mu["wallet_balance"] == 1500

    def test_otp_verify_existing_user_logs_in(self, http):
        mobile = _fresh_mobile()
        # first signup
        r1 = http.post(f"{API}/auth/otp/request", json={"mobile": mobile})
        otp1 = r1.json()["dev_otp"]
        v1 = http.post(f"{API}/auth/otp/verify", json={"mobile": mobile, "otp": otp1, "name": "TEST Once"})
        assert v1.status_code == 200
        first_uid = v1.json()["user"]["user_id"]

        # wait 30s to bypass rate limit, then re-verify -> should log in same user
        _time.sleep(31)
        r2 = http.post(f"{API}/auth/otp/request", json={"mobile": mobile})
        assert r2.status_code == 200, r2.text
        otp2 = r2.json()["dev_otp"]
        v2 = http.post(f"{API}/auth/otp/verify", json={"mobile": mobile, "otp": otp2})
        assert v2.status_code == 200
        assert v2.json()["user"]["user_id"] == first_uid


# ---------------- NEW: Booking endpoint ----------------
class TestBooking:
    def test_book_requires_auth(self, http):
        events = http.get(f"{API}/events").json()["events"]
        eid = events[0]["event_id"]
        r = http.post(f"{API}/events/{eid}/book",
                      json={"items": [{"name": "General", "price": 499, "quantity": 1}]})
        assert r.status_code == 401

    def test_book_bad_event(self, http, auth_headers):
        r = http.post(f"{API}/events/does_not_exist/book",
                      json={"items": [{"name": "General", "price": 499, "quantity": 1}]},
                      headers=auth_headers)
        assert r.status_code == 404

    def test_book_zero_quantity_rejected(self, http, auth_headers):
        events = http.get(f"{API}/events").json()["events"]
        eid = events[0]["event_id"]
        r = http.post(f"{API}/events/{eid}/book",
                      json={"items": [
                          {"name": "General", "price": 499, "quantity": 0},
                          {"name": "VIP", "price": 999, "quantity": 0},
                      ]}, headers=auth_headers)
        assert r.status_code == 400

    def test_book_success_and_persists_in_tickets(self, http, auth_headers):
        events = http.get(f"{API}/events").json()["events"]
        eid = events[0]["event_id"]
        payload = {
            "date": "2026-08-21",
            "items": [
                {"name": "General", "price": 499, "quantity": 2},
                {"name": "VIP", "price": 999, "quantity": 0},
            ],
            "attendee_name": "TEST Booker",
            "attendee_mobile": "9999999999",
        }
        r = http.post(f"{API}/events/{eid}/book", json=payload, headers=auth_headers)
        assert r.status_code == 200, r.text
        data = r.json()
        # subtotal + fees(50) + total math
        assert data["subtotal"] == 998.0, data
        assert data["fees"] == 50.0
        assert data["total"] == 1048.0
        t = data["ticket"]
        for k in ("ticket_id", "seat", "section", "qr_data", "quantity", "price_paid",
                  "items", "attendee_name", "attendee_mobile", "fees"):
            assert k in t, f"missing {k}"
        assert t["quantity"] == 2
        assert t["price_paid"] == 1048.0
        assert t["fees"] == 50.0
        assert t["attendee_name"] == "TEST Booker"
        assert t["attendee_mobile"] == "9999999999"
        assert t["qr_data"].startswith("EVENTRA|")
        # Only non-zero items retained
        assert len(t["items"]) == 1 and t["items"][0]["name"] == "General"

        # verify visible in GET /tickets
        lst = http.get(f"{API}/tickets", headers=auth_headers)
        assert lst.status_code == 200
        tickets = lst.json()["tickets"]
        assert any(x["ticket_id"] == t["ticket_id"] for x in tickets)

    def test_book_mixed_items_fees_applied_once(self, http, auth_headers):
        events = http.get(f"{API}/events").json()["events"]
        eid = events[1]["event_id"]
        payload = {
            "items": [
                {"name": "General", "price": 200, "quantity": 1},
                {"name": "VIP", "price": 500, "quantity": 2},
            ],
            "attendee_name": "TEST Mixed",
            "attendee_mobile": "9000000000",
        }
        r = http.post(f"{API}/events/{eid}/book", json=payload, headers=auth_headers)
        assert r.status_code == 200
        data = r.json()
        # 200 + 1000 = 1200; +50 = 1250
        assert data["subtotal"] == 1200.0
        assert data["fees"] == 50.0
        assert data["total"] == 1250.0
        assert data["ticket"]["quantity"] == 3
