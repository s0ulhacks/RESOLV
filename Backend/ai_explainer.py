
import os
from dotenv import load_dotenv
from google import genai

load_dotenv()
client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))


def generate_explanation(
    risk_score:  float,
    risk_level:  str,
    signals:     list,
    ml_insights: dict = None   # ← new, optional so nothing breaks
) -> str:

    signals_text = "\n".join(f"- {s}" for s in signals)

    # Build ML section only if insights are available
    ml_section = ""
    if ml_insights and ml_insights.get("model_verdict") != "UNAVAILABLE":
        proba     = ml_insights.get("fraud_probability", 0)
        verdict   = ml_insights.get("model_verdict", "N/A")
        features  = ml_insights.get("top_features", [])
        feat_text = "\n".join(
            f"  • {f['feature']} (importance: {f['importance']})"
            for f in features[:3]   # top 3 is enough for the explanation
        )
        ml_section = f"""
ML Model Assessment:
- Fraud probability: {proba:.0%}
- Model verdict: {verdict}
- Most influential features:
{feat_text}
"""

    prompt = f"""You are a fraud analyst assistant for a Nigerian fintech.

A transaction was scored by our hybrid fraud engine (rule-based + XGBoost ML model):

Risk Score: {risk_score}/100
Risk Level: {risk_level}

Rule-based signals:
{signals_text}
{ml_section}
Write a clear explanation (3–4 sentences) for a fraud analyst or merchant.
Cover: what the rule signals mean, what the ML model found, and why the
overall risk level is {risk_level}. Do NOT suggest new rules."""

    message = client.models.generate_content(
        model="gemini-3.1-flash-lite",
        contents=prompt
    )

    if message.candidates and message.candidates[0].content:
        return message.text
    return "Explanation unavailable."