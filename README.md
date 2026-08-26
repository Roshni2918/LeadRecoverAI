# LEADRECOVER AI

**AI-Powered Lost Lead Recovery & Next-Best-Action Agent**

A Razorpay AI Buildathon project under the **AI Revenue Recovery** theme.

---

## Problem

Businesses receive many leads from websites, demos, campaigns, and referrals. Some leads show strong interest but later become inactive. Sales teams lack visibility into which leads are slipping away, why they are going cold, and what the best next action is to recover them.

## Solution

LEADRECOVER AI analyzes lead behavior and engagement data to:

1. Calculate a **Lead Intent Score** (0-100)
2. Predict **Conversion Probability**
3. Predict **Lead Drop-off/Churn Risk**
4. Estimate **Recovery Probability**
5. Identify the most likely **reason for inactivity**
6. Recommend the **Next Best Action** for each lead
7. Provide **SHAP-based explainable AI** for every prediction
8. Track recovered/lost leads with a full **activity timeline**

---

## Features

- **ML-powered predictions**: Logistic Regression, Random Forest, and Gradient Boosting models trained on 5,000 synthetic leads
- **9 Next-Best-Action rules**: Personalized Follow-up, Demo Reminder, Product Recommendation, Offer Demo, Sales Escalation, Send Case Study, Send Pricing, Wait & Monitor, Low Priority Nurture
- **SHAP explainability**: Every prediction includes top positive and negative feature contributions
- **Interactive dashboard**: KPI cards, risk distribution, temperature analysis, recovery trends
- **Lead management**: Search, filter, sort, pagination, add new leads
- **AI Insights page**: Top recovery candidates, highest-risk leads, common drop-off reasons
- **Demo mode**: Action execution simulated safely - no real emails/messages sent

---

## Architecture

```
Lead Data -> Feature Engineering -> ML Prediction -> Risk & Intent Analysis
    -> Reason Detection -> Next Best Action -> Explainable AI -> Sales Action -> Outcome Tracking
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React.js, Vite, Recharts, React Router, Axios |
| Backend | Python, Flask, Flask-CORS, REST API |
| ML | Pandas, NumPy, Scikit-learn, SHAP, Joblib |
| Database | SQLite |
| Development | VS Code, Git |

---

## ML Approach

### Models Trained

| Target | Best Model | Accuracy | Precision | Recall | F1 | ROC-AUC |
|--------|-----------|----------|-----------|--------|-----|---------|
| Conversion | Logistic Regression | 0.739 | 0.853 | 0.730 | 0.787 | **0.810** |
| Drop-off | Gradient Boosting | 0.832 | 0.672 | 0.539 | 0.598 | **0.854** |

### Feature Engineering

Derived features computed from raw lead data:
- **Engagement Velocity**: Rate of interaction accumulation
- **Recency Score**: Exponential decay over 14-day window
- **Intent Signal**: Composite high-intent behavior score
- **Inactivity Score**: Days since last activity (0-100)
- **Follow-up Response Ratio**: Email/campaign response to follow-ups
- **Demo Interest Score**: Demo funnel strength
- **Pricing Interest Score**: Pricing/quotation engagement
- **Sales Engagement Score**: Interactions minus slow-response penalty

---

## Dataset

This project uses a **synthetic dataset** of 5,000 lead records generated with realistic relationships between features. No real customer data, payment information, or personal data is used.

Generation script: `backend/data/generate_dataset.py`

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| GET | `/api/leads` | List leads (search, filter, paginate) |
| GET | `/api/leads/<id>` | Get single lead |
| POST | `/api/leads` | Create new lead |
| PUT | `/api/leads/<id>` | Update lead |
| DELETE | `/api/leads/<id>` | Delete lead |
| POST | `/api/leads/<id>/predict` | Run ML prediction |
| GET | `/api/prediction/<id>` | Get latest prediction |
| GET | `/api/explanation/<id>` | Get SHAP explanation |
| GET | `/api/recommendation/<id>` | Get recommendation |
| POST | `/api/recommendation/<id>/execute` | Execute recommendation (demo mode) |
| GET | `/api/analytics/overview` | Dashboard overview metrics |
| GET | `/api/analytics/risk-distribution` | Risk level breakdown |
| GET | `/api/analytics/recovery` | Recovery probability stats |
| GET | `/api/activities/<id>` | Activity log for a lead |

---

## Installation

### Prerequisites

- Python 3.10+
- Node.js 18+
- npm

### Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate (Windows)
venv\Scripts\activate

# Activate (macOS/Linux)
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Generate synthetic dataset
python data/generate_dataset.py

# Train ML models
python -m ml.train

# Seed demo data and start server
python app.py
```

