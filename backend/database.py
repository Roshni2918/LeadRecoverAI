"""
SQLite database layer for LEADRECOVER AI.

Provides connection management, schema auto-initialization and CRUD helpers
for all four tables: leads, predictions, recommendations, activities.
"""
import os
import sqlite3
import logging
from contextlib import contextmanager

import config

logger = logging.getLogger(__name__)

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS leads (
    lead_id TEXT PRIMARY KEY,
    lead_source TEXT NOT NULL DEFAULT 'website',
    industry TEXT NOT NULL DEFAULT 'saas',
    company_size TEXT NOT NULL DEFAULT '11-50',
    days_since_created INTEGER NOT NULL DEFAULT 1,
    website_visits INTEGER NOT NULL DEFAULT 0,
    product_page_visits INTEGER NOT NULL DEFAULT 0,
    pricing_page_visits INTEGER NOT NULL DEFAULT 0,
    demo_requested INTEGER NOT NULL DEFAULT 0,
    demo_completed INTEGER NOT NULL DEFAULT 0,
    email_open_rate REAL NOT NULL DEFAULT 0.0,
    email_click_rate REAL NOT NULL DEFAULT 0.0,
    followup_count INTEGER NOT NULL DEFAULT 0,
    last_activity_days INTEGER NOT NULL DEFAULT 0,
    support_queries INTEGER NOT NULL DEFAULT 0,
    engagement_score INTEGER NOT NULL DEFAULT 0,
    previous_interactions INTEGER NOT NULL DEFAULT 0,
    campaign_response INTEGER NOT NULL DEFAULT 0,
    sales_response_time INTEGER NOT NULL DEFAULT 24,
    days_since_demo INTEGER NOT NULL DEFAULT -1,
    quotation_viewed INTEGER NOT NULL DEFAULT 0,
    features_used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id TEXT NOT NULL,
    intent_score REAL NOT NULL DEFAULT 0.0,
    conversion_probability REAL NOT NULL DEFAULT 0.0,
    dropoff_risk REAL NOT NULL DEFAULT 0.0,
    recovery_probability REAL NOT NULL DEFAULT 0.0,
    temperature TEXT NOT NULL DEFAULT 'COLD',
    reason TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (lead_id) REFERENCES leads(lead_id)
);

CREATE TABLE IF NOT EXISTS recommendations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id TEXT NOT NULL,
    recommended_action TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'LOW',
    reason TEXT DEFAULT '',
    expected_recovery_probability REAL NOT NULL DEFAULT 0.0,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    executed_at TEXT DEFAULT NULL,
    FOREIGN KEY (lead_id) REFERENCES leads(lead_id)
);

CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id TEXT NOT NULL,
    activity_type TEXT NOT NULL,
    description TEXT DEFAULT '',
    metadata TEXT DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (lead_id) REFERENCES leads(lead_id)
);

