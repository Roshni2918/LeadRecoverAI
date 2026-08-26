# Architecture

## System Overview

LEADRECOVER AI follows a clean client-server architecture:

```
React Frontend (Vite)  <-->  Flask REST API  <-->  SQLite Database
                                  |
                           ML Pipeline
                          (Scikit-learn + SHAP)
```

## Data Flow

1. **Lead Data Ingestion**: Leads are created via API or imported from CSV
2. **Feature Engineering**: Raw features are transformed into derived behavioral signals
3. **ML Prediction**: Conversion probability and drop-off risk are predicted
4. **Risk & Intent Analysis**: Intent score, temperature, and recovery probability computed
5. **Reason Detection**: Rule-based engine identifies why a lead may be going cold
6. **Next Best Action**: Recommendation engine suggests optimal next step
7. **Explainability**: SHAP provides feature-level contributions for each prediction
8. **Action Execution**: Sales team executes recommended actions (demo mode)
9. **Outcome Tracking**: All activities are logged for analysis

## Component Architecture

### Frontend (React + Vite)
- **Pages**: Dashboard, Leads, Lead Detail, AI Insights, Analytics, Settings
- **Components**: Reusable UI elements (KPI cards, tables, charts, badges, modals)
- **Services**: Axios-based API layer with error handling
- **Styling**: CSS custom properties with dark theme

### Backend (Flask)
- **Routes**: Blueprint-based modular API endpoints
- **Database**: SQLite with raw SQL (no ORM)
- **ML**: Scikit-learn pipelines with joblib persistence
- **Explainability**: SHAP with feature-importance fallback

### ML Pipeline
- **Training**: Multi-model comparison with metric-based selection
- **Prediction**: Thread-safe lazy-loading of model artifacts
- **Features**: Consistent feature engineering between training and inference
