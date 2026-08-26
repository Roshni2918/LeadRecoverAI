"""
Seed the LEADRECOVER AI database with demo leads, predictions and recommendations.

Reads leads from data/leads.csv, runs ML predictions, generates recommendations,
and inserts activity records.  Produces a diverse mix of HOT / WARM / COLD leads.

Usage:
    python seed_data.py [--count 100]
"""
import argparse
import json
import logging
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy as np
import pandas as pd

import config
import database as db
from ml.predict import predict_single, ModelNotTrained
from ml.recommendation import get_recommendation
from models import save_lead_from_row, save_prediction_for_lead, save_recommendation_for_lead

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("seed_data")


def seed_all(count=None):
    """Main seed entry-point.  Can be called from app.py or CLI."""
    db.init_db()
    target = count or config.SEED_DEMO_COUNT

    csv_path = config.DEFAULT_DATASET_PATH
    if not os.path.exists(csv_path):
        logger.info("Dataset not found at %s — generating...", csv_path)
        from data.generate_dataset import generate
        df = generate(n_leads=max(target * 10, 500))
        os.makedirs(os.path.dirname(csv_path), exist_ok=True)
        df.to_csv(csv_path, index=False)
        logger.info("Generated %d rows -> %s", len(df), csv_path)
    else:
        df = pd.read_csv(csv_path)

    if len(df) == 0:
        logger.error("Dataset is empty — cannot seed")
        return

    _ensure_diversity(df, target)

    existing = db.lead_count()
    if existing >= target:
        logger.info("Database already has %d leads (>= %d). Skipping seed.", existing, target)
        return

    n = min(target, len(df))
    logger.info("Seeding %d leads into database...", n)

    model_available = True
    try:
        predict_single({"lead_source": "website"})
    except ModelNotTrained:
        model_available = False
        logger.warning("ML models not trained — predictions/recommendations will be skipped")

    seeded = 0
    for idx in range(n):
        row = df.iloc[idx]
        lead = row.to_dict()
        # Convert numpy types to native Python types for JSON/SQLite
        for k, v in lead.items():
            if isinstance(v, (np.integer,)):
                lead[k] = int(v)
            elif isinstance(v, (np.floating,)):
                lead[k] = float(v)
            elif isinstance(v, (np.bool_,)):
                lead[k] = bool(v)

        try:
            save_lead_from_row(lead)
        except Exception as e:
            logger.warning("Failed to insert lead %s: %s", lead.get("lead_id"), e)
            continue

        if model_available:
            try:
                prediction = predict_single(lead)
                save_prediction_for_lead(lead["lead_id"], prediction)

                rec = get_recommendation(lead, prediction)
                save_recommendation_for_lead(lead["lead_id"], rec)
            except Exception as e:
                logger.warning("Prediction/recommendation failed for %s: %s", lead["lead_id"], e)

        db.insert_activity({
            "lead_id": lead["lead_id"],
            "activity_type": "lead_imported",
            "description": f"Lead {lead['lead_id']} imported from seed data",
            "metadata": json.dumps({"source": lead.get("lead_source", "unknown")}),
        })

        seeded += 1
        if seeded % 25 == 0:
            logger.info("  Seeded %d / %d", seeded, n)

    logger.info("Seed complete: %d leads with predictions and recommendations.", seeded)


def _ensure_diversity(df, target):
    """Try to pick a balanced sample of HOT-ish and COLD-ish leads."""
    if "conversion_status" not in df.columns:
        return
    high = df[df["conversion_status"] == 1]
    low = df[df["conversion_status"] == 0]
    if len(high) > 0 and len(low) > 0:
        half = target // 2
        chosen_high = high.sample(n=min(half, len(high)), random_state=42)
        chosen_low = low.sample(n=min(target - len(chosen_high), len(low)), random_state=42)
        idx = chosen_high.index.append(chosen_low.index)
        df._seed_index = idx


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed demo data")
    parser.add_argument("--count", type=int, default=100)
    args = parser.parse_args()
    seed_all(args.count)
