"""
statistics.py
-------------
Computes dataset-level statistics:
  - Pearson correlation matrix (numeric columns only)
  - Revenue / profit aggregations by dimension
  - Monthly and yearly revenue trends
  - Distribution summaries

All results are JSON-serialisable (no numpy types in output).
"""

import pandas as pd
import numpy as np
from typing import Dict, Any, List, Optional


# ──────────────────────────────────────────────
# Helpers
# ──────────────────────────────────────────────

def _safe_float(v) -> Optional[float]:
    """Convert numpy scalar to Python float, return None for NaN/Inf."""
    try:
        f = float(v)
        return None if (np.isnan(f) or np.isinf(f)) else round(f, 4)
    except (TypeError, ValueError):
        return None


def _df_to_records(df: pd.DataFrame) -> List[Dict]:
    """Convert a DataFrame to a list of dicts with safe JSON types."""
    records = []
    for _, row in df.iterrows():
        rec = {}
        for k, v in row.items():
            if pd.isna(v):
                rec[k] = None
            elif isinstance(v, (np.integer,)):
                rec[k] = int(v)
            elif isinstance(v, (np.floating,)):
                rec[k] = _safe_float(v)
            elif isinstance(v, (pd.Timestamp,)):
                rec[k] = str(v.date())
            else:
                rec[k] = v
        records.append(rec)
    return records


# ──────────────────────────────────────────────
# Correlation matrix
# ──────────────────────────────────────────────

def compute_correlation_matrix(df: pd.DataFrame) -> Dict[str, Any]:
    """
    Pearson correlation matrix for all numeric columns.
    Excludes outlier-flag columns.
    """
    numeric_cols = [
        c for c in df.select_dtypes(include=[np.number]).columns
        if not c.endswith("_outlier")
    ]

    if len(numeric_cols) < 2:
        return {"columns": numeric_cols, "matrix": []}

    corr = df[numeric_cols].corr(method="pearson")

    # Convert to nested list of safe floats
    matrix = [
        [_safe_float(corr.iloc[i, j]) for j in range(len(numeric_cols))]
        for i in range(len(numeric_cols))
    ]

    return {"columns": numeric_cols, "matrix": matrix}


# ──────────────────────────────────────────────
# Revenue / sales aggregations
# ──────────────────────────────────────────────

def revenue_by_region(df: pd.DataFrame) -> List[Dict]:
    if "region" not in df.columns or "amount" not in df.columns:
        return []
    grp = (
        df.groupby("region", dropna=True)["amount"]
        .agg(total_revenue="sum", order_count="count", avg_order="mean")
        .reset_index()
        .sort_values("total_revenue", ascending=False)
    )
    return _df_to_records(grp)


def revenue_by_category(df: pd.DataFrame) -> List[Dict]:
    if "product_category" not in df.columns or "amount" not in df.columns:
        return []
    grp = (
        df.groupby("product_category", dropna=True)["amount"]
        .agg(total_revenue="sum", order_count="count", avg_order="mean")
        .reset_index()
        .sort_values("total_revenue", ascending=False)
    )
    return _df_to_records(grp)


def revenue_by_sub_category(df: pd.DataFrame) -> List[Dict]:
    if "sub_category" not in df.columns or "amount" not in df.columns:
        return []
    grp = (
        df.groupby("sub_category", dropna=True)["amount"]
        .agg(total_revenue="sum", order_count="count")
        .reset_index()
        .sort_values("total_revenue", ascending=False)
    )
    return _df_to_records(grp)


def monthly_revenue_trend(df: pd.DataFrame) -> List[Dict]:
    """Monthly revenue trend — aggregated by YYYY-MM."""
    if "date" not in df.columns or "amount" not in df.columns:
        return []
    tmp = df.copy()
    tmp["month"] = tmp["date"].dt.to_period("M").astype(str)
    grp = (
        tmp.groupby("month", dropna=True)["amount"]
        .agg(revenue="sum", orders="count")
        .reset_index()
        .sort_values("month")
    )
    return _df_to_records(grp)


def yearly_revenue_trend(df: pd.DataFrame) -> List[Dict]:
    if "date" not in df.columns or "amount" not in df.columns:
        return []
    tmp = df.copy()
    tmp["year"] = tmp["date"].dt.year
    grp = (
        tmp.groupby("year", dropna=True)["amount"]
        .agg(revenue="sum", orders="count")
        .reset_index()
        .sort_values("year")
    )
    return _df_to_records(grp)


def profit_by_category(df: pd.DataFrame) -> List[Dict]:
    if "profit" not in df.columns or "product_category" not in df.columns:
        return []
    grp = (
        df.groupby("product_category", dropna=True)
        .agg(
            total_profit=("profit", "sum"),
            total_revenue=("amount", "sum"),
        )
        .reset_index()
    )
    grp["profit_margin_pct"] = (
        grp["total_profit"] / grp["total_revenue"] * 100
    ).round(2)
    return _df_to_records(grp.sort_values("total_profit", ascending=False))


