"""
profiling.py
------------
Generates comprehensive column-level and dataset-level statistics.

Quality score (0–100) is computed from three dimensions:
  - Completeness: % non-null values (weighted 50%)
  - Uniqueness: absence of duplicates in key columns (weighted 30%)
  - Validity: successful type conversions (weighted 20%)
"""

import pandas as pd
import numpy as np
from typing import Dict, Any, List


# ──────────────────────────────────────────────
# Column-level profiling
# ──────────────────────────────────────────────

def _profile_numeric_column(series: pd.Series, col_name: str) -> Dict[str, Any]:
    """Compute statistics for a numeric column."""
    clean = series.dropna()
    if len(clean) == 0:
        return {"dtype": "numeric", "nullCount": int(series.isna().sum()),
                "uniqueCount": 0, "minVal": None, "maxVal": None}

    q1 = float(clean.quantile(0.25))
    q3 = float(clean.quantile(0.75))
    iqr = q3 - q1

    # Outlier count using 3×IQR (consistent with cleaning.py)
    outlier_mask = (clean < q1 - 3 * iqr) | (clean > q3 + 3 * iqr)

    return {
        "dtype": "numeric",
        "nullCount": int(series.isna().sum()),
        "nullPct": round(series.isna().mean() * 100, 2),
        "uniqueCount": int(clean.nunique()),
        "uniquePct": round(clean.nunique() / len(series) * 100, 2),
        "minVal": round(float(clean.min()), 4),
        "maxVal": round(float(clean.max()), 4),
        "meanVal": round(float(clean.mean()), 4),
        "medianVal": round(float(clean.median()), 4),
        "stdDev": round(float(clean.std()), 4),
        "q1": round(q1, 4),
        "q3": round(q3, 4),
        "iqr": round(iqr, 4),
        "outlierCount": int(outlier_mask.sum()),
        "sampleValues": [round(v, 4) for v in clean.head(5).tolist()],
    }


def _profile_categorical_column(series: pd.Series) -> Dict[str, Any]:
    """Compute statistics for a categorical/string column."""
    clean = series.dropna().astype(str)
    total = len(series)
    vc = clean.value_counts()

    top_values = [
        {"value": str(v), "count": int(c), "pct": round(c / total * 100, 2)}
        for v, c in vc.head(10).items()
    ]

    return {
        "dtype": "categorical",
        "nullCount": int(series.isna().sum()),
        "nullPct": round(series.isna().mean() * 100, 2),
        "uniqueCount": int(clean.nunique()),
        "uniquePct": round(clean.nunique() / total * 100, 2) if total else 0,
        "topValues": top_values,
        "sampleValues": clean.head(5).tolist(),
    }


def _profile_datetime_column(series: pd.Series) -> Dict[str, Any]:
    """Compute statistics for a datetime column."""
    clean = series.dropna()
    return {
        "dtype": "datetime",
        "nullCount": int(series.isna().sum()),
        "nullPct": round(series.isna().mean() * 100, 2),
        "uniqueCount": int(clean.nunique()),
        "minVal": str(clean.min()) if len(clean) else None,
        "maxVal": str(clean.max()) if len(clean) else None,
        "dateRange": (
            f"{clean.min().date()} to {clean.max().date()}" if len(clean) else None
        ),
        "sampleValues": [str(v) for v in clean.head(5).tolist()],
    }


def profile_columns(df: pd.DataFrame) -> Dict[str, Dict]:
    """Profile every column in the DataFrame."""
    column_profiles: Dict[str, Dict] = {}

    # Remove outlier flag columns from profiling
    cols_to_profile = [c for c in df.columns if not c.endswith("_outlier")]

    for col in cols_to_profile:
        series = df[col]
        if pd.api.types.is_datetime64_any_dtype(series):
            column_profiles[col] = _profile_datetime_column(series)
        elif pd.api.types.is_numeric_dtype(series):
            column_profiles[col] = _profile_numeric_column(series, col)
        else:
            column_profiles[col] = _profile_categorical_column(series)

    return column_profiles


# ──────────────────────────────────────────────
# Quality score
# ──────────────────────────────────────────────

def compute_quality_score(
    df: pd.DataFrame,
    original_row_count: int,
    duplicates_removed: int,
    column_profiles: Dict[str, Dict],
) -> float:
    """
    Compute a quality score from 0–100.

    Weights:
      - Completeness  50 pts — average non-null % across all columns
      - Uniqueness    30 pts — inverse duplicate rate on full dataset
      - Validity      20 pts — proportion of rows surviving cleaning
    """
    # Completeness
    null_pcts = [p.get("nullPct", 0) for p in column_profiles.values()]
    completeness = 100 - (sum(null_pcts) / len(null_pcts)) if null_pcts else 100

    # Uniqueness (dedup rate)
    if original_row_count > 0:
        uniqueness = (1 - duplicates_removed / original_row_count) * 100
    else:
        uniqueness = 100

    # Validity (cleaned rows vs original)
    if original_row_count > 0:
        validity = (len(df) / original_row_count) * 100
    else:
        validity = 100

    score = (
        0.50 * completeness
        + 0.30 * uniqueness
        + 0.20 * validity
    )
    return round(min(max(score, 0), 100), 2)


# ──────────────────────────────────────────────
# Dataset-level summary
# ──────────────────────────────────────────────

def dataset_summary(df: pd.DataFrame) -> Dict[str, Any]:
    """High-level dataset stats."""
    cols_to_profile = [c for c in df.columns if not c.endswith("_outlier")]
    return {
        "totalRows": len(df),
        "totalColumns": len(cols_to_profile),
        "memoryUsageMb": round(df.memory_usage(deep=True).sum() / 1024 / 1024, 3),
        "columnNames": cols_to_profile,
        "numericColumns": [
            c for c in cols_to_profile
            if pd.api.types.is_numeric_dtype(df[c])
        ],
        "categoricalColumns": [
            c for c in cols_to_profile
            if not pd.api.types.is_numeric_dtype(df[c])
            and not pd.api.types.is_datetime64_any_dtype(df[c])
        ],
        "datetimeColumns": [
            c for c in cols_to_profile
            if pd.api.types.is_datetime64_any_dtype(df[c])
        ],
    }


def profile(
    df: pd.DataFrame,
    original_row_count: int,
    duplicates_removed: int,
    outliers_total: int,
) -> Dict[str, Any]:
    """
    Main entry point.
    Returns the full profile dict to be stored in DataProfile.profileData.
    """
    column_profiles = profile_columns(df)
    quality = compute_quality_score(
        df, original_row_count, duplicates_removed, column_profiles
    )
    summary = dataset_summary(df)

    # Aggregate null / duplicate counts for DataProfile model fields
    total_missing = sum(p.get("nullCount", 0) for p in column_profiles.values())

    return {
        "qualityScore": quality,
        "summary": summary,
        "columns": column_profiles,
        "missingValuesCount": int(total_missing),
        "duplicatesCount": int(duplicates_removed),
        "outliersCount": int(outliers_total),
    }
