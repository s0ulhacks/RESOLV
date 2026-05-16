

from fastapi import FastAPI, HTTPException, Request, Header
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from dotenv import load_dotenv
from datetime import datetime
import random
import json
import os

from models import (
   # TransactionRequest, TransactionResponse,
    ScoreRequest, ScoreResponse,            # NEW
    PaymentInitRequest, PaymentInitResponse,
    VerifyPaymentResponse,
    DecisionRequest,
)

from fraud_engine   import analyze_transaction
from ai_explainer   import generate_explanation
from utils          import format_risk_response
from squad_client   import (
    initialize_transaction,
    verify_transaction,
    verify_webhook_signature,
)

load_dotenv()

# ── Global state ──────────────────────────────────────────────────────────────
dataset             = None
dataset_stats       = None
transaction_history = []
fraud_results_store: dict = {}   # keyed by transaction_ref
decisions_store:     dict = {}   # keyed by transaction_ref

SQUAD_CALLBACK_URL = os.getenv("SQUAD_CALLBACK_URL", "http://localhost:5173/dashboard")


# ── Lifespan ──────────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    global dataset, dataset_stats
    print("📦 Loading NIBSS fraud dataset stats...")
    with open("data/dataset_stats.json", "r") as f:
        dataset_stats = json.load(f)
    print("✅ Stats loaded. CoreTrust is ready.")
    yield
    print("🛑 Shutting down.")


# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="CoreTrust API",
    version="3.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── /health ───────────────────────────────────────────────────────────────────
@app.get("/health")
def health_check():
    return {
        "status":             "running",
        "dataset_loaded":     dataset is not None,
        "scored":             len(fraud_results_store),
        "decisions_recorded": len(decisions_store),
    }


# ── /score  (NEW — replaces the fraud half of /initialize-payment) ────────────
@app.post("/score", response_model=ScoreResponse)
def score_transaction(req: ScoreRequest):
    """
    NEW ENDPOINT. Step 1 of the new flow.

    Runs the fraud engine and Gemini explanation ONLY.
    Does NOT touch Squad at all.
    Returns a transaction_ref the frontend uses for all subsequent calls.

    Called by: frontend when customer clicks "Analyze & Pay"
    Triggers:  dashboard to load with fraud result immediately
    Next step: merchant reviews, then frontend calls either
               POST /initialize-payment (Approve) or
               POST /decision/{ref}     (Flag / Block)
    """
    if dataset_stats is None:
        raise HTTPException(status_code=503, detail="Dataset not loaded yet.")

    # Generate a ref that will follow this transaction through its entire lifecycle
    ref = f"CT-{int(datetime.now().timestamp() * 1000)}"

    tx_dict = {
        "transaction_id": ref,
        "amount":         req.amount,
        "channel":        req.channel,
        "merchant_type":  req.merchant_type,
        "location":       req.location,
        "hour":           req.hour,
    }

    fraud_result = analyze_transaction(tx_dict, dataset_stats)
    explanation  = generate_explanation(
        fraud_result["risk_score"],
        fraud_result["risk_level"],
        fraud_result["signals"],
        fraud_result["ml_insights"],
    )

    # Store so /initialize-payment and /decision can retrieve it
    fraud_results_store[ref] = {
        "risk_score":         fraud_result["risk_score"],
        "risk_level":         fraud_result["risk_level"],
        "signals":            fraud_result["signals"],
        "ai_explanation":     explanation,
        "recommended_action": fraud_result["recommended_action"],
        "amount":             req.amount,
        "email":              req.email,
        "merchant_type":      req.merchant_type,
        "location":           req.location,
        "status":             "pending_decision",  # pending_decision | approved | flagged | blocked
    }
    transaction_history.append({**tx_dict, **fraud_result, "ai_explanation": explanation})

    return ScoreResponse(
        transaction_ref    = ref,
        risk_score         = fraud_result["risk_score"],
        risk_level         = fraud_result["risk_level"],
        signals            = fraud_result["signals"],
        ai_explanation     = explanation,
        recommended_action = fraud_result["recommended_action"],
        amount             = req.amount,
        email              = req.email,
        merchant_type      = req.merchant_type,
        location           = req.location,
    )


