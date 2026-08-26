"""
Flask Blueprint: Predictions and SHAP explanations.

Routes:
    GET  /api/prediction/<lead_id>  - Latest prediction for a lead
    GET  /api/explanation/<lead_id> - SHAP explanation for latest prediction
    POST /api/predict/<lead_id>     - Run a fresh prediction
"""
import logging

from flask import Blueprint, request, jsonify

import database as db
from models import save_prediction_for_lead, save_recommendation_for_lead
from ml.predict import predict_single, ModelNotTrained
from ml.explain import explain_lead
from ml.recommendation import get_recommendation

logger = logging.getLogger(__name__)

predictions_bp = Blueprint("predictions", __name__)


def _ok(data=None, message="ok"):
    return jsonify({"success": True, "data": data, "message": message})


def _err(message, status=400):
    return jsonify({"success": False, "data": None, "message": message}), status


@predictions_bp.route("/api/prediction/<lead_id>", methods=["GET"])
def get_prediction(lead_id):
    lead = db.get_lead(lead_id)
    if not lead:
        return _err(f"Lead {lead_id} not found", 404)

    pred = db.get_latest_prediction(lead_id)
    if not pred:
        return _err("No prediction found for this lead. Run a prediction first.", 404)
    return _ok(pred)


@predictions_bp.route("/api/explanation/<lead_id>", methods=["GET"])
def get_explanation(lead_id):
    lead = db.get_lead(lead_id)
    if not lead:
        return _err(f"Lead {lead_id} not found", 404)

    try:
        from ml.predict import _load
        artifacts = _load()
        conversion_model = artifacts["conversion"]

        from ml.features import lead_dict_to_frame
        feature_frame = lead_dict_to_frame(lead)

        explanation = explain_lead(conversion_model, feature_frame)
        return _ok(explanation)
    except ModelNotTrained as e:
        return _err(str(e), 503)
    except Exception as e:
        logger.exception("Explanation failed for %s", lead_id)
        return _err(f"Explanation failed: {e}", 500)


@predictions_bp.route("/api/predict/<lead_id>", methods=["POST"])
def predict(lead_id):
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
    }, "Fresh prediction complete")
