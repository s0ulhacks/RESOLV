
from pydantic import BaseModel
from typing   import Optional, List


# ── Unchanged ─────────────────────────────────────────────────────────────────

class TransactionRequest(BaseModel):
    transaction_id:  Optional[str] = "TXN_TEST"
    amount:          float
    channel:         str
    merchant_type:   str
    location:        str
    hour:            int

class TransactionResponse(BaseModel):
    transaction_id:     str
    risk_score:         float
    risk_level:         str
    signals:            List[str]
    ai_explanation:     str
    recommended_action: str

class VerifyPaymentResponse(BaseModel):
    transaction_ref:    str
    payment_status:     str
    amount_paid:        Optional[float]     = None
    email:              Optional[str]       = None
    payment_channel:    Optional[str]       = None
    risk_score:         Optional[float]     = None
    risk_level:         Optional[str]       = None
    signals:            Optional[List[str]] = None
    ai_explanation:     Optional[str]       = None
    recommended_action: Optional[str]       = None
    message:            str

class DecisionRequest(BaseModel):
    action: str                    # "Approve" | "Flag for Review" | "Block"
    reason: Optional[str] = None


# ── NEW: Score-only models ────────────────────────────────────────────────────

class ScoreRequest(BaseModel):
    """
    NEW. Body for POST /score.
    Same fields as before minus transaction_ref (we generate that server-side).
    Called the moment the customer clicks "Analyze & Pay" — before any Squad interaction.
    """
    email:         str
    amount:        float
    channel:       str
    merchant_type: str
    location:      str
    hour:          int


class ScoreResponse(BaseModel):
    """
    NEW. What /score returns.
    Identical shape to the old PaymentInitResponse but WITHOUT checkout_url.
    The frontend uses this to populate the dashboard immediately.
    checkout_url only comes later if the merchant clicks Approve.
    """
    transaction_ref:    str     # CT-... ref — merchant uses this to call /decision
    risk_score:         float
    risk_level:         str
    signals:            List[str]
    ai_explanation:     str
    recommended_action: str
    amount:             float
    email:              str
    merchant_type:      str
    location:           str


# ── MODIFIED: PaymentInitRequest now accepts optional transaction_ref ─────────

class PaymentInitRequest(BaseModel):
    """
    MODIFIED. Body for POST /initialize-payment.
    transaction_ref is now optional — if provided, the backend looks up the
    existing fraud result from /score instead of running the engine again.
    This keeps the score seen by the merchant identical to what Squad gets.
    """
    transaction_ref: Optional[str] = None   # ADDED: from the /score response
    email:           str
    amount:          float
    channel:         str
    merchant_type:   str
    location:        str
    hour:            int


class PaymentInitResponse(BaseModel):
    transaction_ref:    str
    checkout_url:       str
    risk_score:         float
    risk_level:         str
    signals:            List[str]
    ai_explanation:     str
    recommended_action: str
    amount:             float
    email:              str
    merchant_type:      str
    location:           str