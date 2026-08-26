# Demo Script

## Setup (2 minutes)
1. Open two terminals
2. Terminal 1: `cd backend && python app.py`
3. Terminal 2: `cd frontend && npm run dev`
4. Open http://localhost:5173

## Walkthrough (5 minutes)

### 1. Dashboard (1 min)
- Show KPI cards: Total Leads, High-Risk, High-Intent, Recoverable
- Highlight risk distribution and temperature charts
- Point out the high-risk leads table

### 2. Lead Management (1 min)
- Navigate to Leads page
- Show filters: temperature, risk, source
- Click a high-risk lead to view details

### 3. Lead Details & AI (2 min)
- Show intent score, conversion probability, drop-off risk, recovery probability
- Scroll to "Why is this lead at risk?" - SHAP explanation
- Show "Why this recommendation?" - reasoning
- Click "Recalculate AI Prediction" to trigger fresh ML prediction
- Click "Execute Recommended Action" to simulate action (DEMO MODE badge visible)

### 4. AI Insights (1 min)
- Show top leads to recover
- Show highest-risk leads
- Show high-intent inactive leads
- Point out the AI insight summary at the top

## Key Talking Points
- Real ML models trained on 5,000 synthetic leads
- SHAP explainability for every prediction
- Rule-based next-best-action engine
- No real data or financial information processed
- Built for Razorpay AI Buildathon - AI Revenue Recovery theme
