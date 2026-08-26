"""
ML training pipeline for LEADRECOVER AI.

Trains Logistic Regression, Random Forest and Gradient Boosting classifiers
for both CONVERSION PROBABILITY and DROP-OFF RISK, compares them on a held-out
test set and persists the winning model plus the preprocessing pipeline.

Usage:
    python train.py [--dataset path/to/leads.csv]
"""
import argparse
import json
import os
import sys

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, f1_score, precision_score,
                             recall_score, roc_auc_score)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ml.features import CATEGORICAL_FEATURES, FEATURE_COLUMNS, RAW_NUMERIC_FEATURES, DERIVED_FEATURES, prepare_feature_frame  # noqa: E402

MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")
DEFAULT_DATASET = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                               "data", "leads.csv")
RANDOM_STATE = 42


def build_preprocessor():
    numeric = RAW_NUMERIC_FEATURES + DERIVED_FEATURES
    return ColumnTransformer([
        ("num", Pipeline([("impute", SimpleImputer(strategy="median")),
                          ("scale", StandardScaler())]), numeric),
        ("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL_FEATURES),
    ])


def candidate_models():
    return {
        "logistic_regression": LogisticRegression(max_iter=2000, class_weight="balanced",
                                                  random_state=RANDOM_STATE),
        "random_forest": RandomForestClassifier(n_estimators=300, max_depth=12,
                                                min_samples_leaf=4, class_weight="balanced",
                                                n_jobs=-1, random_state=RANDOM_STATE),
        "gradient_boosting": GradientBoostingClassifier(n_estimators=250, learning_rate=0.06,
                                                        max_depth=3, random_state=RANDOM_STATE),
    }


def evaluate(model, X_test, y_test):
    proba = model.predict_proba(X_test)[:, 1]
    pred = (proba >= 0.5).astype(int)
    return {
        "accuracy": round(float(accuracy_score(y_test, pred)), 4),
        "precision": round(float(precision_score(y_test, pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_test, pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, proba)), 4),
    }


def train_target(X_train, X_test, y_train, y_test):
    results = {}
    fitted = {}
    for name, model in candidate_models().items():
        pipe = Pipeline([("preprocess", build_preprocessor()), ("model", model)])
        pipe.fit(X_train, y_train)
        results[name] = evaluate(pipe, X_test, y_test)
        fitted[name] = pipe
        print(f"  {name}: {results[name]}")
    best_name = max(results, key=lambda k: results[k]["roc_auc"])
    print(f"  -> selected: {best_name}")
    return best_name, fitted[best_name], results


def load_and_clean(dataset_path):
    df = pd.read_csv(dataset_path)
    df = df.dropna(subset=["conversion_status"])
    # Impute missing numerics with median; missing categoricals with mode.
    for col in df.select_dtypes(include=[np.number]).columns:
        df[col] = df[col].fillna(df[col].median())
    for col in CATEGORICAL_FEATURES:
        if col in df.columns:
            df[col] = df[col].fillna(df[col].mode()[0])
    return df


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dataset", default=DEFAULT_DATASET)
    args = parser.parse_args()

    print(f"Loading dataset: {args.dataset}")
    df = load_and_clean(args.dataset)
    print(f"Clean records: {len(df)}")

    X = prepare_feature_frame(df)
    y_conv = df["conversion_status"].astype(int)
    y_drop = df["dropoff_status"].astype(int)

    os.makedirs(MODELS_DIR, exist_ok=True)
    report = {"targets": {}, "dataset": {
        "rows": len(df),
        "converted": int(y_conv.sum()),
        "dropped_of_unconverted": int(y_drop.sum()),
    }}

    for target, y in (("conversion", y_conv), ("dropoff", y_drop)):
        print(f"\n=== Training target: {target} ===")
        X_tr, X_te, y_tr, y_te = train_test_split(
            X, y, test_size=0.2, stratify=y, random_state=RANDOM_STATE)
        best_name, best_model, all_results = train_target(X_tr, X_te, y_tr, y_te)

        model_file = os.path.join(MODELS_DIR, f"{target}_model.pkl")
        preproc_file = os.path.join(MODELS_DIR, f"{target}_preprocessor.pkl")
        joblib.dump(best_model, model_file)
        joblib.dump(best_model.named_steps["preprocess"], preproc_file)
        report["targets"][target] = {
            "best_model": best_name,
            "metrics": all_results,
            "artifacts": [os.path.basename(model_file), os.path.basename(preproc_file)],
        }

    report_path = os.path.join(MODELS_DIR, "metrics.json")
    with open(report_path, "w") as f:
        json.dump(report, f, indent=2)
    print(f"\nSaved metrics -> {report_path}")


if __name__ == "__main__":
    main()
