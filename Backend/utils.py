
from datetime import datetime

def get_current_hour() -> int:
    """Returns current hour (0–23). Useful for live mode if hour isn't passed."""
    return datetime.now().hour


def format_risk_response(transaction_id: str, result: dict, explanation: str) -> dict:
    """
    Merges fraud engine output + AI explanation into the final API response.
    Keeps main.py clean.
    """
    return {
        "transaction_id": transaction_id,
        "risk_score": result["risk_score"],
        "risk_level": result["risk_level"],
        "signals": result["signals"],
        "ml_insights": result["ml_insights"],
        "ai_explanation": explanation,
        "recommended_action": result["recommended_action"]
    }


def is_demo_transaction(transaction_id: str) -> bool:
    """Checks if a transaction ID is a demo/test one."""
    return transaction_id.startswith("DEMO_") or transaction_id.startswith("TXN_TEST")