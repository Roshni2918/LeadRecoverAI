"""
Lightweight model helpers wrapping raw sqlite3 for LEADRECOVER AI.

This module provides thin convenience functions over the database layer
for use in routes and services.  No ORM is used — all queries go through
sqlite3 via database.py.
"""
import json

import database as db


def save_lead_from_row(row_dict):
    """Accept a CSV-row dict and persist it to the leads table."""
    return db.insert_lead(row_dict)


def save_prediction_for_lead(lead_id, prediction_dict):
    """Store a prediction and log a corresponding activity."""
    pred_id = db.insert_prediction({
        "lead_id": lead_id,
        **prediction_dict,
    })
    db.insert_activity({
        "lead_id": lead_id,
        "activity_type": "prediction",
        "description": (
            f"Prediction run: intent={prediction_dict.get('intent_score', 0):.1f}, "
            f"conversion={prediction_dict.get('conversion_probability', 0):.1f}%, "
            f"temperature={prediction_dict.get('temperature', 'COLD')}"
        ),
        "metadata": json.dumps(prediction_dict),
    })
    return pred_id


def save_recommendation_for_lead(lead_id, rec_dict):
    """Store a recommendation and log a corresponding activity."""
    rec_id = db.insert_recommendation({
        "lead_id": lead_id,
        **rec_dict,
    })
    db.insert_activity({
        "lead_id": lead_id,
        "activity_type": "recommendation",
        "description": f"Recommendation: {rec_dict.get('recommended_action', 'UNKNOWN')} (priority={rec_dict.get('priority', 'LOW')})",
        "metadata": json.dumps(rec_dict),
    })
    return rec_id