Backend runs at: `http://localhost:5000`

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

Frontend runs at: `http://localhost:5173`

The Vite dev server proxies `/api` requests to the Flask backend automatically.

---

## Demo Flow

1. Open `http://localhost:5173` in your browser
2. **Dashboard**: View KPIs, charts, and high-risk leads
3. **Leads**: Browse, search, filter, and click any lead
4. **Lead Details**: See intent score, conversion probability, drop-off risk, recovery probability, activity timeline, AI explanation, and recommended action
5. **Execute Action**: Click "Execute Recommended Action" (demo mode) to simulate the action
6. **Recalculate**: Click "Recalculate AI Prediction" to get fresh ML predictions
7. **AI Insights**: View top recovery candidates, highest-risk leads, and common patterns
8. **Analytics**: Explore temperature distribution, risk levels, recovery buckets, and recommendation stats
9. **Settings**: View system status, model performance, and threshold configurations

### Intentionally Interesting Demo Cases

The seeded dataset includes 100 leads with diverse profiles:

- **HOT leads** (23): High intent + recent activity + high conversion probability
- **WARM leads** (74): Moderate engagement signals
- **COLD leads** (3): Low engagement, high inactivity

---

## Project Structure

```
leadrecover-ai/
├── frontend/                 # React + Vite frontend
│   ├── src/
│   │   ├── components/       # Reusable UI components
│   │   ├── pages/            # Page components
│   │   ├── services/         # API service layer
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── backend/                  # Python Flask backend
│   ├── app.py                # Flask entry point
│   ├── config.py             # Configuration
│   ├── database.py           # SQLite layer
│   ├── models.py             # Data helpers
│   ├── routes/               # API blueprints
│   │   ├── leads.py
│   │   ├── predictions.py
│   │   ├── analytics.py
│   │   └── actions.py
│   ├── ml/                   # Machine learning
│   │   ├── train.py          # Training pipeline
│   │   ├── predict.py        # Prediction service
│   │   ├── features.py       # Feature engineering
│   │   ├── explain.py        # SHAP explainability
│   │   ├── recommendation.py # Next Best Action engine
│   │   └── models/           # Saved models (.pkl)
│   ├── data/
│   │   ├── leads.csv         # Synthetic dataset
│   │   └── generate_dataset.py
│   ├── database/
│   │   └── leadrecover.db    # SQLite database
│   ├── seed_data.py          # Demo data seeder
│   └── requirements.txt
├── ml/                       # ML experiments
├── docs/                     # Documentation
├── .gitignore
├── README.md
└── docker-compose.yml
```

---

## Future Improvements

- Real-time lead scoring via webhook integration
- A/B testing for next-best-action strategies
- Multi-touch attribution modeling
- Integration with CRM systems (HubSpot, Salesforce)
- Email/SMS action execution (with proper permissions)
- Lead scoring model calibration dashboard
- Time-series forecasting for lead conversion timing
- Natural language explanations via LLM integration
- Team collaboration features (assign leads to reps)
- Automated lead scoring from website analytics

---

## Security & Privacy

- Uses **synthetic data only** - no real customer or financial data
- No passwords, payment credentials, or sensitive personal information collected
- API inputs are validated
- Configuration via environment variables
- No secrets exposed in repository

---

## License

MIT

---

*Built for the Razorpay AI Buildathon - AI Revenue Recovery theme*