# ──────────────────────────────────────────────
# Distribution summary
# ──────────────────────────────────────────────

def amount_distribution(df: pd.DataFrame, bins: int = 10) -> List[Dict]:
    """Histogram bucket counts for the amount column."""
    if "amount" not in df.columns:
        return []
    clean = df["amount"].dropna()
    counts, edges = np.histogram(clean, bins=bins)
    buckets = []
    for i in range(len(counts)):
        buckets.append({
            "range": f"{round(float(edges[i]), 2)}–{round(float(edges[i+1]), 2)}",
            "count": int(counts[i]),
        })
    return buckets


# ──────────────────────────────────────────────
# Data Quality & Boxplots (Advanced Analytics)
# ──────────────────────────────────────────────

def compute_data_quality_score(df: pd.DataFrame) -> Dict[str, Any]:
    """
    Computes a composite data quality score based on Completeness, 
    Uniqueness, and Validity.
    """
    total_cells = np.prod(df.shape)
    if total_cells == 0:
        return {"score": 0, "metrics": {}}

    missing_cells = df.isnull().sum().sum()
    completeness = 100 - (missing_cells / total_cells * 100)

    total_rows = len(df)
    duplicate_rows = df.duplicated().sum()
    uniqueness = 100 - (duplicate_rows / total_rows * 100) if total_rows > 0 else 100

    invalid_rows = 0
    if "amount" in df.columns: invalid_rows += (df["amount"] < 0).sum()
    if "quantity" in df.columns: invalid_rows += (df["quantity"] <= 0).sum()
         
    validity = 100 - (invalid_rows / total_rows * 100) if total_rows > 0 else 100
    score = (completeness * 0.4) + (uniqueness * 0.3) + (validity * 0.3)

    return {
        "score": round(float(score), 1),
        "metrics": {
            "completeness": round(float(completeness), 1),
            "uniqueness": round(float(uniqueness), 1),
            "validity": round(float(validity), 1)
        }
    }

def generate_boxplots(df: pd.DataFrame, categorical_col: str, numerical_col: str) -> List[Dict]:
    """Generates Boxplot stats per category for outlier visualization."""
    if categorical_col not in df.columns or numerical_col not in df.columns:
        return []

    results = []
    for category, series in df.groupby(categorical_col)[numerical_col]:
        series = series.dropna()
        if len(series) < 5: continue
        
        q1 = series.quantile(0.25)
        median = series.median()
        q3 = series.quantile(0.75)
        iqr = q3 - q1
        
        lower_bound = q1 - 1.5 * iqr
        upper_bound = q3 + 1.5 * iqr
        
        outliers = series[(series < lower_bound) | (series > upper_bound)].tolist()
        valid_series = series[(series >= lower_bound) & (series <= upper_bound)]
        min_val = valid_series.min() if not valid_series.empty else lower_bound
        max_val = valid_series.max() if not valid_series.empty else upper_bound
        
        results.append({
            "category": str(category),
            "min": round(float(min_val), 2),
            "q1": round(float(q1), 2),
            "median": round(float(median), 2),
            "q3": round(float(q3), 2),
            "max": round(float(max_val), 2),
            "outliers": [round(float(x), 2) for x in outliers][:20]
        })
        
    return sorted(results, key=lambda x: x["median"], reverse=True)


# ──────────────────────────────────────────────
# Main entry
# ──────────────────────────────────────────────

def compute_statistics(df: pd.DataFrame) -> Dict[str, Any]:
    """
    Main entry point.
    Returns all statistics in a single dict.
    """
    return {
        "correlationMatrix": compute_correlation_matrix(df),
        "revenueByRegion": revenue_by_region(df),
        "revenueByCategory": revenue_by_category(df),
        "revenueBySubCategory": revenue_by_sub_category(df),
        "monthlyRevenueTrend": monthly_revenue_trend(df),
        "yearlyRevenueTrend": yearly_revenue_trend(df),
        "profitByCategory": profit_by_category(df),
        "amountDistribution": amount_distribution(df),
        "dataQuality": compute_data_quality_score(df),
        "boxplotsCategoryRevenue": generate_boxplots(df, "product_category", "amount"),
        "summary": {
            "totalRevenue": _safe_float(df["amount"].sum()) if "amount" in df.columns else None,
            "totalProfit": _safe_float(df["profit"].sum()) if "profit" in df.columns else None,
            "totalOrders": len(df),
            "avgOrderValue": _safe_float(df["amount"].mean()) if "amount" in df.columns else None,
            "uniqueCustomers": int(df["customer_id"].nunique()) if "customer_id" in df.columns else None,
            "uniqueRegions": int(df["region"].nunique()) if "region" in df.columns else None,
            "uniqueCategories": int(df["product_category"].nunique()) if "product_category" in df.columns else None,
            "dateRange": {
                "start": str(df["date"].min().date()) if "date" in df.columns and df["date"].notna().any() else None,
                "end": str(df["date"].max().date()) if "date" in df.columns and df["date"].notna().any() else None,
            },
        },
    }
