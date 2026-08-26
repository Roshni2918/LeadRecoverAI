"""
Synthetic dataset generator for LEADRECOVER AI.

Generates realistic lead records where a latent "intent" factor drives
behavioral features, and conversion / drop-off outcomes are sampled from
probability functions of those behaviors. This avoids meaningless random
labels and gives ML models real signal to learn.

Usage:
    python generate_dataset.py [--n 5000] [--seed 42] [--out leads.csv]
"""
import argparse
import os

import numpy as np
import pandas as pd

SEED_DEFAULT = 42

LEAD_SOURCES = ["website", "demo_request", "contact_form", "campaign", "referral", "partner"]
INDUSTRIES = ["saas", "ecommerce", "fintech", "healthcare", "education", "manufacturing"]
COMPANY_SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"]
SOURCE_QUALITY = {  # relative latent-intent boost per source
    "referral": 0.55,
    "demo_request": 0.45,
    "partner": 0.30,
    "website": 0.15,
    "campaign": -0.10,
    "contact_form": 0.05,
}


def _sigmoid(x):
    return 1.0 / (1.0 + np.exp(-x))


def _clip(v, lo, hi):
    return np.clip(np.round(v), lo, hi)


def generate(n_leads=5000, seed=SEED_DEFAULT):
    rng = np.random.default_rng(seed)

    source = rng.choice(LEAD_SOURCES, size=n_leads)
    industry = rng.choice(INDUSTRIES, size=n_leads)
    company_size = rng.choice(COMPANY_SIZES, size=n_leads, p=[0.30, 0.30, 0.22, 0.12, 0.06])

    source_boost = np.array([SOURCE_QUALITY[s] for s in source])
    size_boost = np.array([{"1-10": -0.20, "11-50": 0.0, "51-200": 0.15,
                            "201-1000": 0.25, "1000+": 0.30}[c] for c in company_size])

    # Latent purchase intent drives every behavioral feature.
    intent = rng.normal(0, 1, n_leads) + source_boost + size_boost

    days_since_created = _clip(rng.gamma(shape=2.4, scale=9.0, size=n_leads) + 2, 1, 180).astype(int)

    website_visits = _clip(rng.poisson(_sigmoid(intent * 1.1) * 14) + 1, 1, 80).astype(int)
    product_page_visits = _clip(website_visits * (_sigmoid(intent * 1.3) * 0.8 + 0.05)
                                + rng.normal(0, 1.2, n_leads), 0, 60).astype(int)
    pricing_page_visits = _clip(website_visits * (_sigmoid(intent * 1.6) * 0.55)
                                + rng.normal(0, 0.9, n_leads), 0, 40).astype(int)

    demo_requested = (rng.random(n_leads) < _sigmoid(0.4 + intent * 1.25)).astype(int)
    p_demo_done = np.where(demo_requested == 1, _sigmoid(0.6 + intent * 1.1), 0.02)
    demo_completed = (rng.random(n_leads) < p_demo_done).astype(int)

    email_open_rate = np.clip(_sigmoid(intent * 0.9) * 0.75 + rng.normal(0.08, 0.07, n_leads), 0.0, 1.0)
    email_click_rate = np.clip(email_open_rate * (_sigmoid(intent * 1.1) * 0.7)
                               + rng.normal(0, 0.04, n_leads), 0.0, 1.0)

    # Inactivity grows as intent falls; recent leads are naturally more active.
    base_inactivity = rng.exponential(scale=9.0, size=n_leads) * (1.25 - _sigmoid(intent))
    last_activity_days = _clip(base_inactivity + (days_since_created > 30) * rng.integers(2, 12, n_leads),
                               0, 120).astype(int)

    followup_count = _clip(rng.poisson(1.5 + (1 - _sigmoid(intent)) * 2.5), 0, 12).astype(int)
    support_queries = _clip(rng.poisson(0.35 + (0.5 - _sigmoid(intent)) * 0.6), 0, 8).astype(int)
    previous_interactions = _clip(rng.poisson(2 + _sigmoid(intent) * 6), 0, 30).astype(int)
    campaign_response = (rng.random(n_leads) < _sigmoid(-0.4 + intent * 1.0) * 0.55).astype(int)

    sales_response_time = _clip(rng.lognormal(mean=1.6, sigma=0.9, size=n_leads), 0.5, 120).astype(int)
    days_since_demo = np.where(demo_completed == 1,
                               _clip(last_activity_days * 0.7 + rng.integers(0, 4, n_leads), 0, 150),
                               -1).astype(int)

    quotation_viewed = ((rng.random(n_leads) < _sigmoid(0.2 + intent * 1.35) * 0.62)).astype(int)
    features_used = _clip(_sigmoid(intent * 1.2) * 7 * (previous_interactions / 8.0)
                          + rng.normal(0, 0.8, n_leads), 0, 12).astype(int)

    # Engagement score: weighted blend of behaviors (what a CDP would compute).
    engagement_score = (
        18 * np.tanh(website_visits / 15.0)
        + 16 * np.tanh(product_page_visits / 12.0)
        + 16 * np.tanh(pricing_page_visits / 8.0)
        + 12 * demo_completed
        + 10 * email_click_rate
        + 8 * email_open_rate
        + 10 * np.tanh(features_used / 6.0)
        + 10 * np.exp(-last_activity_days / 14.0)
    )
    engagement_score = np.clip(np.round(engagement_score), 0, 100).astype(int)

    df = pd.DataFrame({
        "lead_id": [f"L{100000 + i}" for i in range(n_leads)],
        "lead_source": source,
        "industry": industry,
        "company_size": company_size,
        "days_since_created": days_since_created,
        "website_visits": website_visits,
        "product_page_visits": product_page_visits,
        "pricing_page_visits": pricing_page_visits,
        "demo_requested": demo_requested,
        "demo_completed": demo_completed,
        "email_open_rate": np.round(email_open_rate, 3),
        "email_click_rate": np.round(email_click_rate, 3),
        "followup_count": followup_count,
        "last_activity_days": last_activity_days,
        "support_queries": support_queries,
        "engagement_score": engagement_score,
        "previous_interactions": previous_interactions,
        "campaign_response": campaign_response,
        "sales_response_time": sales_response_time,
        "days_since_demo": days_since_demo,
        "quotation_viewed": quotation_viewed,
        "features_used": features_used,
    })

    # ---- Outcome model: conversion & drop-off driven by behavior ----
    conv_logit = (
        0.85 * np.tanh(engagement_score / 30.0)
        + 1.15 * demo_completed
        + 0.65 * quotation_viewed
        + 0.50 * np.tanh(pricing_page_visits / 6.0)
        + 0.45 * np.tanh(product_page_visits / 10.0)
        + 0.40 * campaign_response
        + 0.35 * np.tanh(email_click_rate * 4)
        + 0.30 * np.tanh(features_used / 5.0)
        - 0.90 * np.clip(last_activity_days - 3, 0, None) / 10.0
        - 0.35 * np.clip(followup_count - 3, 0, None)
        - 0.30 * np.log1p(sales_response_time) / 3.0
        - 0.25 * np.clip(support_queries - 1, 0, None)
        - 0.55
    )
    conv_prob = _sigmoid(conv_logit + rng.normal(0, 0.35, n_leads))
    conversion_status = (rng.random(n_leads) < conv_prob).astype(int)

    drop_logit = (
        -1.30 * np.tanh(engagement_score / 28.0)
        - 0.95 * demo_completed
        - 0.55 * quotation_viewed
        + 1.05 * np.clip(last_activity_days - 2, 0, None) / 8.0
        + 0.70 * np.clip(followup_count - 3, 0, None)
        + 0.55 * np.log1p(sales_response_time) / 3.0
        + 0.45 * np.clip(support_queries - 1, 0, None)
        + 0.30 * (days_since_created / 90.0)
        + 0.10
    )
    drop_prob = _sigmoid(drop_logit + rng.normal(0, 0.35, n_leads))
    dropoff_status = (rng.random(n_leads) < drop_prob).astype(int)
    # Converted leads are not dropped.
    dropoff_status = np.where(conversion_status == 1, 0, dropoff_status)

    df["conversion_probability_true"] = np.round(conv_prob, 4)
    df["dropoff_probability_true"] = np.round(drop_prob, 4)
    df["dropoff_status"] = dropoff_status
    df["conversion_status"] = conversion_status
    return df


def main():
    parser = argparse.ArgumentParser(description="Generate synthetic lead dataset")
    parser.add_argument("--n", type=int, default=5000)
    parser.add_argument("--seed", type=int, default=SEED_DEFAULT)
    parser.add_argument("--out", type=str, default=None)
    args = parser.parse_args()

    out_path = args.out or os.path.join(os.path.dirname(os.path.abspath(__file__)), "leads.csv")
    df = generate(args.n, args.seed)
    df.to_csv(out_path, index=False)
    print(f"Generated {len(df)} leads -> {out_path}")
    print(df["conversion_status"].value_counts().to_string())
    print(df["dropoff_status"].value_counts().to_string())


if __name__ == "__main__":
    main()
