"""
Flask Blueprint: Action recommendations.

Routes:
    GET  /api/recommendation/<lead_id>         - Get latest recommendation
    POST /api/recommendation/<lead_id>/execute  - Mark recommendation as executed
"""
import logging

from flask import Blueprint, request, jsonify

import database as db
from models import save_recommendation_for_lead
from ml.predict import predict_single, ModelNotTrained
from ml.recommendation import get_recommendation

logger = logging.getLogger(__name__)

actions_bp = Blueprint("actions", __name__)


def _ok(data=None, message="ok"):
    return jsonify({"success": True, "data": data, "message": message})


def _err(message, status=400):
    return jsonify({"success": False, "data": None, "message": message}), status


@actions_bp.route("/api/recommendation/<lead_id>", methods=["GET"])
def get_recommendation_for_lead(lead_id):
    lead = db.get_lead(lead_id)
    if not lead:
        return _err(f"Lead {lead_id} not found", 404)

    existing = db.get_latest_recommendation(lead_id)
    if existing:
        return _ok(existing)

    try:
        prediction = predict_single(lead)
    except ModelNotTrained as e:
        return _err(str(e), 503)

    rec = get_recommendation(lead, prediction)
    save_recommendation_for_lead(lead_id, rec)

    saved = db.get_latest_recommendation(lead_id)
    return _ok(saved, "Recommendation generated")


@actions_bp.route("/api/recommendation/<lead_id>/execute", methods=["POST"])
def execute_recommendation(lead_id):
    lead = db.get_lead(lead_id)
    if not lead:
        return _err(f"Lead {lead_id} not found", 404)

    rec = db.get_latest_recommendation(lead_id)
    if not rec:
        return _err("No pending recommendation for this lead", 404)

    if rec["status"] == "executed":
        return _err("Recommendation already executed", 409)

    db.update_recommendation_status(rec["id"], "executed")

    db.insert_activity({
        "lead_id": lead_id,
        "activity_type": "action_executed",
        "description": f"Executed recommendation: {rec['recommended_action']}",
        "metadata": __import__("json").dumps({
            "recommendation_id": rec["id"],
            "action": rec["recommended_action"],
            "priority": rec["priority"],
        }),
    })

    updated = db.get_latest_recommendation(lead_id)
    return _ok(updated, "Recommendation marked as executed")
