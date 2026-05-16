# Loads the NIBSS CSV once at startup and computes key statistics.
# These stats become the "baseline" for all fraud rules.

import pandas as pd

# We only need these columns for our rule engine
NEEDED_COLUMNS = [
    "amount", "channel", "merchant_category",
    "hour", "is_fraud", "tx_count_24h",
    "amount_mean_total", "merchant_risk_score",
    "velocity_score", "composite_risk"
]

def load_dataset(filepath: str, sample_size: int = 50_000):
    """
    Loads a sample of the dataset to keep memory usage low.
    50k rows is enough to get reliable statistics.
    """
    df = pd.read_csv(filepath, usecols=NEEDED_COLUMNS, nrows=sample_size)

    # Drop rows with missing critical values
    df.dropna(subset=["amount", "channel", "hour"], inplace=True)

    return df


def compute_stats(df: pd.DataFrame) -> dict:
    """
    Computes thresholds from the real dataset.
    All fraud rules are calibrated against these numbers.
    """
    fraud_df = df[df["is_fraud"] == 1]  # Fraud-only rows
    normal_df = df[df["is_fraud"] == 0]

    stats = {
        # Amount above this = suspicious (95th percentile of normal txns)
        "high_amount_threshold": normal_df["amount"].quantile(0.95),

        # Average normal transaction amount
        "avg_amount": normal_df["amount"].mean(),

        # Transactions in 24h above this = high velocity
        "high_velocity_threshold": df["tx_count_24h"].quantile(0.90),

        # Merchant risk score above this = risky merchant
        "merchant_risk_threshold": df["merchant_risk_score"].quantile(0.75),

        # Most common fraud hours (for off-hour detection)
        "fraud_hours": fraud_df["hour"].value_counts().head(5).index.tolist(),

        # Most common fraud channels
        "fraud_channels": fraud_df["channel"].value_counts().head(3).index.tolist(),

        # Most common fraud merchant categories
        "risky_merchants": fraud_df["merchant_category"].value_counts().head(5).index.tolist(),

        "avg_velocity_score": df["velocity_score"].median(),
        "avg_merchant_risk_score": df["merchant_risk_score"].median(),
        "avg_composite_risk": df["composite_risk"].median(),
    }

    return stats


