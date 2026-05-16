
#
# SANDBOX BASE URL: https://sandbox-api-d.squadco.com
# PRODUCTION BASE URL: https://api-d.squadco.com  (swap when you go live)
# ─────────────────────────────────────────────────────────────────────────────

import os
import hmac
import hashlib
import requests
from dotenv import load_dotenv

load_dotenv()

# ── Configuration ─────────────────────────────────────────────────────────────

SQUAD_SECRET_KEY = os.getenv("SQUAD_SECRET_KEY")
SQUAD_BASE_URL   = os.getenv("SQUAD_BASE_URL", "https://sandbox-api-d.squadco.com")

# Shared headers sent with every request to Squad
# Squad authenticates via Bearer token using your secret key
def _headers() -> dict:
    return {
        "Authorization": f"Bearer {SQUAD_SECRET_KEY}",
        "Content-Type":  "application/json",
    }


# ── initialize_transaction ────────────────────────────────────────────────────

def initialize_transaction(
    amount_naira: float,
    email: str,
    transaction_ref: str,
    merchant_type: str,
    callback_url: str,
) -> dict:
    """
    Calls POST /transaction/initiate on Squad sandbox.
    Returns Squad's full response dict on success.
    Raises ValueError if Squad returns a non-200 status.

    AMOUNT NOTE:
    Squad expects amount in kobo (lowest currency unit).
    ₦1 = 100 kobo. So ₦5,000 = 500_000 kobo.
    We multiply here so the rest of the app always works in Naira.

    CALLBACK URL:
    After the customer completes payment on Squad's checkout page,
    Squad redirects them to this URL with ?transaction_ref=... appended.
    In development this points to your local frontend. In production,
    point this to your live frontend URL.

    METADATA:
    We store merchant_type here so it comes back in the webhook payload
    and the verify response — useful for fraud engine context later.
    """

    # Convert Naira → kobo (Squad requires lowest currency unit)
    amount_kobo = int(amount_naira * 100)

    payload = {
        "amount":          amount_kobo,
        "email":           email,
        "currency":        "NGN",
        "initiate_type":   "inline",       # tells Squad to return a checkout_url
        "transaction_ref": transaction_ref,
        "callback_url":    callback_url,
        "metadata": {
            # This will be echoed back in webhook + verify response
            "merchant_type": merchant_type,
        },
    }

    response = requests.post(
        f"{SQUAD_BASE_URL}/transaction/initiate",
        json=payload,
        headers=_headers(),
        timeout=15,  # fail fast if Squad is slow
    )

    data = response.json()

    # Squad returns status 200 for success, 4xx for errors
    if not data.get("success"):
        raise ValueError(
            f"Squad initialization failed: {data.get('message', 'Unknown error')}"
        )

    return data  # contains data.data.checkout_url and data.data.transaction_ref


# ── verify_transaction ────────────────────────────────────────────────────────

def verify_transaction(transaction_ref: str) -> dict:
    """
    Calls GET /transaction/verify/{transaction_ref} on Squad sandbox.
    Returns the full response dict.

    TRANSACTION STATUS VALUES (from Squad docs):
      "Success"   → payment completed and confirmed
      "Failed"    → payment attempted but failed
      "Abandoned" → customer opened checkout but did not pay
      "Pending"   → payment initiated but not yet confirmed

    Only "Success" should trigger fraud engine fulfillment.
    The merchant sees this on the dashboard and decides what to do.
    """

    response = requests.get(
        f"{SQUAD_BASE_URL}/transaction/verify/{transaction_ref}",
        headers=_headers(),
        timeout=15,
    )

    data = response.json()

    # Squad returns 400 with data=null for invalid references
    if response.status_code == 400 or not data.get("success"):
        raise ValueError(
            f"Squad verification failed for ref '{transaction_ref}': "
            f"{data.get('message', 'Unknown error')}"
        )

    return data  # contains data.data.transaction_status, transaction_amount, etc.


# ── verify_webhook_signature ──────────────────────────────────────────────────

def verify_webhook_signature(payload_bytes: bytes, squad_signature: str) -> bool:
    """
    Validates that a webhook POST actually came from Squad and was not forged.

    HOW IT WORKS:
    Squad signs the raw request body using HMAC-SHA512 with your secret key.
    They put the resulting hash in the request header as 'x-squad-signature'.
    We recompute the same hash ourselves and compare.
    If they match → the webhook is genuine. If not → discard it.

    IMPORTANT:
    - Use the RAW request body bytes, not a parsed JSON dict.
      JSON serialization can change key order and break the signature.
    - Use your SQUAD_SECRET_KEY (not the public key) as the HMAC key.

    Args:
        payload_bytes:    Raw request body as bytes (from Request.body())
        squad_signature:  Value of the 'x-squad-signature' header

    Returns:
        True if signature is valid, False otherwise
    """

    expected = hmac.new(
        SQUAD_SECRET_KEY.encode("utf-8"),
        payload_bytes,
        hashlib.sha512,
    ).hexdigest()

    # Use hmac.compare_digest to prevent timing attacks
    return hmac.compare_digest(expected, squad_signature)