"""
SHAP-based model explainability for LEADRECOVER AI.

For a given lead feature frame, computes SHAP values via the appropriate
explainer and returns the top positive and negative feature contributions.
Falls back to feature-importance ranking when SHAP is unavailable.
"""
import logging
import os

import numpy as np
import pandas as pd

from ml.features import CATEGORICAL_FEATURES, FEATURE_COLUMNS

logger = logging.getLogger(__name__)

SHAP_MAX_SAMPLES = int(os.environ.get("SHAP_MAX_SAMPLES", 100))


def _get_explainer(model, X_background):
    """Create a SHAP explainer suited to the model type."""
    import shap
    try:
        from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
        if isinstance(model, (RandomForestClassifier, GradientBoostingClassifier)):
            return shap.TreeExplainer(model), "tree"
    except Exception:
        pass
    try:
        from sklearn.linear_model import LogisticRegression
        if isinstance(model, LogisticRegression):
            bg = X_background[:SHAP_MAX_SAMPLES]
            if isinstance(bg, pd.DataFrame):
                bg = bg.values
            return shap.LinearExplainer(
                model, shap.maskers.Independent(bg)
            ), "linear"
    except Exception:
        pass
    return None, None


def _compute_linear_shap_analytic(model, X, feature_names):
    """Compute SHAP values analytically for LogisticRegression.

    For a linear model with standardized features, SHAP_j = coef_j * (x_j - E[x_j]).
    This is exact and avoids background-data sensitivity.
    """
    coefs = model.coef_[0]
    intercept = model.intercept_[0]
    expected = getattr(model, "_shap_expected_", None)
    X_arr = X.values if isinstance(X, pd.DataFrame) else X
    if expected is None:
        sv = coefs * X_arr
    else:
        sv = coefs * (X_arr - expected)
    return sv[0]


def _get_feature_names_from_preprocessor(preprocessor):
    """Extract feature names from a fitted ColumnTransformer."""
    names = []
    try:
        for name, trans, cols in preprocessor.transformers_:
            if name == "cat":
                try:
                    ohe_names = trans.get_feature_names_out(cols)
                    names.extend(ohe_names.tolist())
                except Exception:
                    names.extend([f"cat_{c}" for c in cols])
            elif name == "remainder" and trans == "drop":
                continue
            else:
                names.extend(list(cols) if isinstance(cols, (list, pd.Index)) else [cols])
    except Exception:
        pass
    return names


def explain_lead(conversion_model, feature_frame, top_n=5):
    """
    Compute SHAP explanation for a single lead.

    Returns dict with top_positive_factors, top_negative_factors, and summary.
    """
    preprocessor = conversion_model.named_steps["preprocess"]
    raw_model = conversion_model.named_steps["model"]

    X_transformed = preprocessor.transform(feature_frame)
    feature_names = _get_feature_names_from_preprocessor(preprocessor)

    if X_transformed.shape[1] != len(feature_names):
        feature_names = [f"feature_{i}" for i in range(X_transformed.shape[1])]

    try:
        explainer, explainer_type = _get_explainer(raw_model, X_transformed)

        if explainer is None:
            raise ValueError("No compatible SHAP explainer found")

        if explainer_type == "linear":
            sv = _compute_linear_shap_analytic(raw_model, X_transformed, feature_names)
        else:
            shap_values = explainer.shap_values(X_transformed)
            if isinstance(shap_values, list):
                sv = shap_values[1] if len(shap_values) > 1 else shap_values[0]
            else:
                sv = shap_values
            sv = np.atleast_2d(sv)
            if sv.ndim > 1:
                sv = sv[0]

        if np.all(sv == 0):
            raise ValueError("SHAP values are all zero")

        return _build_explanation(sv, feature_names, top_n)
    except Exception as e:
        logger.warning("SHAP explanation failed: %s. Falling back to feature importance.", e)
        return _fallback_explanation(raw_model, feature_names, top_n)


def _build_explanation(shap_values, feature_names, top_n):
    """Build structured explanation from SHAP values."""
    contributions = list(zip(feature_names, shap_values))
    contributions.sort(key=lambda x: abs(x[1]), reverse=True)

    positive = [(name, round(float(val), 4)) for name, val in contributions if val > 0][:top_n]
    negative = [(name, round(float(val), 4)) for name, val in contributions if val < 0][:top_n]

    top_pos_names = [n for n, _ in positive[:3]]
    top_neg_names = [n for n, _ in negative[:3]]

    parts = []
    if positive:
        parts.append(f"Strongest positive signals: {', '.join(top_pos_names)}")
    if negative:
        parts.append(f"Strongest negative signals: {', '.join(top_neg_names)}")
    summary = "; ".join(parts) if parts else "No significant feature contributions detected."

    return {
        "top_positive_factors": [{"feature": n, "contribution": v} for n, v in positive],
        "top_negative_factors": [{"feature": n, "contribution": v} for n, v in negative],
        "summary": summary,
    }


def _fallback_explanation(model, feature_names, top_n):
    """Fallback: use built-in feature importance when SHAP is unavailable."""
    try:
        importances = model.feature_importances_
    except AttributeError:
        try:
            coefs = np.abs(model.coef_[0])
            importances = coefs / (coefs.sum() + 1e-10)
        except AttributeError:
            return {
                "top_positive_factors": [],
                "top_negative_factors": [],
                "summary": "Model does not expose feature importances.",
            }

    if len(feature_names) != len(importances):
        feature_names = [f"feature_{i}" for i in range(len(importances))]

    pairs = sorted(zip(feature_names, importances), key=lambda x: x[1], reverse=True)
    top = pairs[:top_n]

    positive = [{"feature": n, "contribution": round(float(v), 4)} for n, v in top]
    top_names = [item["feature"] for item in positive[:3]]
    summary = f"Top predictive features (importance-based): {', '.join(top_names)}"

    return {
        "top_positive_factors": positive,
        "top_negative_factors": [],
        "summary": summary,
    }
