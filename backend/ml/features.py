"""
Feature engineering for LEADRECOVER AI.

All derived features are computed here so that training and live prediction
always see exactly the same transformation logic.
"""
import numpy as np
import pandas as pd

RAW_NUMERIC_FEATURES = [
    "days_since_created", "website_visits", "product_page_visits",
    "pricing_page_visits", "demo_requested", "demo_completed",
    "email_open_rate", "email_click_rate", "followup_count",
    "last_activity_days", "support_queries", "engagement_score",
    "previous_interactions", "campaign_response", "sales_response_time",
    "days_since_demo", "quotation_viewed", "features_used",
]

CATEGORICAL_FEATURES = ["lead_source", "industry", "company_size"]

DERIVED_FEATURES = [
    "engagement_velocity", "recency_score", "intent_signal",
    "inactivity_score", "followup_response_ratio", "demo_interest_score",
    "pricing_interest_score", "sales_engagement_score",
]

FEATURE_COLUMNS = RAW_NUMERIC_FEATURES + DERIVED_FEATURES + CATEGORICAL_FEATURES


def _safe_div(a, b):
    return a / b.replace(0, np.nan) if isinstance(b, pd.Series) else a / max(b, 1e-6)


def compute_derived_features(df: pd.DataFrame) -> pd.DataFrame:
    """Add derived behavioral features to a leads DataFrame (in place columns)."""
    df = df.copy()

    # How fast the lead accumulates interactions relative to its age.
    df["engagement_velocity"] = (
        df["previous_interactions"] / df["days_since_created"].clip(lower=1)
    ).clip(0, 5).round(4)

    # Recency: exponential decay over 14-day half-life-ish window, 0-100.
    df["recency_score"] = (100 * np.exp(-df["last_activity_days"] / 14.0)).round(2)

    # Raw intent signal from high-signal behaviors (pre-normalization).
    df["intent_signal"] = (
        3.0 * np.tanh(df["pricing_page_visits"] / 6.0)
        + 3.0 * df["demo_completed"]
        + 1.0 * df["demo_requested"]
        + 2.5 * df["quotation_viewed"]
        + 2.0 * np.tanh(df["product_page_visits"] / 10.0)
        + 1.5 * np.tanh(df["features_used"] / 5.0)
        + 1.5 * df["campaign_response"]
        + 2.0 * np.tanh(df["email_click_rate"] * 4)
    ).round(4)

    # Inactivity: how "cold" the lead has gone, 0 (fresh) to 100 (dead).
    df["inactivity_score"] = (100 * (df["last_activity_days"] / 45.0)).clip(0, 100).round(2)

    # Does the lead respond when sales follows up?
    df["followup_response_ratio"] = (
        (df["campaign_response"] + df["email_click_rate"])
        / (df["followup_count"] + 1.0)
    ).clip(0, 1).round(4)

    # Demo funnel strength incl. freshness of a completed demo.
    demo_freshness = np.where(
        df["days_since_demo"] >= 0,
        np.exp(-df["days_since_demo"] / 21.0),
        0.0,
    )
    df["demo_interest_score"] = (
        60 * df["demo_completed"] + 20 * df["demo_requested"] + 20 * demo_freshness
    ).round(2)

    # Pricing/quotation interest.
    df["pricing_interest_score"] = (
        70 * np.tanh(df["pricing_page_visits"] / 5.0) + 30 * df["quotation_viewed"]
    ).round(2)

    # Sales-side traction: interactions minus slow-response penalty.
    df["sales_engagement_score"] = (
        100 * np.tanh(df["previous_interactions"] / 8.0)
        - 40 * np.log1p(df["sales_response_time"]) / np.log(121)
    ).clip(0, 100).round(2)

    return df


def compute_lead_intent_score(df: pd.DataFrame) -> pd.Series:
    """
    Normalized LEAD INTENT SCORE in 0-100.

    Blend of behavioral intent signals, independent of ML predictions so it can
    be shown even before a model runs.
    """
    raw = (
        22 * np.tanh(df["website_visits"] / 15.0)
        + 16 * np.tanh(df["product_page_visits"] / 10.0)
        + 18 * np.tanh(df["pricing_page_visits"] / 6.0)
        + 14 * df["demo_completed"]
        + 6 * df["demo_requested"]
        + 10 * np.tanh(df["email_click_rate"] * 4)
        + 8 * df["quotation_viewed"]
        + 12 * np.exp(-df["last_activity_days"] / 14.0)
        + 6 * np.tanh(df["features_used"] / 5.0)
    )
    return (raw / 112.0 * 100).clip(0, 100).round(1)


# Configurable temperature thresholds (override via config.TEMPERATURE_RULES).
def classify_temperature(intent_score, conversion_probability, last_activity_days,
                         rules=None):
    r = rules or {
        "hot_intent": 62.0,
        "hot_conversion": 0.55,
        "hot_recency": 7,
        "warm_intent": 38.0,
        "warm_conversion": 0.32,
        "warm_recency": 21,
    }
    if (intent_score >= r["hot_intent"]
            and conversion_probability >= r["hot_conversion"]
            and last_activity_days <= r["hot_recency"]):
        return "HOT"
    if (intent_score >= r["warm_intent"]
            or conversion_probability >= r["warm_conversion"]
            or last_activity_days <= r["warm_recency"]):
        return "WARM"
    return "COLD"


def prepare_feature_frame(df: pd.DataFrame) -> pd.DataFrame:
    """Full feature frame (derived + raw + categorical) used by the models."""
    out = compute_derived_features(df)
    return out[FEATURE_COLUMNS]


def lead_dict_to_frame(lead: dict) -> pd.DataFrame:
    """Normalize an API lead dict into a one-row feature frame."""
    defaults = {
        "lead_source": "website", "industry": "saas", "company_size": "11-50",
        "days_since_created": 1, "website_visits": 0, "product_page_visits": 0,
        "pricing_page_visits": 0, "demo_requested": 0, "demo_completed": 0,
        "email_open_rate": 0.0, "email_click_rate": 0.0, "followup_count": 0,
        "last_activity_days": 0, "support_queries": 0, "engagement_score": 0,
        "previous_interactions": 0, "campaign_response": 0,
        "sales_response_time": 24, "days_since_demo": -1,
        "quotation_viewed": 0, "features_used": 0,
    }
    row = {k: lead.get(k, v) for k, v in defaults.items()}
    row = {k: _coerce(k, v) for k, v in row.items()}
    df = pd.DataFrame([row])
    return prepare_feature_frame(df)


_INT_FIELDS = set(RAW_NUMERIC_FEATURES) - {"email_open_rate", "email_click_rate"}
_FLOAT_FIELDS = {"email_open_rate", "email_click_rate"}


def _coerce(key, value):
    try:
        if key in _INT_FIELDS:
            return int(float(value))
        if key in _FLOAT_FIELDS:
            return float(value)
    except (TypeError, ValueError):
        pass
    return value
