
from ml_engine import predict_fraud


def analyze_transaction(tx: dict, stats: dict) -> dict:

    risk_score = 0
    signals    = []

    amount   = tx["amount"]
    channel  = tx["channel"]
    merchant = tx["merchant_type"]
    hour     = tx["hour"]
    location = tx["location"]

    # ── RULE 1: Amount Anomaly ────────────────────────────────────────
    if amount > stats["high_amount_threshold"]:
        risk_score += 30
        signals.append(f"Unusually high amount (₦{amount:,.0f})")
    elif amount > stats["avg_amount"] * 2:
        risk_score += 15
        signals.append("Amount significantly above average")

    # ── RULE 2: Off-Hour Activity ─────────────────────────────────────
    if hour in stats["fraud_hours"]:
        risk_score += 20
        signals.append(f"Transaction at suspicious hour ({hour}:00)")
    elif hour < 6 or hour > 22:
        risk_score += 10
        signals.append("Transaction outside normal banking hours")

    # ── RULE 3: Risky Merchant ────────────────────────────────────────
    if merchant in stats["risky_merchants"]:
        risk_score += 20
        signals.append(f"High-risk merchant category: {merchant}")

    # ── RULE 4: Suspicious Channel ────────────────────────────────────
    if channel in stats["fraud_channels"]:
        risk_score += 15
        signals.append(f"Channel associated with fraud patterns: {channel}")

    # ── RULE 5: Unknown Location ──────────────────────────────────────
    if location.lower() in ["other", "unknown", ""]:
        risk_score += 10
        signals.append("Unrecognized or generic location")

    # ── RULE 6: Combo Risk ────────────────────────────────────────────
    if amount > stats["avg_amount"] * 1.5 and (hour < 6 or hour > 22):
        risk_score += 15
        signals.append("High-amount transaction during off-hours (combo risk)")

    # Normalize rule score to 0–100
    rule_score = min(risk_score, 100)

    # ── ML Layer ──────────────────────────────────────────────────────
    ml_result = predict_fraud(tx, stats)
    ml_proba  = ml_result["fraud_probability"]   # 0.0 – 1.0
    ml_score = min((ml_proba / 0.005) * 100, 100) # Scale ML probability to 0–100 based on expected range (0%–0.5%)

    # ── Ensemble: 50/50 blend ─────────────────────────────────────────
    if ml_result["model_verdict"] == "UNAVAILABLE":
        # ML model not loaded — rules only
        final_score = rule_score
        signals.append("ℹ️ ML model unavailable — rule-based scoring only")
    else:
        final_score = (rule_score * 0.5) + (ml_score * 0.5)

        # Add ML signal only if it meaningfully disagrees with rules
        if ml_proba >= 0.6 and rule_score < 40:
            signals.append(f"ML model flagged high fraud probability ({ml_proba:.0%}) despite low rule score")
        elif ml_proba < 0.2 and rule_score >= 60:
            signals.append(f"ML model low confidence ({ml_proba:.0%}) — rules driving risk score")

    final_score = round(min(final_score, 100), 1)

    # ── Classify — HIGH requires both layers to agree ─────────────────
    rule_high = rule_score  >= 60
    ml_high   = ml_proba    >= 0.6

    if final_score >= 70 and (rule_high or ml_high):
        risk_level = "HIGH"
        action     = "Hold transaction and alert fraud team immediately"
    elif final_score >= 35:
        risk_level = "MEDIUM"
        action     = "Flag for review or request additional verification"
    else:
        risk_level = "LOW"
        action     = "Allow transaction"

    return {
        "risk_score":        final_score,
        "risk_level":        risk_level,
        "signals":           signals if signals else ["No suspicious patterns detected"],
        "recommended_action": action,
        "ml_insights": {
            "fraud_probability": ml_proba,
            "model_verdict":     ml_result["model_verdict"],
            "top_features":      ml_result["top_features"],
        }
    }