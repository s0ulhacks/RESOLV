# CoreTrust

> AI-powered fraud intelligence middleware for Nigerian payments.
> Scores every transaction before it completes — so merchants decide, not algorithms alone.

---

## What It Does

CoreTrust sits between your payment form and your payment processor (Squad). Before a single kobo moves, it analyzes the transaction using a hybrid fraud engine — rule-based scoring calibrated on the NIBSS dataset combined with a trained XGBoost machine learning model — then generates a plain-English AI explanation via Gemini. The merchant sees the risk score, the signals, the ML probability, and the reasoning — then decides to approve, flag, or block. Only on approval does Squad's checkout open for the customer.

**Fraud stopped before it starts. Not cleaned up after.**

---

## The Flow

```
Customer fills checkout form
        ↓
CoreTrust scores transaction (rules + XGBoost ML + Gemini AI)
        ↓
Merchant sees risk dashboard immediately
        ↓
   ┌────┴─────┬──────────┐
Approve     Flag       Block
   ↓          ↓          ↓
Squad      Held —    Killed —
opens    fraud team  Squad never
         notified     opens
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React + Vite, React Router v6 |
| Backend | Python, FastAPI |
| Rule Engine | Rule-based scoring against NIBSS dataset (pandas) |
| ML Model | XGBoost classifier trained on NIBSS fraud dataset |
| AI Explanation | Google Gemini (`gemini-2.0-flash-lite`) |
| Payment Processing | Squad sandbox API |
| Dataset | NIBSS fraud dataset (1,000,000 transactions, 50k sampled at runtime) |

---

## Project Structure

```
coretrust/
│
├── main.py                 # FastAPI app — all routes
├── models.py               # Pydantic request/response models
├── fraud_engine.py         # Ensemble scoring — rules + ML combined
├── ml_engine.py            # XGBoost model loader + predict_fraud()
├── ai_explainer.py         # Gemini explanation generator
├── dataset_loader.py       # NIBSS CSV loader + stats computer
├── squad_client.py         # All Squad API calls (init, verify, webhook)
├── utils.py                # Shared helpers
│
├── data/
│   ├── nibss_fraud_dataset.csv   # Raw dataset (not committed — see deployment)
│   ├── dataset_stats.json        # Precomputed stats (committed)
│   ├── fraud_model.pkl           # Trained XGBoost model
│   └── encoders.pkl              # LabelEncoders for channel + merchant_category
│
├── train_model.py          # One-time model training script
├── save_stats.py           # One-time stats precomputation script
│
├── .env.example
└── src/                    # React frontend
    ├── main.jsx
    ├── App.jsx
    ├── index.css
    ├── context/
    │   └── TransactionContext.jsx
    ├── data/
    │   └── seedTransactions.js
    ├── utils/
    │   ├── analyzeTransaction.js
    │   └── fakePoller.js
    ├── pages/
    │   ├── CheckoutPage.jsx
    │   └── DashboardPage.jsx
    └── components/
        ├── checkout/
        │   ├── CheckoutForm.jsx
        │   └── ProcessingOverlay.jsx
        └── dashboard/
            ├── DashboardHeader.jsx
            ├── TransactionFeed.jsx
            ├── RiskMeter.jsx
            ├── AIExplanation.jsx
            └── TransactionDetail.jsx
```

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Server status + dataset loaded check |
| `POST` | `/score` | **Step 1** — Run fraud engine + Gemini. No Squad. |
| `POST` | `/initialize-payment` | **Step 2** — Initialize Squad (only after Approve) |
| `GET` | `/verify-payment/{ref}` | Verify Squad payment status post-checkout |
| `POST` | `/decision/{ref}` | Record merchant decision (Approve / Flag / Block) |
| `GET` | `/decision/{ref}` | Retrieve recorded decision |
| `POST` | `/webhook` | Squad webhook receiver (HMAC-verified) |
| `POST` | `/demo` | Test the full pipeline with a random NIBSS fraud row |
| `GET` | `/history` | Last N analyzed transactions |

---

## Setup

### Prerequisites

- Python 3.10+
- Node.js 18+
- A [Squad sandbox account](https://dashboard.squadco.com)
- A [Google AI Studio](https://aistudio.google.com) API key (Gemini)

### 1. Backend

```bash
cd coretrust

