import pandas as pd
from sklearn.preprocessing import LabelEncoder
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report
from xgboost import XGBClassifier
import joblib

df = pd.read_csv("data/nibss_fraud_dataset.csv", low_memory=False)  # fixed

features = [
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

target = "is_fraud"

encoders = {}
for col in ["channel", "merchant_category"]:
    le = LabelEncoder()
    df[col] = le.fit_transform(df[col])
    encoders[col] = le

X = df[features]
y = df[target]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y  # stratify keeps fraud ratio in both splits
)

model = XGBClassifier(scale_pos_weight=332)  # fixed — tells model fraud is rare

model.fit(X_train, y_train)

predictions = model.predict(X_test)
print(classification_report(y_test, predictions))

joblib.dump(model, "fraud_model.pkl")
joblib.dump(encoders, "encoders.pkl")