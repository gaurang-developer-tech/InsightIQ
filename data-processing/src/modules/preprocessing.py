"""
preprocessing.py
----------------
Handles column detection, normalization and type coercion.

Supports multiple dataset schemas including:
  - Global Superstore (Kaggle)
  - Generic sales CSV
  - Custom uploads

Returns a normalized DataFrame ready for cleaning.
"""

import re
import pandas as pd
import numpy as np
from typing import Tuple, Dict, List, Any


# ──────────────────────────────────────────────
# Canonical column names expected by the schema
# ──────────────────────────────────────────────
CANONICAL_COLUMNS = {
    "date": ["order date", "date", "order_date", "sale date", "transaction date",
             "invoice date", "purchase date"],
    "customer_id": ["customer id", "customer_id", "customerid", "cust id",
                    "cust_id", "client id", "client_id"],
    "product_category": ["category", "product category", "product_category",
                         "main category", "segment", "product group", "product_id", "item_name", "type"],
    "product_name": ["product name", "product_name", "productname", "item name",
                     "item", "product", "description"],
    "sub_category": ["sub-category", "sub category", "subcategory", "sub_category",
                     "sub-cat", "product sub-category"],
    "amount": ["sales", "amount", "revenue", "total", "sale amount", "total sales",
               "total amount", "net sales", "gross sales"],
    "region": ["region", "area", "zone", "territory", "market region"],
    "country": ["country", "country/region", "nation"],
    "city": ["city", "municipality", "town", "customer_city", "customer city"],
    "state": ["state", "province", "state/province", "customer_state", "customer state"],
    "quantity": ["quantity", "qty", "units", "units sold", "quantity ordered"],
    "discount": ["discount", "disc", "discount rate", "discount pct"],
    "profit": ["profit", "net profit", "margin", "profit margin"],
    "shipping_cost": ["shipping cost", "freight", "delivery cost", "ship cost",
                      "shipping", "postage"],
    "order_priority": ["order priority", "priority", "shipping priority"],
}


def _normalize_key(col: str) -> str:
    """Lower-case, strip, collapse whitespace."""
    return re.sub(r"\s+", " ", col.strip().lower())


def detect_column_mapping(df: pd.DataFrame) -> Dict[str, str]:
    """
    Build a mapping from canonical_name → actual_df_column_name.
    Uses fuzzy matching against the CANONICAL_COLUMNS synonym lists.

    Returns only the canonical columns that were found.
    """
    df_cols_normalized = {_normalize_key(c): c for c in df.columns}
    mapping: Dict[str, str] = {}

    for canonical, synonyms in CANONICAL_COLUMNS.items():
        for syn in synonyms:
            if syn in df_cols_normalized:
                mapping[canonical] = df_cols_normalized[syn]
                break  # first match wins

    return mapping


def validate_required_columns(mapping: Dict[str, str]) -> List[Dict[str, str]]:
    """
    Check that the four required columns are present.
    Returns a list of ValidationIssue dicts.
    """
    required = ["date", "amount", "region", "product_category", "customer_id"]
    issues = []
    for req in required:
        if req not in mapping:
            issues.append({
                "type": "missing_column",
                "severity": "WARNING", # Changed from ERROR to WARNING to allow flexible datasets
                "column": req,
                "message": (
                    f"Required column '{req}' not found. "
                    f"A default placeholder will be generated."
                ),
            })
    return issues


def coerce_dates(series: pd.Series) -> pd.Series:
    """Try multiple date formats; return NaT for unparseable values."""
    formats = [
        "%Y-%m-%d", "%d/%m/%Y", "%m/%d/%Y", "%d-%m-%Y", "%m-%d-%Y",
        "%Y/%m/%d", "%d %b %Y", "%b %d, %Y", "%B %d, %Y",
    ]
    for fmt in formats:
        try:
            parsed = pd.to_datetime(series, format=fmt, errors="coerce")
            if parsed.notna().sum() > len(series) * 0.8:
                return parsed
        except Exception:
            pass
    # Last resort — let pandas infer
    return pd.to_datetime(series, errors="coerce", infer_datetime_format=True)


def coerce_numeric(series: pd.Series) -> pd.Series:
    """Strip currency symbols and commas, then convert to float."""
    cleaned = (
        series.astype(str)
        .str.replace(r"[^\d.\-]", "", regex=True)
        .replace("", np.nan)
    )
    return pd.to_numeric(cleaned, errors="coerce")


def normalize_string_col(series: pd.Series) -> pd.Series:
    return series.astype(str).str.strip().str.title().replace("Nan", pd.NA)


def preprocess(df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, str], List[Dict]]:
    """
    Main entry point.

    Returns:
        normalized_df   — renamed, type-coerced DataFrame with canonical column names
        column_map      — { canonical: original } for audit
        issues          — list of ValidationIssue dicts
    """
    issues: List[Dict[str, Any]] = []

    # ── 1. Map columns ──────────────────────────────────────────────────────
    column_map = detect_column_mapping(df)
    missing_issues = validate_required_columns(column_map)
    issues.extend(missing_issues)

    if any(i["severity"] == "ERROR" for i in missing_issues):
        return df, column_map, issues  # Cannot proceed

    # ── 2. Select & rename to canonical names ────────────────────────────────
    reverse_map = {v: k for k, v in column_map.items()}  # original → canonical
    df = df.rename(columns=reverse_map)
    
    # Inject missing required columns with defaults to support generic datasets
    if "date" not in df.columns:
        end = pd.Timestamp.now()
        start = end - pd.Timedelta(days=365)
        random_days = np.random.randint(0, 365, len(df))
        df["date"] = start + pd.to_timedelta(random_days, unit='d')
    if "amount" not in df.columns:
        df["amount"] = 1.0  # Treat each row as 1 unit of value
    if "region" not in df.columns:
        df["region"] = "Global"
    if "product_category" not in df.columns:
        df["product_category"] = "General"
    if "customer_id" not in df.columns:
        df["customer_id"] = "UNKNOWN_CUST"
        
    if "profit" not in df.columns:
        # Assuming a default 15% margin if profit is completely missing
        df["profit"] = df["amount"] * 0.15
    if "discount" not in df.columns:
        df["discount"] = 0.0
    # Keep only the canonical columns that exist
    keep_cols = [c for c in CANONICAL_COLUMNS.keys() if c in df.columns]
    df = df[keep_cols].copy()

    # ── 3. Date coercion ────────────────────────────────────────────────────
    df["date"] = coerce_dates(df["date"])
    nat_count = df["date"].isna().sum()
    if nat_count > 0:
        issues.append({
            "type": "invalid_date",
            "severity": "WARNING",
            "column": "date",
            "message": f"{nat_count} rows have unparseable date values and will be dropped.",
        })

    # ── 4. Numeric coercion ─────────────────────────────────────────────────
    numeric_cols = ["amount", "quantity", "discount", "profit", "shipping_cost"]
    for col in numeric_cols:
        if col in df.columns:
            df[col] = coerce_numeric(df[col])
            null_count = df[col].isna().sum()
            if null_count > 0 and col == "amount":
                issues.append({
                    "type": "invalid_numeric",
                    "severity": "WARNING",
                    "column": col,
                    "message": f"{null_count} rows have non-numeric '{col}' values.",
                })

    # ── 5. String normalization ──────────────────────────────────────────────
    string_cols = ["customer_id", "product_category", "product_name",
                   "sub_category", "region", "country", "city", "state",
                   "order_priority"]
    for col in string_cols:
        if col in df.columns:
            df[col] = normalize_string_col(df[col])

    return df, column_map, issues