python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate

pip install fastapi uvicorn python-dotenv pandas google-generativeai requests xgboost scikit-learn joblib numpy

cp .env.example .env
# Edit .env and fill in your keys

uvicorn main:app --reload --port 8000
```

The API will be live at `http://localhost:8000`.  
Interactive docs at `http://localhost:8000/docs`.

### 2. Train the ML Model (one-time)

Before running the server for the first time, train the XGBoost model against the NIBSS dataset:

```bash
python train_model.py
```

This produces two files in `data/`:
- `fraud_model.pkl` — the trained XGBoost classifier
- `encoders.pkl` — LabelEncoders for categorical features

Then precompute the dataset stats so the server doesn't need the raw CSV at runtime:

```bash
python save_stats.py
```

This produces `data/dataset_stats.json`. After this, the raw CSV is no longer needed by the server.

### 3. Frontend

```bash
npm create vite@latest coretrust-ui -- --template react
cd coretrust-ui

npm install react-router-dom

# Copy the src/ folder from this repo into your Vite project

# Add to index.html inside <head>:
# <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;600;700&display=swap" rel="stylesheet" />

cp ../frontend.env.example .env

npm run dev
```

---

## Environment Variables

### Backend `.env`

```env
GEMINI_API_KEY=your_gemini_api_key_here

SQUAD_SECRET_KEY=sandbox_sk_your_secret_key_here
SQUAD_PUBLIC_KEY=sandbox_pk_your_public_key_here
SQUAD_BASE_URL=https://sandbox-api-d.squadco.com
SQUAD_CALLBACK_URL=http://localhost:5173/dashboard
```

### Frontend `.env`

```env
VITE_SQUAD_PUBLIC_KEY=sandbox_pk_your_public_key_here
```

---

## Running the Demo

```bash
# Terminal 1
uvicorn main:app --reload --port 8000

# Terminal 2
npm run dev
```

Open `http://localhost:5173`.

### Demo Scenarios

| Scenario | Details | Expected Result |
|---|---|---|
| **Safe Transaction** | ₦8,000 · Mobile · Grocery · Lagos · 2pm | LOW risk — Approve recommended |
| **Suspicious Transaction** | ₦280,000 · Web · Transfer · Ibadan · 11pm | MEDIUM risk — Flag recommended |
| **Fraudulent Transaction** | ₦950,000 · Web · Transfer · Unknown · 3am | HIGH risk — Block recommended |

### Squad Test Card

```
Card number:  4242 4242 4242 4242
Expiry:       Any future date (e.g. 12/26)
CVV:          123
PIN:          1234
OTP:          123456
```

---

## How the Fraud Engine Works

CoreTrust uses a three-layer hybrid scoring system. Every transaction passes through all three layers simultaneously, and the results are blended into a single final score.

### Layer 1 — Rule-Based Engine

Rules are derived from statistical thresholds computed against the NIBSS dataset. Each triggered rule adds to the risk score:

| Signal | Points | Condition |
|---|---|---|
| High amount | +30 | Above 95th percentile of normal transactions |
| Elevated amount | +15 | More than 2× the dataset average |
| Suspicious hour | +20 | Hour matches top fraud hours from dataset |
| Off-hours | +10 | Before 6am or after 10pm |
| Risky merchant | +20 | Category in top 5 fraud merchant types in dataset |
| Fraud channel | +15 | Channel statistically associated with fraud |
| Unknown location | +10 | Location is "Other", "Unknown", or empty |
| Combo risk | +15 | High amount AND off-hours together |

Rule scores are capped at 100.

### Layer 2 — XGBoost ML Model

A gradient-boosted decision tree classifier trained on the full 1,000,000-row NIBSS dataset. It outputs a fraud probability (0.0 – 1.0) independently of the rules.

**Training details:**

| Parameter | Value |
|---|---|
| Algorithm | XGBoost (`XGBClassifier`) |
| Training set | 800,000 transactions (80/20 split, stratified) |
| Class imbalance handling | `scale_pos_weight=332` (997k normal : 3k fraud) |
| Features | amount, hour, channel, merchant_category, velocity_score, amount_vs_mean_ratio, merchant_risk_score, composite_risk, tx_count_24h |

**Model performance on held-out test set:**

