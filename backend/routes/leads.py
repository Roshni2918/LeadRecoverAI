"""
Flask Blueprint: Lead CRUD and prediction trigger.

Routes:
    GET    /api/leads              - List leads (filters, search, pagination)
    GET    /api/leads/<lead_id>    - Get single lead
    POST   /api/leads              - Create lead
    PUT    /api/leads/<lead_id>    - Update lead
    DELETE /api/leads/<lead_id>    - Delete lead
    POST   /api/leads/<lead_id>/predict - Run ML prediction for a lead
"""
import json
import logging

from flask import Blueprint, request, jsonify

import database as db
from models import save_prediction_for_lead, save_recommendation_for_lead
from ml.predict import predict_single, ModelNotTrained
from ml.recommendation import get_recommendation

logger = logging.getLogger(__name__)

leads_bp = Blueprint("leads", __name__)


def _ok(data=None, message="ok"):
    return jsonify({"success": True, "data": data, "message": message})


def _err(message, status=400):
    return jsonify({"success": False, "data": None, "message": message}), status


@leads_bp.route("/api/leads", methods=["GET"])
def list_leads():
    search = request.args.get("search")
    source = request.args.get("source")
    industry = request.args.get("industry")
    temperature = request.args.get("temperature")
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)

    result = db.list_leads(
        search=search, source=source, industry=industry,
        temperature=temperature, page=page, per_page=per_page,
    )
    return _ok(result)


@leads_bp.route("/api/leads/<lead_id>", methods=["GET"])
def get_lead(lead_id):
    lead = db.get_lead(lead_id)
    if not lead:
        return _err(f"Lead {lead_id} not found", 404)
    return _ok(lead)


@leads_bp.route("/api/leads", methods=["POST"])
def create_lead():
    data = request.get_json(silent=True)
    if not data:
        return _err("Request body must be valid JSON")
    if not data.get("lead_id"):
        return _err("lead_id is required")

    existing = db.get_lead(data["lead_id"])
    if existing:
        return _err(f"Lead {data['lead_id']} already exists", 409)

    db.insert_lead(data)
    db.insert_activity({
        "lead_id": data["lead_id"],
        "activity_type": "lead_created",
        "description": f"Lead {data['lead_id']} created",
        "metadata": json.dumps({"source": data.get("lead_source", "unknown")}),
    })
    lead = db.get_lead(data["lead_id"])
    return _ok(lead, "Lead created"), 201


@leads_bp.route("/api/leads/<lead_id>", methods=["PUT"])
def update_lead(lead_id):
    existing = db.get_lead(lead_id)
    if not existing:
        return _err(f"Lead {lead_id} not found", 404)

    data = request.get_json(silent=True)
    if not data:
        return _err("Request body must be valid JSON")

    db.update_lead(lead_id, data)
    db.insert_activity({
        "lead_id": lead_id,
        "activity_type": "lead_updated",
        "description": f"Lead {lead_id} updated",
        "metadata": json.dumps(list(data.keys())),
    })
    lead = db.get_lead(lead_id)
    return _ok(lead, "Lead updated")


@leads_bp.route("/api/leads/<lead_id>", methods=["DELETE"])
def delete_lead(lead_id):
    existing = db.get_lead(lead_id)
    if not existing:
        return _err(f"Lead {lead_id} not found", 404)
    db.delete_lead(lead_id)
    return _ok(None, f"Lead {lead_id} deleted")


@leads_bp.route("/api/leads/<lead_id>/predict", methods=["POST"])
def predict_lead(lead_id):
    lead = db.get_lead(lead_id)
    if not lead:
        return _err(f"Lead {lead_id} not found", 404)

    try:
        prediction = predict_single(lead)
    except ModelNotTrained as e:
        return _err(str(e), 503)

    pred_id = save_prediction_for_lead(lead_id, prediction)

    rec = get_recommendation(lead, prediction)
    save_recommendation_for_lead(lead_id, rec)

    return _ok({
        "prediction": prediction,
        "recommendation": rec,
        "prediction_id": pred_id,
    }, "Prediction complete")
