"""EventVexa v3 backend API tests — Profile edit, Avatar upload, File serve,
Payment history, Ticket detail, Razorpay order/verify (crafted signature)."""
import hashlib
import hmac
import io
import os
import time
import uuid

import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "").rstrip("/") or \
    "https://ticker-phone-app.preview.emergentagent.com"
API = f"{BASE_URL}/api"

RAZORPAY_KEY_SECRET = os.environ.get("RAZORPAY_KEY_SECRET") or "57QuyOtiYD89s5DzOwfr3V7V"

# 1x1 PNG bytes (valid image)
PNG_1x1 = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0"
    b"\x00\x00\x00\x03\x00\x01\xa1\xa0\x1c\xba\x00\x00\x00\x00IEND\xaeB`\x82"
)


def _fresh_mobile() -> str:
    return f"98{time.time_ns() % 100000000:08d}"[:10]


# Each test module gets its own fresh mobile-OTP user (isolated).
@pytest.fixture(scope="module")
def http():
    s = requests.Session()
    return s


@pytest.fixture(scope="module")
def user_ctx(http):
    mobile = _fresh_mobile()
    r = http.post(f"{API}/auth/otp/request", json={"mobile": mobile}, timeout=30)
    assert r.status_code == 200, r.text
    otp = r.json()["dev_otp"]
    v = http.post(f"{API}/auth/otp/verify", json={
        "mobile": mobile, "otp": otp, "name": "TEST V3 User"
    }, timeout=30)
    assert v.status_code == 200, v.text
    tok = v.json()["session_token"]
    return {"token": tok, "user": v.json()["user"], "mobile": mobile}


@pytest.fixture(scope="module")
def auth_headers(user_ctx):
    return {"Authorization": f"Bearer {user_ctx['token']}"}


# ---------------- Profile update ----------------
class TestProfileUpdate:
    def test_update_requires_auth(self, http):
        r = http.post(f"{API}/auth/profile", json={"name": "Foo", "city": "Mumbai"})
        assert r.status_code == 401

    def test_update_name_and_city(self, http, auth_headers):
        r = http.post(f"{API}/auth/profile",
                      json={"name": "TEST Updated Name", "city": "Bengaluru"},
                      headers=auth_headers)
        assert r.status_code == 200, r.text
        u = r.json()["user"]
        assert u["name"] == "TEST Updated Name"
        assert u["city"] == "Bengaluru"
        # Verify persisted via /auth/me
        me = http.get(f"{API}/auth/me", headers=auth_headers)
        assert me.status_code == 200
        assert me.json()["user"]["city"] == "Bengaluru"
        assert me.json()["user"]["name"] == "TEST Updated Name"

    def test_update_rejects_short_name(self, http, auth_headers):
        r = http.post(f"{API}/auth/profile", json={"name": "A"}, headers=auth_headers)
        assert r.status_code == 400
        assert "valid name" in r.json().get("detail", "").lower()

    def test_update_city_only(self, http, auth_headers):
        r = http.post(f"{API}/auth/profile", json={"city": "Ahmedabad"}, headers=auth_headers)
        assert r.status_code == 200
        assert r.json()["user"]["city"] == "Ahmedabad"