| Metric | Normal (0) | Fraud (1) |
|---|---|---|
| Precision | 1.00 | 0.15 |
| Recall | 0.99 | 0.76 |
| F1-score | 0.99 | 0.26 |
| Support | 199,400 | 600 |

The model catches **76% of real fraud cases** (recall). The lower precision (0.15) is expected — at a 332:1 imbalance, the model casts a wide net, which is the correct tradeoff for fraud detection where missing fraud is more costly than a false positive.

**Top features by importance:**

| Feature | Importance |
|---|---|
| amount_vs_mean_ratio | 42.2% |
| amount | 17.0% |
| channel | 10.0% |
| composite_risk | 5.9% |
| velocity_score | 5.8% |

The single most predictive signal is how much the transaction amount deviates from that customer's historical average — consistent with how fraud actually works in practice.

### Layer 3 — Ensemble Scoring

The rule score and ML probability are blended 50/50 into a final score. Neither layer dominates:

```
final_score = (rule_score × 0.5) + (ml_probability × 100 × 0.5)
```

A HIGH verdict requires at least one layer to strongly agree. If the ML flags high probability but rules are quiet (or vice versa), the result is MEDIUM — reducing both false positives and missed fraud.

| Final Score | Risk Level | Action |
|---|---|---|
| 0 – 34 | LOW | Allow transaction |
| 35 – 69 | MEDIUM | Flag for review / request verification |
| 70 – 100 | HIGH | Hold transaction, alert fraud team |

### Layer 4 — AI Explanation (Gemini)

The risk score, signals, ML probability, and top influencing features are sent to Gemini, which returns a plain-English explanation for the merchant or fraud analyst. Gemini explains the decision — it does not make it.

---

## Testing the Backend Independently

1. **`GET /health`** — confirms dataset stats loaded. `dataset_loaded` should be `true`.
2. **`POST /demo`** — tests fraud engine + ML + Gemini end to end.
3. **`POST /score`** — tests scoring with your own values.
4. **`POST /initialize-payment`** — tests Squad connection.

---

## Deployment

**Frontend → Vercel.** Add `VITE_SQUAD_PUBLIC_KEY` in Vercel environment variables. Add a `vercel.json` at the frontend root:

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/" }]
}
```

**Backend → Render.** The raw CSV is not deployed — only `dataset_stats.json`, `fraud_model.pkl`, and `encoders.pkl` are committed. This keeps Render's memory usage well within the free tier limit.

Set these environment variables in the Render dashboard:
```
GEMINI_API_KEY
SQUAD_SECRET_KEY
SQUAD_PUBLIC_KEY
SQUAD_BASE_URL
SQUAD_CALLBACK_URL
```

Start command:
```bash
uvicorn main:app --host 0.0.0.0 --port $PORT
```

> **Note:** Render free tier spins down after 15 minutes of inactivity. Open your Render URL a couple of minutes before presenting to wake the server up.

---

## Webhooks (Optional for Local Dev)

```bash
ngrok http 8000
# Copy the https URL → Squad dashboard → Webhook URL → https://your-url.ngrok.io/webhook
```

Webhook events are HMAC-SHA512 verified using `SQUAD_SECRET_KEY`.

---

## Roadmap (Post-Hackathon)

- [ ] Replace in-memory stores with PostgreSQL
- [ ] Real-time feature store for live velocity tracking (replaces static dataset medians)
- [ ] Retrain ML model on larger labelled dataset with richer features
- [ ] Multi-merchant authentication (JWT)
- [ ] Squad refund API integration for blocked transactions
- [ ] Webhook-driven merchant email/Slack notifications
- [ ] Dashboard analytics — fraud rate over time, decision audit trail
- [ ] Model drift monitoring — alert when live distribution shifts from training data

---

## Built With

- [FastAPI](https://fastapi.tiangolo.com)
- [XGBoost](https://xgboost.readthedocs.io)
- [scikit-learn](https://scikit-learn.org)
- [Google Gemini](https://ai.google.dev)
- [Squad by GTBank](https://squadco.com)
- [NIBSS](https://nibss-plc.com.ng) fraud dataset
- [React](https://react.dev) + [Vite](https://vitejs.dev)
- [React Router](https://reactrouter.com)

---

## License

MIT