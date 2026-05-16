
import joblib
import pandas as pd


# ── Load model + encoders once at import time ─────────────────────────

try:
    MODEL    = joblib.load("fraud_model.pkl")
    ENCODERS = joblib.load("encoders.pkl")
    print("✅ ML model and encoders loaded.")
except FileNotFoundError:
    MODEL    = None
    ENCODERS = {}
    print("⚠️  fraud_model.pkl not found. ML scoring will be skipped.")

# Features must match exactly what the model was trained on
FEATURES = [
    "amount",
    "hour",
    "channel",
    "merchant_category",
    "velocity_score",
    "amount_vs_mean_ratio",
    "merchant_risk_score",
    "composite_risk",
    "tx_count_24h"
]

# Pre-extract feature importances once (not per request)
# Returns list of {feature, importance} sorted by importance descending
def _get_feature_importances() -> list:
    if MODEL is None:
        return []
    importances = MODEL.feature_importances_  # numpy array, one value per feature
    pairs = zip(FEATURES, importances)
    sorted_pairs = sorted(pairs, key=lambda x: x[1], reverse=True)
    return [
        {"feature": feat, "importance": round(float(imp), 3)}
        for feat, imp in sorted_pairs[:5]  # top 5 only
    ]

# Cached at startup — same for every transaction
TOP_FEATURES = _get_feature_importances()


def predict_fraud(tx: dict, stats: dict) -> dict:
    """
    Predicts fraud probability for a single transaction.

    tx    → raw transaction dict from the API request
    stats → dataset stats from dataset_loader (used to fill derived fields)

    Returns dict with fraud_probability, model_verdict, top_features.
    """

    # If model failed to load, return a safe default so the app still works
    if MODEL is None:
        return {
            "fraud_probability": 0.0,
            "model_verdict":     "UNAVAILABLE",
            "top_features":      []
        }

    # ── Build the feature row ─────────────────────────────────────────
    # Some features (velocity_score etc.) aren't in the API request,
    # so we derive them from what we have or fall back to dataset averages.

    amount       = float(tx.get("amount", 0))
    avg_amount   = stats.get("avg_amount", 1)  # avoid divide-by-zero

    # Encode categorical columns using the same encoders from training
    channel_raw  = tx.get("channel", "Mobile")
    merchant_raw = tx.get("merchant_type", "Other")

    # LabelEncoder.transform() needs a list, returns array
    # If the value wasn't seen during training, fall back to 0
    try:
        channel_enc  = ENCODERS["channel"].transform([channel_raw])[0]
    except ValueError:
        channel_enc  = 0  # unseen label → treat as first class

    try:
        merchant_enc = ENCODERS["merchant_category"].transform([merchant_raw])[0]
    except ValueError:
        merchant_enc = 0

    # Derived features — approximated from available inputs
    amount_vs_mean_ratio = amount / avg_amount if avg_amount > 0 else 1.0

    # velocity_score, merchant_risk_score, composite_risk aren't in the API
    # request — use dataset medians as neutral stand-ins
    velocity_score       = stats.get("avg_velocity_score", 0.2)
    merchant_risk_score  = stats.get("avg_merchant_risk_score", 0.3)
    composite_risk       = stats.get("avg_composite_risk", 0.25)
    tx_count_24h         = tx.get("tx_count_24h", 1)

    # Assemble into a single-row DataFrame (model expects this shape)
    row = pd.DataFrame([{
        "amount":               amount,
        "hour":                 int(tx.get("hour", 12)),
        "channel":              channel_enc,
        "merchant_category":    merchant_enc,
        "velocity_score":       velocity_score,
        "amount_vs_mean_ratio": amount_vs_mean_ratio,
        "merchant_risk_score":  merchant_risk_score,
        "composite_risk":       composite_risk,
        "tx_count_24h":         tx_count_24h,
    }])

    # ── Predict ───────────────────────────────────────────────────────
    # predict_proba returns [[prob_normal, prob_fraud]]
    # We want the fraud probability → index [0][1]
    proba = MODEL.predict_proba(row)[0][1]

    # ── Verdict from probability ──────────────────────────────────────
    # AFTER — calibrated to model's actual output range
    if proba >= 0.003:       # 0.4% and above → HIGH
        verdict = "HIGH"
    elif proba >= 0.001:     # 0.1% – 0.3% → MEDIUM
        verdict = "MEDIUM"
    else:
        verdict = "LOW"

    return {
        "fraud_probability": round(float(proba), 3),
        "model_verdict":     verdict,
        "top_features":      TOP_FEATURES   # same for all — from global importances
    }

