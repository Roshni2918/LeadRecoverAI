"""
Next Best Action recommendation engine for LEADRECOVER AI.

Rule-based engine that takes lead data + ML prediction results and returns
a recommended action with priority and rationale.
"""
import os
import logging

logger = logging.getLogger(__name__)

THRESHOLDS = {
    "high_intent": float(os.environ.get("REC_HIGH_INTENT", 65.0)),
    "moderate_intent": float(os.environ.get("REC_MODERATE_INTENT", 35.0)),
    "high_engagement": float(os.environ.get("REC_HIGH_ENGAGEMENT", 60.0)),
    "moderate_engagement": float(os.environ.get("REC_MODERATE_ENGAGEMENT", 30.0)),
    "high_risk": float(os.environ.get("REC_HIGH_RISK", 65.0)),
    "recent_active_days": int(os.environ.get("REC_RECENT_DAYS", 7)),
}


def get_recommendation(lead_data, prediction):
    """
    Generate a next-best-action recommendation.

    Args:
        lead_data: dict with lead fields (demo_requested, demo_completed,
                   engagement_score, last_activity_days, sales_response_time, etc.)
        prediction: dict with intent_score, conversion_probability, dropoff_risk,
                    recovery_probability, temperature, reason

    Returns:
        dict with recommended_action, priority, reason, expected_recovery_probability
    """
    intent_score = prediction.get("intent_score", 0)
    conversion_prob = prediction.get("conversion_probability", 0)
    dropoff_risk = prediction.get("dropoff_risk", 0)
    recovery_prob = prediction.get("recovery_probability", 0)
    temperature = prediction.get("temperature", "COLD")

    demo_requested = lead_data.get("demo_requested", 0)
    demo_completed = lead_data.get("demo_completed", 0)
    engagement_score = lead_data.get("engagement_score", 0)
    last_activity_days = lead_data.get("last_activity_days", 0)
    sales_response_time = lead_data.get("sales_response_time", 24)
    pricing_page_visits = lead_data.get("pricing_page_visits", 0)
    quotation_viewed = lead_data.get("quotation_viewed", 0)
    email_click_rate = lead_data.get("email_click_rate", 0)
    followup_count = lead_data.get("followup_count", 0)

    rules = [
        _rule_sales_escalation(dropoff_risk, intent_score, last_activity_days, sales_response_time),
        _rule_personalized_follow_up(intent_score, last_activity_days, temperature),
        _rule_demo_reminder(demo_requested, demo_completed, intent_score),
        _rule_offer_demo(demo_requested, demo_completed, intent_score),
        _rule_send_pricing(pricing_page_visits, quotation_viewed, last_activity_days, intent_score),
        _rule_send_case_study(engagement_score, last_activity_days, intent_score),
        _rule_product_recommendation(engagement_score, email_click_rate, intent_score),
        _rule_wait_and_monitor(temperature, last_activity_days, dropoff_risk),
        _rule_low_priority_nurture(intent_score, engagement_score, temperature),
    ]

    valid = [r for r in rules if r is not None]
    if not valid:
        return _default_recommendation(recovery_prob)

    valid.sort(key=lambda r: _priority_order(r["priority"]))
    best = valid[0]
    best["expected_recovery_probability"] = round(recovery_prob, 1)
    return best


def _rule_sales_escalation(dropoff_risk, intent_score, last_activity_days, sales_response_time):
    if dropoff_risk >= THRESHOLDS["high_risk"] and intent_score >= THRESHOLDS["moderate_intent"]:
        if last_activity_days > THRESHOLDS["recent_active_days"] or sales_response_time > 48:
            return {
                "recommended_action": "SALES_ESCALATION",
                "priority": "HIGH",
                "reason": (
                    f"High drop-off risk ({dropoff_risk:.0f}%) with moderate-to-high intent "
                    f"({intent_score:.0f}). Lead has been inactive for {last_activity_days} days "
                    f"with {sales_response_time}h response time. Immediate sales outreach required."
                ),
            }
    return None


def _rule_personalized_follow_up(intent_score, last_activity_days, temperature):
    if intent_score >= THRESHOLDS["high_intent"] and temperature == "COLD" and last_activity_days > THRESHOLDS["recent_active_days"]:
        return {
            "recommended_action": "PERSONALIZED_FOLLOW_UP",
            "priority": "HIGH",
            "reason": (
                f"High intent score ({intent_score:.0f}) but lead has gone cold "
                f"({last_activity_days} days inactive). Personalized re-engagement "
                f"with tailored content is critical to prevent permanent loss."
            ),
        }
    return None