# ---------------- Avatar upload & File serve ----------------
class TestAvatarAndFiles:
    def test_avatar_requires_auth(self, http):
        files = {"file": ("t.png", io.BytesIO(PNG_1x1), "image/png")}
        r = http.post(f"{API}/auth/avatar", files=files)
        assert r.status_code == 401

    def test_avatar_upload_success(self, http, auth_headers, user_ctx):
        files = {"file": ("avatar.png", io.BytesIO(PNG_1x1), "image/png")}
        r = http.post(f"{API}/auth/avatar", headers=auth_headers, files=files, timeout=60)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "path" in data and data["path"]
        assert data["path"].startswith("eventvexa/uploads/")
        assert user_ctx["user"]["user_id"] in data["path"]
        assert data["user"]["picture"] == data["path"]
        # stash path for other tests
        user_ctx["avatar_path"] = data["path"]

    def test_avatar_rejects_over_8mb(self, http, auth_headers):
        big = b"\x00" * (8 * 1024 * 1024 + 10)
        files = {"file": ("big.bin", io.BytesIO(big), "image/png")}
        r = http.post(f"{API}/auth/avatar", headers=auth_headers, files=files, timeout=60)
        assert r.status_code == 400
        assert "too large" in r.json().get("detail", "").lower()

    def test_serve_file_requires_auth(self, http, user_ctx):
        path = user_ctx.get("avatar_path")
        if not path:
            pytest.skip("avatar not uploaded")
        r = http.get(f"{API}/files/{path}")
        assert r.status_code == 401

    def test_serve_file_with_bearer(self, http, auth_headers, user_ctx):
        path = user_ctx.get("avatar_path")
        if not path:
            pytest.skip("avatar not uploaded")
        r = http.get(f"{API}/files/{path}", headers=auth_headers)
        assert r.status_code == 200
        assert r.headers.get("Content-Type", "").startswith("image/")
        assert len(r.content) > 0

    def test_serve_file_with_token_query(self, http, user_ctx):
        path = user_ctx.get("avatar_path")
        if not path:
            pytest.skip("avatar not uploaded")
        r = http.get(f"{API}/files/{path}", params={"token": user_ctx["token"]})
        assert r.status_code == 200
        assert len(r.content) > 0

    def test_serve_file_other_user_forbidden(self, http, user_ctx):
        """Second user's session cannot read the first user's upload path."""
        path = user_ctx.get("avatar_path")
        if not path:
            pytest.skip("avatar not uploaded")
        # Create a second user
        mobile2 = _fresh_mobile()
        rr = http.post(f"{API}/auth/otp/request", json={"mobile": mobile2})
        assert rr.status_code == 200
        otp = rr.json()["dev_otp"]
        vv = http.post(f"{API}/auth/otp/verify",
                       json={"mobile": mobile2, "otp": otp, "name": "TEST Other"})
        assert vv.status_code == 200
        other_tok = vv.json()["session_token"]
        r = http.get(f"{API}/files/{path}",
                     headers={"Authorization": f"Bearer {other_tok}"})
        assert r.status_code == 403


# ---------------- Razorpay order + verify (crafted signature) ----------------
@pytest.fixture(scope="module")
def paid_ticket(http, auth_headers, user_ctx):
    """Create a Razorpay order and verify with a crafted valid signature to
    produce a real ticket without touching a real card/UPI."""
    events = http.get(f"{API}/events").json()["events"]
    # pick a paid event (price > 0)
    ev = next((e for e in events if float(e.get("price", 0)) > 0), events[0])
    eid = ev["event_id"]
    booking = {
        "items": [{"name": "General", "price": float(ev["price"]), "quantity": 1}],
        "attendee_name": "TEST Buyer",
        "attendee_mobile": user_ctx["mobile"],
    }
    r = http.post(f"{API}/payments/razorpay/order",
                  params={"event_id": eid}, json=booking, headers=auth_headers, timeout=60)
    if r.status_code == 503:
        pytest.skip("Razorpay not configured on server")
    assert r.status_code == 200, r.text
    body = r.json()
    order_id = body["order_id"]
    assert order_id and order_id.startswith("order_")
    assert body["amount"] > 0
    assert body["key_id"]

    fake_payment_id = f"pay_TEST{uuid.uuid4().hex[:14]}"
    msg = f"{order_id}|{fake_payment_id}".encode()
    signature = hmac.new(RAZORPAY_KEY_SECRET.encode(), msg, hashlib.sha256).hexdigest()

    v = http.post(f"{API}/payments/razorpay/verify",
                  json={
                      "razorpay_order_id": order_id,
                      "razorpay_payment_id": fake_payment_id,
                      "razorpay_signature": signature,
                  }, headers=auth_headers, timeout=60)
    assert v.status_code == 200, v.text
    t = v.json()["ticket"]
    return {
        "order_id": order_id,
        "payment_id": fake_payment_id,
        "ticket": t,
        "event": ev,
    }


class TestRazorpay:
    def test_order_requires_auth(self, http):
        events = http.get(f"{API}/events").json()["events"]
        eid = events[0]["event_id"]
        r = http.post(f"{API}/payments/razorpay/order",
                      params={"event_id": eid},
                      json={"items": [{"name": "General", "price": 100, "quantity": 1}]})
        assert r.status_code == 401

    def test_order_and_verify_creates_ticket(self, paid_ticket):
        t = paid_ticket["ticket"]
        for k in ("ticket_id", "qr_data", "price_paid", "quantity"):
            assert k in t
        assert t["qr_data"].startswith(("EVENTRA|", "EVENTVEXA|"))

    def test_verify_bad_signature(self, http, auth_headers):
        events = http.get(f"{API}/events").json()["events"]
        ev = next((e for e in events if float(e.get("price", 0)) > 0), events[0])
        booking = {"items": [{"name": "General", "price": float(ev["price"]), "quantity": 1}]}
        r = http.post(f"{API}/payments/razorpay/order",
                      params={"event_id": ev["event_id"]}, json=booking,
                      headers=auth_headers, timeout=60)
        if r.status_code == 503:
            pytest.skip("Razorpay not configured")
        assert r.status_code == 200
        order_id = r.json()["order_id"]
        v = http.post(f"{API}/payments/razorpay/verify",
                      json={
                          "razorpay_order_id": order_id,
                          "razorpay_payment_id": "pay_NOPE",
                          "razorpay_signature": "deadbeef" * 8,
                      }, headers=auth_headers, timeout=30)
        assert v.status_code == 400

    def test_verify_idempotent(self, http, auth_headers, paid_ticket):
        msg = f"{paid_ticket['order_id']}|{paid_ticket['payment_id']}".encode()
        signature = hmac.new(RAZORPAY_KEY_SECRET.encode(), msg, hashlib.sha256).hexdigest()
        v = http.post(f"{API}/payments/razorpay/verify",
                      json={
                          "razorpay_order_id": paid_ticket["order_id"],
                          "razorpay_payment_id": paid_ticket["payment_id"],
                          "razorpay_signature": signature,
                      }, headers=auth_headers, timeout=30)
        assert v.status_code == 200
        # Same ticket id returned (idempotent)
        assert v.json()["ticket"]["ticket_id"] == paid_ticket["ticket"]["ticket_id"]


