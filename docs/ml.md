# ML Pipeline Documentation

## Dataset

5,000 synthetic lead records generated with realistic feature relationships. A latent "intent" factor drives all behavioral features.

Key features: lead_source, industry, company_size, website_visits, pricing_page_visits, demo_completed, email_engagement, followup_count, last_activity_days, etc.

## Feature Engineering

### Derived Features
| Feature | Description |
|---------|------------|
| engagement_velocity | Interaction rate relative to lead age |
| recency_score | Exponential decay score (14-day half-life) |
| intent_signal | Composite behavioral intent score |
| inactivity_score | Days since activity normalized to 0-100 |
| followup_response_ratio | Response rate to follow-up attempts |
| demo_interest_score | Demo funnel strength with freshness decay |
| pricing_interest_score | Pricing page and quotation engagement |
| sales_engagement_score | Interactions minus slow-response penalty |

### Computed Scores
- **Lead Intent Score** (0-100): Blended behavioral intent independent of ML
- **Drop-off Risk** (0-100): ML-predicted probability of lead churn
- **Recovery Probability** (0-100): Derived from ML predictions + business rules

## Model Training

Three models compared: Logistic Regression, Random Forest, Gradient Boosting.

Selection metric: ROC-AUC on held-out test set (20% split, stratified).

## Explainability

SHAP (SHapley Additive exPlanations) provides per-prediction feature contributions. Falls back to feature importance when SHAP is unavailable.

## Model Performance

| Model | Task | Best | ROC-AUC | F1 |
|-------|------|------|---------|-----|
| Logistic Regression | Conversion | Yes | 0.810 | 0.787 |
| Gradient Boosting | Drop-off | Yes | 0.854 | 0.598 |
