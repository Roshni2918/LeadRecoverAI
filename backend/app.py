"""
LEADRECOVER AI — Flask application entry point.

Usage:
    python app.py
"""
import logging
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config
import database as db

logging.basicConfig(
    level=getattr(logging, config.LOG_LEVEL, logging.INFO),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("leadrecover")

from flask import Flask, jsonify
from flask_cors import CORS

app = Flask(__name__)
app.config["SECRET_KEY"] = config.SECRET_KEY

CORS(app, origins=config.CORS_ORIGINS, supports_credentials=True)

from routes.leads import leads_bp
from routes.predictions import predictions_bp
from routes.analytics import analytics_bp
from routes.actions import actions_bp

app.register_blueprint(leads_bp)
app.register_blueprint(predictions_bp)
app.register_blueprint(analytics_bp)
app.register_blueprint(actions_bp)


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"success": True, "data": {"status": "healthy"}, "message": "ok"})


@app.errorhandler(400)
def bad_request(e):
    return jsonify({"success": False, "data": None, "message": "Bad request"}), 400


@app.errorhandler(404)
def not_found(e):
    return jsonify({"success": False, "data": None, "message": "Not found"}), 404


@app.errorhandler(500)
def server_error(e):
    logger.exception("Internal server error")
    return jsonify({"success": False, "data": None, "message": "Internal server error"}), 500


def _seed_if_empty():
    """Auto-seed demo data when the database is empty."""
    try:
        if db.lead_count() == 0:
            logger.info("Database is empty — running seed data...")
            from seed_data import seed_all
            seed_all()
            logger.info("Seed complete.")
    except Exception as e:
        logger.warning("Auto-seed skipped: %s", e)


if __name__ == "__main__":
    db.init_db()
    _seed_if_empty()
    logger.info("Starting LEADRECOVER AI on %s:%s", config.HOST, config.PORT)
    app.run(host=config.HOST, port=config.PORT, debug=config.DEBUG)
