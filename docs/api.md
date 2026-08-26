# API Documentation

Base URL: `http://localhost:5000/api`

All responses follow the format:
```json
{
  "success": true,
  "data": { ... },
  "message": "ok"
}
```

## Health

### GET /api/health
Returns server health status.

## Leads

### GET /api/leads
List leads with filters and pagination.

**Query Parameters:**
- `search` - Search by lead_id, industry, or source
- `source` - Filter by lead source
- `industry` - Filter by industry
- `temperature` - Filter by temperature (HOT/WARM/COLD)
- `page` - Page number (default: 1)
- `per_page` - Results per page (default: 20)

### GET /api/leads/:id
Get a single lead by lead_id.

### POST /api/leads
Create a new lead. Body must include `lead_id`.

### PUT /api/leads/:id
Update lead fields.

### DELETE /api/leads/:id
Delete a lead and all associated data.

### POST /api/leads/:id/predict
Run ML prediction for a lead. Returns prediction, recommendation, and saves both.

## Predictions

### GET /api/prediction/:id
Get the latest prediction for a lead.

### GET /api/explanation/:id
Get SHAP-based explanation for a lead's prediction.

### POST /api/predict/:id
Run a fresh prediction (same as POST /api/leads/:id/predict).

## Recommendations

### GET /api/recommendation/:id
Get the latest recommendation for a lead.

### POST /api/recommendation/:id/execute
Mark a recommendation as executed (demo mode - no real action taken).

## Analytics

### GET /api/analytics/overview
Dashboard overview with totals, averages, and distributions.

### GET /api/analytics/risk-distribution
Temperature and risk level breakdown.

### GET /api/analytics/recovery
Recovery probability statistics and recommendation distribution.

## Activities

### GET /api/activities/:id
Activity log for a specific lead.