# ── /initialize-payment  (CHANGED — now called only after merchant Approves) ──
@app.post("/initialize-payment", response_model=PaymentInitResponse)
def initialize_payment(req: PaymentInitRequest):
    """
    CHANGED. Step 2 — only reached if merchant clicked Approve.

    Looks up the fraud result already stored by /score,
    then initializes a Squad transaction and returns checkout_url.

    The frontend opens Squad's widget ONLY after this succeeds,
    which means blocked/flagged transactions never touch Squad.
    """
    if dataset_stats is None:
        raise HTTPException(status_code=503, detail="Dataset not loaded yet.")

    # If a transaction_ref was passed (from /score), look up existing fraud result
    # rather than re-scoring. This keeps the score consistent.
    existing = fraud_results_store.get(req.transaction_ref) if req.transaction_ref else None

    if existing:
        # Re-use the already-computed fraud result
        squad_ref    = req.transaction_ref
        risk_score   = existing["risk_score"]
        risk_level   = existing["risk_level"]
        signals      = existing["signals"]
        explanation  = existing["ai_explanation"]
        recommended  = existing["recommended_action"]
    else:
        # Fallback: score fresh (shouldn't happen in normal flow)
        squad_ref = f"CT-{int(datetime.now().timestamp() * 1000)}"
        tx_dict   = {
            "transaction_id": squad_ref,
            "amount":         req.amount,
            "channel":        req.channel,
            "merchant_type":  req.merchant_type,
            "location":       req.location,
            "hour":           req.hour,
        }
        fraud_result = analyze_transaction(tx_dict, dataset_stats)
        explanation  = generate_explanation(
            fraud_result["risk_score"], fraud_result["risk_level"], fraud_result["signals"]
        )
        risk_score  = fraud_result["risk_score"]
        risk_level  = fraud_result["risk_level"]
        signals     = fraud_result["signals"]
        recommended = fraud_result["recommended_action"]
        fraud_results_store[squad_ref] = {
            "risk_score": risk_score, "risk_level": risk_level,
            "signals": signals, "ai_explanation": explanation,
            "recommended_action": recommended,
            "amount": req.amount, "email": req.email,
            "merchant_type": req.merchant_type, "location": req.location,
            "status": "approved",
        }

    # Mark as approved in the store
    fraud_results_store[squad_ref]["status"] = "approved"

    # NOW initialize Squad
    try:
        squad_resp = initialize_transaction(
            amount_naira    = req.amount,
            email           = req.email,
            transaction_ref = squad_ref,
            merchant_type   = req.merchant_type,
            callback_url    = SQUAD_CALLBACK_URL,
        )
    except ValueError as e:
        raise HTTPException(status_code=502, detail=f"Squad error: {str(e)}")

    checkout_url = squad_resp["data"]["checkout_url"]

    return PaymentInitResponse(
        transaction_ref    = squad_ref,
        checkout_url       = checkout_url,
        risk_score         = risk_score,
        risk_level         = risk_level,
        signals            = signals,
        ai_explanation     = explanation,
        recommended_action = recommended,
        amount             = req.amount,
        email              = req.email,
        merchant_type      = req.merchant_type,
        location           = req.location,
    )


# ── /verify-payment/{ref} ─────────────────────────────────────────────────────
@app.get("/verify-payment/{transaction_ref}", response_model=VerifyPaymentResponse)
def verify_payment(transaction_ref: str):
    """
    Called after Squad widget fires onSuccess.
    Confirms payment status with Squad and returns combined result.
    """
    try:
        squad_resp = verify_transaction(transaction_ref)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

    squad_data     = squad_resp.get("data", {})
    payment_status = squad_data.get("transaction_status", "Unknown")
    amount_kobo    = squad_data.get("transaction_amount", 0)
    amount_naira   = round(amount_kobo / 100, 2) if amount_kobo else None
    stored         = fraud_results_store.get(transaction_ref, {})

    messages = {
        "Success":   "Payment confirmed by Squad.",
        "Failed":    "Payment failed on Squad's side.",
        "Abandoned": "Customer did not complete payment.",
        "Pending":   "Payment still processing — check again shortly.",
    }

    return VerifyPaymentResponse(
        transaction_ref    = transaction_ref,
        payment_status     = payment_status,
        amount_paid        = amount_naira,
        email              = squad_data.get("email") or stored.get("email"),
        payment_channel    = squad_data.get("transaction_type"),
        risk_score         = stored.get("risk_score"),
        risk_level         = stored.get("risk_level"),
        signals            = stored.get("signals"),
        ai_explanation     = stored.get("ai_explanation"),
        recommended_action = stored.get("recommended_action"),
        message            = messages.get(payment_status, f"Status: {payment_status}"),
    )