# ---------------- Ticket detail ----------------
class TestTicketDetail:
    def test_get_ticket_requires_auth(self, http, paid_ticket):
        r = http.get(f"{API}/tickets/{paid_ticket['ticket']['ticket_id']}")
        assert r.status_code == 401

    def test_get_ticket_owned(self, http, auth_headers, paid_ticket):
        tid = paid_ticket["ticket"]["ticket_id"]
        r = http.get(f"{API}/tickets/{tid}", headers=auth_headers)
        assert r.status_code == 200
        t = r.json()["ticket"]
        assert t["ticket_id"] == tid
        assert t["qr_data"].startswith(("EVENTRA|", "EVENTVEXA|"))

    def test_get_ticket_unknown_404(self, http, auth_headers):
        r = http.get(f"{API}/tickets/does_not_exist_xxxx", headers=auth_headers)
        assert r.status_code == 404

    def test_get_ticket_other_user_404(self, http, paid_ticket):
        # Fresh mobile user should not see the first user's ticket
        mobile2 = _fresh_mobile()
        rr = http.post(f"{API}/auth/otp/request", json={"mobile": mobile2})
        assert rr.status_code == 200
        otp = rr.json()["dev_otp"]
        vv = http.post(f"{API}/auth/otp/verify",
                       json={"mobile": mobile2, "otp": otp, "name": "TEST X"})
        assert vv.status_code == 200
        tok = vv.json()["session_token"]
        tid = paid_ticket["ticket"]["ticket_id"]
        r = http.get(f"{API}/tickets/{tid}", headers={"Authorization": f"Bearer {tok}"})
        assert r.status_code == 404


# ---------------- Payment history ----------------
class TestPaymentHistory:
    def test_history_requires_auth(self, http):
        r = http.get(f"{API}/payments/history")
        assert r.status_code == 401

    def test_history_after_purchase(self, http, auth_headers, paid_ticket):
        r = http.get(f"{API}/payments/history", headers=auth_headers, timeout=30)
        assert r.status_code == 200
        data = r.json()
        assert "history" in data and "total_spent" in data and "count" in data
        assert data["count"] >= 1
        # find the item corresponding to paid_ticket
        item = next((h for h in data["history"] if h["id"] == paid_ticket["ticket"]["ticket_id"]), None)
        assert item is not None, f"expected ticket in history: {data['history']}"
        assert item["method"] == "Razorpay"
        assert item["amount"] > 0
        assert item["quantity"] >= 1
        assert item["event_title"] == paid_ticket["event"]["title"]
        assert item["purchased_at"]  # non-empty iso date
        # sorted newest first
        dates = [h["purchased_at"] for h in data["history"] if h.get("purchased_at")]
        assert dates == sorted(dates, reverse=True)
        # total_spent equals sum of amounts
        assert abs(data["total_spent"] - round(sum(h["amount"] for h in data["history"]), 2)) < 0.01

    def test_history_empty_for_fresh_user(self, http):
        mobile = _fresh_mobile()
        rr = http.post(f"{API}/auth/otp/request", json={"mobile": mobile})
        assert rr.status_code == 200
        otp = rr.json()["dev_otp"]
        vv = http.post(f"{API}/auth/otp/verify",
                       json={"mobile": mobile, "otp": otp, "name": "TEST Empty"})
        assert vv.status_code == 200
        tok = vv.json()["session_token"]
        r = http.get(f"{API}/payments/history",
                     headers={"Authorization": f"Bearer {tok}"})
        assert r.status_code == 200
        data = r.json()
        assert data["count"] == 0
        assert data["history"] == []
        assert data["total_spent"] == 0
