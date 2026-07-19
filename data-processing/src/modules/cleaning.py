"""
cleaning.py
-----------
Handles data cleaning:
  - Duplicate removal
  - Missing value handling
  - IQR-based outlier detection per numeric column
  - Drop rows missing required fields

Returns cleaned DataFrame + cleaning metrics.
"""

import pandas as pd
import numpy as np
from typing import Tuple, Dict, List, Any


def remove_duplicates(df: pd.DataFrame) -> Tuple[pd.DataFrame, int]:
    """
    Remove exact duplicate rows.
    Returns: (deduplicated_df, num_removed)
    """
    initial = len(df)
    df = df.drop_duplicates()
    return df, initial - len(df)


def drop_required_nulls(df: pd.DataFrame) -> Tuple[pd.DataFrame, int, List[Dict]]:
    """
    Drop rows where critical fields are null.
    Required: date, amount, region, product_category.
    customer_id is filled with 'UNKNOWN' if missing rather than dropped.
    """
    initial = len(df)
    issues: List[Dict[str, Any]] = []

    required_drop = ["date", "amount", "region", "product_category"]
    for col in required_drop:
        if col in df.columns:
            null_mask = df[col].isna()
            null_count = null_mask.sum()
            if null_count > 0:
                issues.append({
                    "type": "missing_required_field",
                    "severity": "WARNING",
                    "column": col,
                    "message": f"{null_count} rows dropped due to null '{col}'.",
                })

    df = df.dropna(subset=[c for c in required_drop if c in df.columns])

    # Fill non-critical nulls
    if "customer_id" in df.columns:
        df["customer_id"] = df["customer_id"].fillna("UNKNOWN")

    return df, initial - len(df), issues


def detect_and_flag_outliers(
    df: pd.DataFrame,
    cols: List[str] = None,
    iqr_multiplier: float = 3.0,
) -> Tuple[pd.DataFrame, Dict[str, int]]:
    """
    Flag IQR outliers per numeric column.
    Uses a conservative multiplier (3.0) to avoid over-flagging legitimate
    business data (e.g., a single high-value enterprise order is not an error).

    Adds a boolean column `{col}_outlier` for each flagged column.
    Does NOT drop outliers — returns counts so callers can decide.
    """
    if cols is None:
        cols = ["amount", "quantity", "profit", "discount", "shipping_cost"]

    outlier_counts: Dict[str, int] = {}

    for col in cols:
        if col not in df.columns or df[col].isna().all():
            continue
        if not pd.api.types.is_numeric_dtype(df[col]):
            continue

        q1 = df[col].quantile(0.25)
        q3 = df[col].quantile(0.75)
        iqr = q3 - q1

        lower = q1 - iqr_multiplier * iqr
        upper = q3 + iqr_multiplier * iqr

        outlier_mask = (df[col] < lower) | (df[col] > upper)
        outlier_counts[col] = int(outlier_mask.sum())

        flag_col = f"{col}_outlier"
        df[flag_col] = outlier_mask

    return df, outlier_counts


def clean(
    df: pd.DataFrame,
) -> Tuple[pd.DataFrame, Dict[str, Any], List[Dict]]:
    """
    Main cleaning entry point.

    Returns:
        cleaned_df    — deduplicated, null-handled, outlier-flagged DataFrame
        metrics       — { duplicates_removed, null_rows_dropped, outlier_counts }
        issues        — list of ValidationIssue dicts
    """
    issues: List[Dict[str, Any]] = []
    initial_rows = len(df)

    # Step 1 — Remove duplicates
    df, dups_removed = remove_duplicates(df)

    # Step 2 — Drop rows with required nulls, fill non-critical
    df, null_rows_dropped, null_issues = drop_required_nulls(df)
    issues.extend(null_issues)

    # Step 3 — Detect outliers (flag only, do not remove)
    df, outlier_counts = detect_and_flag_outliers(df)

    total_outliers = sum(outlier_counts.values())
    if total_outliers > 0:
        issues.append({
            "type": "outliers_detected",
            "severity": "INFO",
            "column": None,
            "message": (
                f"{total_outliers} outlier values detected across columns "
                f"({', '.join(f'{k}: {v}' for k, v in outlier_counts.items())}). "
                "Rows retained but flagged."
            ),
        })

    metrics = {
        "initial_rows": initial_rows,
        "cleaned_rows": len(df),
        "dropped_rows": initial_rows - len(df),
        "duplicates_removed": dups_removed,
        "null_rows_dropped": null_rows_dropped,
        "outlier_counts": outlier_counts,
        "total_outliers": total_outliers,
    }

    return df, metrics, issues