# ── /decision/{ref}  POST ─────────────────────────────────────────────────────
@app.post("/decision/{transaction_ref}")
def record_decision(transaction_ref: str, body: DecisionRequest):
    """
    Called when merchant clicks Approve / Flag / Block.

    For Approve: the frontend will separately call /initialize-payment
                 to get the Squad checkout_url — this endpoint just records the decision.
    For Flag / Block: Squad is never called. Transaction is held/killed here.
    """
    status_map = {
        "Approve":        "approved",
        "Flag for Review": "flagged",
        "Block":          "blocked",
    }

    decision = {
        "transaction_ref": transaction_ref,
        "action":          body.action,
        "reason":          body.reason or "",
        "decided_at":      datetime.now().isoformat(),
    }
    decisions_store[transaction_ref] = decision

    # Update status in fraud store
    if transaction_ref in fraud_results_store:
        fraud_results_store[transaction_ref]["status"] = status_map.get(body.action, "unknown")
        fraud_results_store[transaction_ref]["decision"] = decision

    print(f"⚖️  Decision: {body.action} for {transaction_ref}")

    outcome_messages = {
        "Approve":         "Transaction approved. Opening payment for customer now.",
        "Flag for Review": "Transaction held. Fraud team has been notified.",
        "Block":           "Transaction blocked. Customer will not see checkout.",
    }

    return {
        "status":   "recorded",
        "decision": decision,
        "message":  outcome_messages.get(body.action, "Decision recorded."),
    }


# ── /decision/{ref}  GET ──────────────────────────────────────────────────────
@app.get("/decision/{transaction_ref}")
def get_decision(transaction_ref: str):
    return {"decision": decisions_store.get(transaction_ref)}


# ── /webhook ──────────────────────────────────────────────────────────────────
@app.post("/webhook")
async def squad_webhook(
    request: Request,
    x_squad_signature: str = Header(None),
):
    raw_body = await request.body()

    if not x_squad_signature:
        raise HTTPException(status_code=401, detail="Missing x-squad-signature")
    if not verify_webhook_signature(raw_body, x_squad_signature):
        raise HTTPException(status_code=401, detail="Invalid webhook signature")

    try:
        payload = json.loads(raw_body)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid JSON")

    event = payload.get("Event", "")
    ref   = payload.get("transaction_ref") or payload.get("transaction_reference", "")
    status = payload.get("transaction_status", "")

    print(f"📨 Webhook: event='{event}' ref='{ref}' status='{status}'")

    if event == "charge_completed" and status.lower() == "success":
        stored = fraud_results_store.get(ref, {})
        print(f"✅ Payment confirmed: {ref} | Risk: {stored.get('risk_level')} | Action: {stored.get('recommended_action')}")

    return {"status": "received"}


# ── /demo ─────────────────────────────────────────────────────────────────────
@app.post("/demo")
def run_demo():
    if dataset is None:
        raise HTTPException(status_code=503, detail="Dataset not loaded.")
    fraud_rows = dataset.loc[dataset["is_fraud"] == 1]
    row        = fraud_rows.sample(1).iloc[0]
    demo_tx    = {
        "transaction_id": "DEMO_" + str(random.randint(1000, 9999)),
        "amount":         float(row["amount"]),
        "channel":        str(row["channel"]),
        "merchant_type":  str(row["merchant_category"]),
        "location":       "Other",
        "hour":           int(row["hour"]),
    }
    result      = analyze_transaction(demo_tx, dataset_stats)
    explanation = generate_explanation(result["risk_score"], result["risk_level"], result["signals"])
    return {"source": "demo", **format_risk_response(demo_tx["transaction_id"], result, explanation)}


# ── /history ──────────────────────────────────────────────────────────────────
@app.get("/history")
def get_history(limit: int = 20):
    return {"transactions": transaction_history[-limit:]}