CREATE INDEX IF NOT EXISTS idx_predictions_lead_id ON predictions(lead_id);
CREATE INDEX IF NOT EXISTS idx_predictions_created_at ON predictions(created_at);
CREATE INDEX IF NOT EXISTS idx_recommendations_lead_id ON recommendations(lead_id);
CREATE INDEX IF NOT EXISTS idx_activities_lead_id ON activities(lead_id);
CREATE INDEX IF NOT EXISTS idx_activities_created_at ON activities(created_at);
"""

_initialized = False


def _ensure_dir():
    db_dir = os.path.dirname(config.DATABASE_PATH)
    if db_dir and not os.path.exists(db_dir):
        os.makedirs(db_dir, exist_ok=True)


def init_db():
    """Initialize database schema. Safe to call multiple times."""
    global _initialized
    if _initialized:
        return
    _ensure_dir()
    with get_connection() as conn:
        conn.executescript(SCHEMA_SQL)
        conn.commit()
    _initialized = True
    logger.info("Database initialized at %s", config.DATABASE_PATH)


@contextmanager
def get_connection():
    """Context manager yielding a sqlite3 connection with row factory."""
    conn = sqlite3.connect(config.DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    try:
        yield conn
    finally:
        conn.close()


def row_to_dict(row):
    """Convert a sqlite3.Row to a plain dict."""
    if row is None:
        return None
    return dict(row)


def rows_to_dicts(rows):
    """Convert a list of sqlite3.Row to list of dicts."""
    return [dict(r) for r in rows]


# ---------------------------------------------------------------------------
# Lead CRUD
# ---------------------------------------------------------------------------

def insert_lead(lead):
    """Insert a single lead dict. Returns lead_id."""
    cols = [
        "lead_id", "lead_source", "industry", "company_size",
        "days_since_created", "website_visits", "product_page_visits",
        "pricing_page_visits", "demo_requested", "demo_completed",
        "email_open_rate", "email_click_rate", "followup_count",
        "last_activity_days", "support_queries", "engagement_score",
        "previous_interactions", "campaign_response", "sales_response_time",
        "days_since_demo", "quotation_viewed", "features_used",
    ]
    placeholders = ", ".join(["?"] * len(cols))
    col_names = ", ".join(cols)
    sql = f"INSERT OR REPLACE INTO leads ({col_names}) VALUES ({placeholders})"
    values = tuple(lead.get(c, 0) for c in cols)
    with get_connection() as conn:
        conn.execute(sql, values)
        conn.commit()
    return lead["lead_id"]


def get_lead(lead_id):
    with get_connection() as conn:
        row = conn.execute("""
            SELECT l.*,
                   p.intent_score as pred_intent_score,
                   p.conversion_probability as pred_conversion_probability,
                   p.dropoff_risk as pred_dropoff_risk,
                   p.recovery_probability as pred_recovery_probability,
                   p.temperature as pred_temperature,
                   p.reason as pred_reason
            FROM leads l
            LEFT JOIN predictions p ON l.lead_id = p.lead_id
                AND p.created_at = (
                    SELECT MAX(created_at) FROM predictions WHERE lead_id = l.lead_id
                )
            WHERE l.lead_id = ?
        """, (lead_id,)).fetchone()
        if not row:
            return None
        d = dict(row)
        if d.get("pred_intent_score") is not None:
            d["intent_score"] = round(d["pred_intent_score"], 1)
            d["conversion_probability"] = round(d["pred_conversion_probability"], 1)
            d["dropoff_risk"] = round(d["pred_dropoff_risk"], 1)
            d["recovery_probability"] = round(d["pred_recovery_probability"], 1)
            d["temperature"] = d["pred_temperature"]
            d["reason"] = d["pred_reason"]
        risk = d.get("dropoff_risk", 0)
        if risk is not None:
            if risk >= 65:
                d["risk_level"] = "high"
            elif risk >= 35:
                d["risk_level"] = "medium"
            else:
                d["risk_level"] = "low"
        return d


def list_leads(search=None, source=None, industry=None, temperature=None,
               page=1, per_page=20):
    """List leads with optional filters, search, pagination and latest prediction."""
    conditions = []
    params = []

    if search:
        conditions.append("(l.lead_id LIKE ? OR l.industry LIKE ? OR l.lead_source LIKE ?)")
        s = f"%{search}%"
        params.extend([s, s, s])
    if source:
        conditions.append("l.lead_source = ?")
        params.append(source)
    if industry:
        conditions.append("l.industry = ?")
        params.append(industry)
    if temperature:
        conditions.append("p.temperature = ?")
        params.append(temperature.upper())

    where = " WHERE " + " AND ".join(conditions) if conditions else ""

    if temperature:
        count_sql = f"""
            SELECT COUNT(*) FROM leads l
            LEFT JOIN predictions p ON l.lead_id = p.lead_id
                AND p.created_at = (
                    SELECT MAX(created_at) FROM predictions WHERE lead_id = l.lead_id
                )
            {where}
        """
    else:
        count_sql = f"SELECT COUNT(*) FROM leads l{where}"

    offset = (page - 1) * per_page

    data_sql = f"""
        SELECT l.*,
               p.intent_score as pred_intent_score,
               p.conversion_probability as pred_conversion_probability,
               p.dropoff_risk as pred_dropoff_risk,
               p.recovery_probability as pred_recovery_probability,
               p.temperature as pred_temperature,
               p.reason as pred_reason
        FROM leads l
        LEFT JOIN predictions p ON l.lead_id = p.lead_id
            AND p.created_at = (
                SELECT MAX(created_at) FROM predictions WHERE lead_id = l.lead_id
            )
        {where}
        ORDER BY l.created_at DESC
        LIMIT ? OFFSET ?
    """

    with get_connection() as conn:
        total = conn.execute(count_sql, params).fetchone()[0]
        rows = conn.execute(data_sql, params + [per_page, offset]).fetchall()

    leads_out = []
    for r in rows:
        d = dict(r)
        # Flatten prediction data into the lead dict for frontend convenience
        if d.get("pred_intent_score") is not None:
            d["intent_score"] = round(d["pred_intent_score"], 1)
            d["conversion_probability"] = round(d["pred_conversion_probability"], 1)
            d["dropoff_risk"] = round(d["pred_dropoff_risk"], 1)
            d["recovery_probability"] = round(d["pred_recovery_probability"], 1)
            d["temperature"] = d["pred_temperature"]
            d["reason"] = d["pred_reason"]
        # Risk level label for frontend
        risk = d.get("dropoff_risk", 0)
        if risk is not None:
            if risk >= 65:
                d["risk_level"] = "high"
            elif risk >= 35:
                d["risk_level"] = "medium"
            else:
                d["risk_level"] = "low"
        leads_out.append(d)

    return {
        "leads": leads_out,
        "total": total,
        "page": page,
        "per_page": per_page,
        "total_pages": max(1, -(-total // per_page)),
    }


def update_lead(lead_id, updates):
    """Update specific fields of a lead."""
    allowed = {
        "lead_source", "industry", "company_size", "days_since_created",
        "website_visits", "product_page_visits", "pricing_page_visits",
        "demo_requested", "demo_completed", "email_open_rate", "email_click_rate",
        "followup_count", "last_activity_days", "support_queries",
        "engagement_score", "previous_interactions", "campaign_response",
        "sales_response_time", "days_since_demo", "quotation_viewed",
        "features_used",
    }
    fields = {k: v for k, v in updates.items() if k in allowed}
    if not fields:
        return False
    fields["updated_at"] = "datetime('now')"
    set_clause = ", ".join(f"{k} = ?" for k in fields)
    values = list(fields.values()) + [lead_id]
    with get_connection() as conn:
        cursor = conn.execute(f"UPDATE leads SET {set_clause} WHERE lead_id = ?", values)
        conn.commit()
        return cursor.rowcount > 0


def delete_lead(lead_id):
    with get_connection() as conn:
        conn.execute("DELETE FROM recommendations WHERE lead_id = ?", (lead_id,))
        conn.execute("DELETE FROM predictions WHERE lead_id = ?", (lead_id,))
        conn.execute("DELETE FROM activities WHERE lead_id = ?", (lead_id,))
        cursor = conn.execute("DELETE FROM leads WHERE lead_id = ?", (lead_id,))
        conn.commit()
        return cursor.rowcount > 0


# ---------------------------------------------------------------------------
# Predictions
# ---------------------------------------------------------------------------

def insert_prediction(pred):
    sql = """INSERT INTO predictions
             (lead_id, intent_score, conversion_probability, dropoff_risk,
              recovery_probability, temperature, reason)
             VALUES (?, ?, ?, ?, ?, ?, ?)"""
    with get_connection() as conn:
        cur = conn.execute(sql, (
            pred["lead_id"], pred.get("intent_score", 0),
            pred.get("conversion_probability", 0), pred.get("dropoff_risk", 0),
            pred.get("recovery_probability", 0), pred.get("temperature", "COLD"),
            pred.get("reason", ""),
        ))
        conn.commit()
        return cur.lastrowid


def get_latest_prediction(lead_id):
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM predictions WHERE lead_id = ? ORDER BY created_at DESC LIMIT 1",
            (lead_id,),
        ).fetchone()
        return row_to_dict(row)


def get_all_predictions(lead_id=None):
    with get_connection() as conn:
        if lead_id:
            rows = conn.execute(
                "SELECT * FROM predictions WHERE lead_id = ? ORDER BY created_at DESC",
                (lead_id,),
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM predictions ORDER BY created_at DESC").fetchall()
        return rows_to_dicts(rows)


# ---------------------------------------------------------------------------
# Recommendations
# ---------------------------------------------------------------------------

def insert_recommendation(rec):
    sql = """INSERT INTO recommendations
             (lead_id, recommended_action, priority, reason,
              expected_recovery_probability, status)
             VALUES (?, ?, ?, ?, ?, ?)"""
    with get_connection() as conn:
        cur = conn.execute(sql, (
            rec["lead_id"], rec["recommended_action"], rec["priority"],
            rec.get("reason", ""), rec.get("expected_recovery_probability", 0),
            rec.get("status", "pending"),
        ))
        conn.commit()
        return cur.lastrowid


def get_latest_recommendation(lead_id):
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM recommendations WHERE lead_id = ? ORDER BY created_at DESC LIMIT 1",
            (lead_id,),
        ).fetchone()
        return row_to_dict(row)


def update_recommendation_status(rec_id, status):
    with get_connection() as conn:
        if status == "executed":
            conn.execute(
                "UPDATE recommendations SET status = ?, executed_at = datetime('now') WHERE id = ?",
                (status, rec_id),
            )
        else:
            conn.execute(
                "UPDATE recommendations SET status = ? WHERE id = ?",
                (status, rec_id),
            )
        conn.commit()


# ---------------------------------------------------------------------------
# Activities
# ---------------------------------------------------------------------------

def insert_activity(activity):
    sql = """INSERT INTO activities (lead_id, activity_type, description, metadata)
             VALUES (?, ?, ?, ?)"""
    with get_connection() as conn:
        cur = conn.execute(sql, (
            activity["lead_id"], activity["activity_type"],
            activity.get("description", ""), activity.get("metadata", "{}"),
        ))
        conn.commit()
        return cur.lastrowid


def get_activities(lead_id, limit=50):
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM activities WHERE lead_id = ? ORDER BY created_at DESC LIMIT ?",
            (lead_id, limit),
        ).fetchall()
        return rows_to_dicts(rows)


# ---------------------------------------------------------------------------
# Analytics helpers
# ---------------------------------------------------------------------------

def count_leads_by_temperature():
    """Requires predictions table to have latest predictions."""
    with get_connection() as conn:
        rows = conn.execute("""
            SELECT p.temperature, COUNT(*) as count
            FROM predictions p
            INNER JOIN (
                SELECT lead_id, MAX(created_at) as max_created
                FROM predictions GROUP BY lead_id
            ) latest ON p.lead_id = latest.lead_id AND p.created_at = latest.max_created
            GROUP BY p.temperature
        """).fetchall()
        return {row["temperature"]: row["count"] for row in rows}


def count_leads_by_source():
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT lead_source, COUNT(*) as count FROM leads GROUP BY lead_source"
        ).fetchall()
        return {row["lead_source"]: row["count"] for row in rows}


def count_leads_by_industry():
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT industry, COUNT(*) as count FROM leads GROUP BY industry"
        ).fetchall()
        return {row["industry"]: row["count"] for row in rows}


def avg_metrics():
    with get_connection() as conn:
        row = conn.execute("""
            SELECT
                AVG(intent_score) as avg_intent,
                AVG(conversion_probability) as avg_conversion,
                AVG(dropoff_risk) as avg_dropoff,
                AVG(recovery_probability) as avg_recovery,
                COUNT(*) as total_predictions
            FROM predictions p
            INNER JOIN (
                SELECT lead_id, MAX(created_at) as max_created
                FROM predictions GROUP BY lead_id
            ) latest ON p.lead_id = latest.lead_id AND p.created_at = latest.max_created
        """).fetchone()
        return row_to_dict(row)


def recommendation_counts():
    with get_connection() as conn:
        rows = conn.execute("""
            SELECT recommended_action, COUNT(*) as count
            FROM recommendations GROUP BY recommended_action
        """).fetchall()
        return {row["recommended_action"]: row["count"] for row in rows}


def lead_count():
    with get_connection() as conn:
        return conn.execute("SELECT COUNT(*) FROM leads").fetchone()[0]


def prediction_count():
    with get_connection() as conn:
        return conn.execute("SELECT COUNT(*) FROM predictions").fetchone()[0]