def _rule_demo_reminder(demo_requested, demo_completed, intent_score):
    if demo_requested == 1 and demo_completed == 0 and intent_score >= THRESHOLDS["moderate_intent"]:
        return {
            "recommended_action": "DEMO_REMINDER",
            "priority": "HIGH",
            "reason": (
                f"Lead requested a demo but hasn't completed it. Intent score is "
                f"{intent_score:.0f}. Send a reminder with scheduling options to "
                f"convert interest into engagement."
            ),
        }
    return None


def _rule_offer_demo(demo_requested, demo_completed, intent_score):
    if demo_requested == 0 and demo_completed == 0 and intent_score >= THRESHOLDS["moderate_intent"]:
        return {
            "recommended_action": "OFFER_DEMO",
            "priority": "MEDIUM",
            "reason": (
                f"No demo activity yet but intent is moderate ({intent_score:.0f}). "
                f"A well-timed demo offer can move this lead further down the funnel."
            ),
        }
    return None


def _rule_send_pricing(pricing_page_visits, quotation_viewed, last_activity_days, intent_score):
    if (pricing_page_visits >= 2 or quotation_viewed == 1) and last_activity_days > THRESHOLDS["recent_active_days"]:
        return {
            "recommended_action": "SEND_PRICING_INFORMATION",
            "priority": "MEDIUM",
            "reason": (
                f"Lead has shown pricing interest ({pricing_page_visits} pricing visits, "
                f"quotation {'viewed' if quotation_viewed else 'not viewed'}) but has been "
                f"inactive for {last_activity_days} days. Send updated pricing details."
            ),
        }
    return None


def _rule_send_case_study(engagement_score, last_activity_days, intent_score):
    if (THRESHOLDS["moderate_engagement"] <= engagement_score < THRESHOLDS["high_engagement"]
            and last_activity_days > THRESHOLDS["recent_active_days"]
            and intent_score < THRESHOLDS["high_intent"]):
        return {
            "recommended_action": "SEND_CASE_STUDY",
            "priority": "MEDIUM",
            "reason": (
                f"Moderate engagement ({engagement_score}) with declining activity "
                f"({last_activity_days} days). A relevant case study can rebuild "
                f"interest and demonstrate value."
            ),
        }
    return None


def _rule_product_recommendation(engagement_score, email_click_rate, intent_score):
    if engagement_score < THRESHOLDS["moderate_engagement"] and email_click_rate < 0.1:
        return {
            "recommended_action": "PRODUCT_RECOMMENDATION",
            "priority": "LOW",
            "reason": (
                f"Low engagement ({engagement_score}) and minimal email interaction "
                f"({email_click_rate:.2f}). Targeted product recommendations may "
                f"reignite interest."
            ),
        }
    return None


def _rule_wait_and_monitor(temperature, last_activity_days, dropoff_risk):
    if temperature == "HOT" and last_activity_days <= THRESHOLDS["recent_active_days"] and dropoff_risk < THRESHOLDS["high_risk"]:
        return {
            "recommended_action": "WAIT_AND_MONITOR",
            "priority": "LOW",
            "reason": (
                f"Lead is HOT with recent activity ({last_activity_days} days) and "
                f"low drop-off risk ({dropoff_risk:.0f}%). No immediate action needed; "
                f"continue monitoring for changes."
            ),
        }
    return None


def _rule_low_priority_nurture(intent_score, engagement_score, temperature):
    if intent_score < THRESHOLDS["moderate_intent"] and engagement_score < THRESHOLDS["moderate_engagement"]:
        return {
            "recommended_action": "LOW_PRIORITY_NURTURE",
            "priority": "LOW",
            "reason": (
                f"Low intent ({intent_score:.0f}) and low engagement ({engagement_score}). "
                f"Add to automated nurture campaign with periodic touchpoints."
            ),
        }
    return None


def _default_recommendation(recovery_prob):
    return {
        "recommended_action": "LOW_PRIORITY_NURTURE",
        "priority": "LOW",
        "reason": "No specific rule matched. Defaulting to nurture campaign.",
        "expected_recovery_probability": round(recovery_prob, 1),
    }


def _priority_order(p):
    return {"HIGH": 0, "MEDIUM": 1, "LOW": 2}.get(p, 3)
