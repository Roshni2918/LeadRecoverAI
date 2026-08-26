"""
Prediction service for LEADRECOVER AI.

Loads the trained conversion / drop-off model artifacts once and exposes
predict_single() used by the Flask API.
"""
import json
import os
import threading

import joblib
import numpy as np
import pandas as pd

from ml.features import (classify_temperature, compute_lead_intent_score,
                         lead_dict_to_frame)

MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")

_lock = threading.Lock()
_artifacts = None


class ModelNotTrained(Exception):
    pass


def _load():
    global _artifacts
    if _artifacts is not None:
        return _artifacts
    with _lock:
        if _artifacts is not None:
            return _artifacts
        conv_path = os.path.join(MODELS_DIR, "conversion_model.pkl")
        drop_path = os.path.join(MODELS_DIR, "dropoff_model.pkl")
        metrics_path = os.path.join(MODELS_DIR, "metrics.json")
        if not (os.path.exists(conv_path) and os.path.exists(drop_path)):
            raise ModelNotTrained(
                "ML models not found. Run: python -m ml.train")
        _artifacts = {
            "conversion": joblib.load(conv_path),
            "dropoff": joblib.load(drop_path),
            "metrics": json.load(open(metrics_path)) if os.path.exists(metrics_path) else {},
        }
    return _artifacts


def predict_frame(feature_frame: pd.DataFrame):
    """Score a one-row feature frame; returns dict of scores 0-100."""
    art = _load()
    conv_p = float(art["conversion"].predict_proba(feature_frame)[0, 1])
    drop_p = float(art["dropoff"].predict_proba(feature_frame)[0, 1])

    intent_score = float(compute_lead_intent_score(feature_frame).iloc[0])
    last_activity_days = int(feature_frame["last_activity_days"].iloc[0])

    recovery = compute_recovery_probability(intent_score, conv_p, drop_p,
                                            last_activity_days)
    temperature = classify_temperature(intent_score, conv_p, last_activity_days)

    return {
        "intent_score": round(intent_score, 1),
        "conversion_probability": round(conv_p * 100, 1),
        "dropoff_risk": round(drop_p * 100, 1),
        "recovery_probability": round(recovery, 1),
        "temperature": temperature,
    }


def predict_single(lead: dict):
    return predict_frame(lead_dict_to_frame(lead))


def compute_recovery_probability(intent_score, conversion_probability_pct,
                                 dropoff_risk_pct, last_activity_days):
    """
    RECOVERY PROBABILITY (0-100), derived from ML outputs + business rules:

      base       : conversion probability (a lead that will buy anyway recovers)
      + intent   : high behavioral intent is recoverable signal
      - inactivity penalty : decays with days inactive
      + urgency bonus    : high risk + high intent => act now, still winnable
    """
    conv = np.clip(conversion_probability_pct, 0, 100)
    drop = np.clip(dropoff_risk_pct, 0, 100)
    intent = np.clip(intent_score, 0, 100)

    base = 0.60 * conv + 0.25 * intent + 0.15 * (100 - drop)
    inactivity_penalty = 100 * (1 - np.exp(-max(last_activity_days, 0) / 30.0)) * 0.45
    urgency_bonus = np.where((drop >= 65) & (intent >= 55), 8.0, 0.0)
    dead_zone = np.where((intent < 20) & (conv < 10), -15.0, 0.0)

    recovery = np.clip(base - inactivity_penalty + urgency_bonus + dead_zone, 0, 99.5)
    return float(np.round(recovery, 1))


def get_metrics():
    return _load()["metrics"]


def reload_models():
    global _artifacts
    with _lock:
        _artifacts = None
    _load()
