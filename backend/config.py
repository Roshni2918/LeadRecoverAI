"""
Configuration for LEADRECOVER AI backend.

Centralizes all tunable settings, paths and environment variables.
"""
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Flask
SECRET_KEY = os.environ.get("FLASK_SECRET_KEY", "leadrecover-dev-secret-key-change-in-prod")
DEBUG = os.environ.get("FLASK_DEBUG", "0") == "1"
HOST = os.environ.get("FLASK_HOST", "0.0.0.0")
PORT = int(os.environ.get("FLASK_PORT", 5000))

# CORS
CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")

# Database
DATABASE_PATH = os.environ.get("DATABASE_PATH", os.path.join(BASE_DIR, "database", "leadrecover.db"))

# ML Models
MODELS_DIR = os.path.join(BASE_DIR, "ml", "models")
CONVERSION_MODEL_PATH = os.path.join(MODELS_DIR, "conversion_model.pkl")
DROPOFF_MODEL_PATH = os.path.join(MODELS_DIR, "dropoff_model.pkl")
METRICS_PATH = os.path.join(MODELS_DIR, "metrics.json")

# Dataset
DEFAULT_DATASET_PATH = os.path.join(BASE_DIR, "data", "leads.csv")

# Temperature thresholds
TEMPERATURE_RULES = {
    "hot_intent": float(os.environ.get("TEMP_HOT_INTENT", 62.0)),
    "hot_conversion": float(os.environ.get("TEMP_HOT_CONVERSION", 0.55)),
    "hot_recency": int(os.environ.get("TEMP_HOT_RECENCY", 7)),
    "warm_intent": float(os.environ.get("TEMP_WARM_INTENT", 38.0)),
    "warm_conversion": float(os.environ.get("TEMP_WARM_CONVERSION", 0.32)),
    "warm_recency": int(os.environ.get("TEMP_WARM_RECENCY", 21)),
}

# SHAP settings
SHAP_MAX_SAMPLES = int(os.environ.get("SHAP_MAX_SAMPLES", 100))
SHAP_FALLBACK_ENABLED = os.environ.get("SHAP_FALLBACK", "1") == "1"

# Recommendation engine thresholds
RECOMMENDATION_THRESHOLDS = {
    "high_intent": float(os.environ.get("REC_HIGH_INTENT", 65.0)),
    "moderate_intent": float(os.environ.get("REC_MODERATE_INTENT", 35.0)),
    "high_engagement": float(os.environ.get("REC_HIGH_ENGAGEMENT", 60.0)),
    "moderate_engagement": float(os.environ.get("REC_MODERATE_ENGAGEMENT", 30.0)),
    "high_risk": float(os.environ.get("REC_HIGH_RISK", 65.0)),
    "slow_response_hours": int(os.environ.get("REC_SLOW_RESPONSE", 48)),
    "recent_active_days": int(os.environ.get("REC_RECENT_DAYS", 7)),
}

# Logging
LOG_LEVEL = os.environ.get("LOG_LEVEL", "INFO")

# Seed
SEED_DEMO_COUNT = int(os.environ.get("SEED_DEMO_COUNT", 100))
