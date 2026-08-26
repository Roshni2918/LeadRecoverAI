"""
Flask Blueprint: Analytics and activity feeds.

Routes:
    GET /api/analytics/overview        - Dashboard overview metrics
    GET /api/analytics/risk-distribution - Temperature/risk breakdown
    GET /api/analytics/recovery        - Recovery probability stats
    GET /api/activities/<lead_id>      - Activity log for a lead
"""
import json
import logging

from flask import Blueprint, request, jsonify

import database as db

logger = logging.getLogger(__name__)

analytics_bp = Blueprint("analytics", __name__)


def _ok(data=None, message="ok"):
    return jsonify({"success": True, "data": data, "message": message})


def _err(message, status=400):
    return jsonify({"success": False, "data": None, "message": message}), status


@analytics_bp.route("/api/analytics/overview", methods=["GET"])
def overview():
    total_leads = db.lead_count()
    total_predictions = db.prediction_count()
    avg = db.avg_metrics() or {}

    temps = db.count_leads_by_temperature()
    sources = db.count_leads_by_source()
    industries = db.count_leads_by_industry()

    hot_count = temps.get("HOT", 0)
    warm_count = temps.get("WARM", 0)
    cold_count = temps.get("COLD", 0)

    return _ok({
        "total_leads": total_leads,
        "total_predictions": total_predictions,
        "hot_leads": hot_count,
        "warm_leads": warm_count,
        "cold_leads": cold_count,
        "avg_intent_score": round(avg.get("avg_intent") or 0, 1),
        "avg_conversion_probability": round(avg.get("avg_conversion") or 0, 1),
        "avg_dropoff_risk": round(avg.get("avg_dropoff") or 0, 1),
        "avg_recovery_probability": round(avg.get("avg_recovery") or 0, 1),
        "temperature_distribution": temps,
        "source_distribution": sources,
        "industry_distribution": industries,
    })


@analytics_bp.route("/api/analytics/risk-distribution", methods=["GET"])
def risk_distribution():
    temps = db.count_leads_by_temperature()
    avg = db.avg_metrics() or {}

    high_risk = 0
    medium_risk = 0
    low_risk = 0

    with db.get_connection() as conn:
        rows = conn.execute("""
            SELECT p.dropoff_risk FROM predictions p
            INNER JOIN (
                SELECT lead_id, MAX(created_at) as max_created
                FROM predictions GROUP BY lead_id
            ) latest ON p.lead_id = latest.lead_id AND p.created_at = latest.max_created
        """).fetchall()
        for row in rows:
            risk = row["dropoff_risk"]
            if risk >= 65:
                high_risk += 1
            elif risk >= 35:
                medium_risk += 1
            else:
                low_risk += 1

    return _ok({
        "temperature_distribution": temps,
        "risk_levels": {
            "high": high_risk,
            "medium": medium_risk,
            "low": low_risk,
        },
        "avg_dropoff_risk": round(avg.get("avg_dropoff") or 0, 1),
    })


@analytics_bp.route("/api/analytics/recovery", methods=["GET"])
def recovery():
    avg = db.avg_metrics() or {}
    recs = db.recommendation_counts()

    recovery_buckets = {"high": 0, "medium": 0, "low": 0}
    with db.get_connection() as conn:
        rows = conn.execute("""
            SELECT p.recovery_probability FROM predictions p
            INNER JOIN (
                SELECT lead_id, MAX(created_at) as max_created
                FROM predictions GROUP BY lead_id
            ) latest ON p.lead_id = latest.lead_id AND p.created_at = latest.max_created
        """).fetchall()
        for row in rows:
            rp = row["recovery_probability"]
            if rp >= 60:
                recovery_buckets["high"] += 1
            elif rp >= 30:
                recovery_buckets["medium"] += 1
            else:
                recovery_buckets["low"] += 1

    return _ok({
        "avg_recovery_probability": round(avg.get("avg_recovery") or 0, 1),
        "recovery_buckets": recovery_buckets,
        "recommendation_distribution": recs,
    })


@analytics_bp.route("/api/activities/<lead_id>", methods=["GET"])
def activities(lead_id):
    lead = db.get_lead(lead_id)
    if not lead:
        return _err(f"Lead {lead_id} not found", 404)

    limit = request.args.get("limit", 50, type=int)
    acts = db.get_activities(lead_id, limit=limit)
    return _ok({"activities": acts, "lead_id": lead_id})


@analytics_bp.route("/api/analytics/temperature-distribution", methods=["GET"])
def temperature_distribution():
    temps = db.count_leads_by_temperature()
    return _ok({
        "temperature_distribution": temps,
        "total": sum(temps.values()),
    })


@analytics_bp.route("/api/analytics/model-performance", methods=["GET"])
def model_performance():
    import os
    metrics_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                                "ml", "models", "metrics.json")
    try:
        with open(metrics_path, "r") as f:
            metrics = json.load(f)
        return _ok(metrics)
    except FileNotFoundError:
        return _err("Model metrics not found", 404)


@analytics_bp.route("/api/analytics/recovery-candidates", methods=["GET"])
def recovery_candidates():
    with db.get_connection() as conn:
        rows = conn.execute("""
            SELECT l.lead_id, l.industry, l.lead_source,
                   p.intent_score, p.conversion_probability,
                   p.dropoff_risk, p.recovery_probability, p.temperature
            FROM leads l
            INNER JOIN predictions p ON l.lead_id = p.lead_id
                AND p.created_at = (
                    SELECT MAX(created_at) FROM predictions WHERE lead_id = l.lead_id
                )
            WHERE p.recovery_probability >= 20
            ORDER BY p.recovery_probability DESC
            LIMIT 50
        """).fetchall()
    return _ok([dict(r) for r in rows])
