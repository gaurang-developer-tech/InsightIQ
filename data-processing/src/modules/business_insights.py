"""
business_insights.py
--------------------
Derives actionable business insights from cleaned sales data.

Insight types:
  - TOP_PRODUCTS       Top N products by revenue
  - BOTTOM_PRODUCTS    Bottom N products
  - GROWTH_RATE        Month-over-month and year-over-year growth
  - REGIONAL_PERF      Regional ranking with share %
  - CUSTOMER_SEGMENTS  RFM-based spend buckets
  - PROFIT_MARGINS     Margin % by category
  - DISCOUNT_IMPACT    Discount vs profit correlation
  - SEASONAL_PATTERNS  Best/worst months by revenue
"""

import pandas as pd
import numpy as np
from typing import Dict, Any, List, Optional


# ──────────────────────────────────────────────
# Helpers
# ──────────────────────────────────────────────

def _safe_float(v) -> Optional[float]:
    try:
        f = float(v)
        return None if (np.isnan(f) or np.isinf(f)) else round(f, 2)
    except (TypeError, ValueError):
        return None


def _df_to_records(df: pd.DataFrame) -> List[Dict]:
    records = []
    for _, row in df.iterrows():
        rec = {}
        for k, v in row.items():
            if pd.isna(v) if not isinstance(v, (list, dict)) else False:
                rec[k] = None
            elif isinstance(v, (np.integer,)):
                rec[k] = int(v)
            elif isinstance(v, (np.floating,)):
                rec[k] = _safe_float(v)
            else:
                rec[k] = v
        records.append(rec)
    return records


# ──────────────────────────────────────────────
# Top / Bottom Products
# ──────────────────────────────────────────────

def top_products(df: pd.DataFrame, n: int = 10) -> Dict[str, Any]:
    col = "product_name" if "product_name" in df.columns else "sub_category"
    if col not in df.columns or "amount" not in df.columns:
        return {"top": [], "bottom": []}

    grp = (
        df.groupby(col, dropna=True)["amount"]
        .agg(total_revenue="sum", order_count="count")
        .reset_index()
        .rename(columns={col: "product"})
        .sort_values("total_revenue", ascending=False)
    )

    total_rev = grp["total_revenue"].sum()
    grp["revenue_share_pct"] = (grp["total_revenue"] / total_rev * 100).round(2)

    return {
        "top": _df_to_records(grp.head(n)),
        "bottom": _df_to_records(grp.tail(n).iloc[::-1]),
    }


# ──────────────────────────────────────────────
# Growth Rates
# ──────────────────────────────────────────────

def compute_growth_rates(df: pd.DataFrame) -> Dict[str, Any]:
    if "date" not in df.columns or "amount" not in df.columns:
        return {}

    tmp = df.copy()
    tmp["month"] = tmp["date"].dt.to_period("M")
    tmp["year"] = tmp["date"].dt.year

    monthly = (
        tmp.groupby("month")["amount"].sum().reset_index()
        .sort_values("month")
    )
    monthly["month"] = monthly["month"].astype(str)
    monthly["mom_growth_pct"] = monthly["amount"].pct_change() * 100

    yearly = (
        tmp.groupby("year")["amount"].sum().reset_index()
        .sort_values("year")
    )
    yearly["yoy_growth_pct"] = yearly["amount"].pct_change() * 100

    # Best and worst months
    best_month = monthly.loc[monthly["amount"].idxmax()]
    worst_month = monthly.loc[monthly["amount"].idxmin()]

    return {
        "monthly": _df_to_records(monthly.tail(24)),     # last 24 months
        "yearly": _df_to_records(yearly),
        "avgMomGrowthPct": _safe_float(monthly["mom_growth_pct"].mean()),
        "avgYoyGrowthPct": _safe_float(yearly["yoy_growth_pct"].mean()),
        "bestMonth": {
            "period": str(best_month["month"]),
            "revenue": _safe_float(best_month["amount"]),
        },
        "worstMonth": {
            "period": str(worst_month["month"]),
            "revenue": _safe_float(worst_month["amount"]),
        },
    }


# ──────────────────────────────────────────────
# Regional Performance
# ──────────────────────────────────────────────

def regional_performance(df: pd.DataFrame) -> List[Dict]:
    if "region" not in df.columns or "amount" not in df.columns:
        return []

    grp = (
        df.groupby("region", dropna=True)
        .agg(
            total_revenue=("amount", "sum"),
            order_count=("amount", "count"),
            avg_order_value=("amount", "mean"),
        )
        .reset_index()
        .sort_values("total_revenue", ascending=False)
    )

    total = grp["total_revenue"].sum()
    grp["revenue_share_pct"] = (grp["total_revenue"] / total * 100).round(2)
    grp["rank"] = range(1, len(grp) + 1)

    return _df_to_records(grp)


# ──────────────────────────────────────────────
# Customer Segmentation (RFM-lite)
# ──────────────────────────────────────────────

def customer_segments(df: pd.DataFrame) -> Dict[str, Any]:
    """
    Simplified RFM segmentation using spend buckets.
    Segments: High Value, Mid Value, Low Value, One-time
    """
    if "customer_id" not in df.columns or "amount" not in df.columns:
        return {}

    cust = (
        df.groupby("customer_id", dropna=True)["amount"]
        .agg(total_spend="sum", order_count="count")
        .reset_index()
    )

    # Spend bucket thresholds using quartiles
    q75 = cust["total_spend"].quantile(0.75)
    q50 = cust["total_spend"].quantile(0.50)
    q25 = cust["total_spend"].quantile(0.25)

    def segment(row):
        if row["order_count"] == 1:
            return "One-Time"
        if row["total_spend"] >= q75:
            return "High Value"
        if row["total_spend"] >= q50:
            return "Mid Value"
        return "Low Value"

    cust["segment"] = cust.apply(segment, axis=1)

    seg_summary = (
        cust.groupby("segment")
        .agg(
            customer_count=("customer_id", "count"),
            total_revenue=("total_spend", "sum"),
            avg_spend=("total_spend", "mean"),
        )
        .reset_index()
    )
    total_revenue = seg_summary["total_revenue"].sum()
    seg_summary["revenue_share_pct"] = (
        seg_summary["total_revenue"] / total_revenue * 100
    ).round(2)

    return {
        "segments": _df_to_records(seg_summary),
        "totalCustomers": int(len(cust)),
        "thresholds": {
            "highValue": _safe_float(q75),
            "midValue": _safe_float(q50),
            "lowValue": _safe_float(q25),
        },
    }


# ──────────────────────────────────────────────
# Profit Margin Analysis
# ──────────────────────────────────────────────

def profit_margins(df: pd.DataFrame) -> List[Dict]:
    if "profit" not in df.columns or "amount" not in df.columns:
        return []

    grp = (
        df.groupby("product_category", dropna=True)
        .agg(
            total_revenue=("amount", "sum"),
            total_profit=("profit", "sum"),
            order_count=("amount", "count"),
        )
        .reset_index()
    )
    grp["profit_margin_pct"] = (
        grp["total_profit"] / grp["total_revenue"] * 100
    ).round(2)
    grp = grp.sort_values("profit_margin_pct", ascending=False)

    return _df_to_records(grp)


# ──────────────────────────────────────────────
# Discount Impact
# ──────────────────────────────────────────────

def discount_impact(df: pd.DataFrame) -> Dict[str, Any]:
    if "discount" not in df.columns or "profit" not in df.columns:
        return {}

    clean = df[["discount", "profit", "amount"]].dropna()
    if len(clean) < 10:
        return {}

    # Correlation: discount vs profit
    corr_dp = _safe_float(clean["discount"].corr(clean["profit"]))
    corr_ds = _safe_float(clean["discount"].corr(clean["amount"]))

    # Bucket by discount level
    clean["discount_bucket"] = pd.cut(
        clean["discount"],
        bins=[-0.01, 0, 0.1, 0.2, 0.3, 0.5, 1.0],
        labels=["No discount", "0–10%", "10–20%", "20–30%", "30–50%", "50%+"],
    )

    bucket_summary = (
        clean.groupby("discount_bucket", observed=True)
        .agg(
            avg_profit=("profit", "mean"),
            avg_revenue=("amount", "mean"),
            order_count=("profit", "count"),
        )
        .reset_index()
        .rename(columns={"discount_bucket": "discountRange"})
    )

    return {
        "correlationDiscountProfit": corr_dp,
        "correlationDiscountRevenue": corr_ds,
        "interpretation": (
            "Discounts negatively impact profit" if corr_dp is not None and corr_dp < -0.2
            else "Discounts have minimal profit impact" if corr_dp is not None and abs(corr_dp) <= 0.2
            else "Higher discounts correlate with higher profit (volume effect)"
        ),
        "buckets": _df_to_records(bucket_summary),
    }


# ──────────────────────────────────────────────
# Seasonal Patterns
# ──────────────────────────────────────────────

def seasonal_patterns(df: pd.DataFrame) -> Dict[str, Any]:
    if "date" not in df.columns or "amount" not in df.columns:
        return {}

    tmp = df.copy()
    tmp["month_num"] = tmp["date"].dt.month
    tmp["month_name"] = tmp["date"].dt.strftime("%B")
    tmp["quarter"] = tmp["date"].dt.quarter.map({1: "Q1", 2: "Q2", 3: "Q3", 4: "Q4"})

    monthly = (
        tmp.groupby(["month_num", "month_name"])["amount"]
        .mean()
        .reset_index()
        .rename(columns={"amount": "avg_monthly_revenue"})
        .sort_values("month_num")
    )

    quarterly = (
        tmp.groupby("quarter")["amount"]
        .agg(total_revenue="sum", order_count="count")
        .reset_index()
        .sort_values("quarter")
    )

    peak_month = monthly.loc[monthly["avg_monthly_revenue"].idxmax()]
    slow_month = monthly.loc[monthly["avg_monthly_revenue"].idxmin()]

    return {
        "byMonth": _df_to_records(monthly),
        "byQuarter": _df_to_records(quarterly),
        "peakMonth": {
            "month": str(peak_month["month_name"]),
            "avgRevenue": _safe_float(peak_month["avg_monthly_revenue"]),
        },
        "slowestMonth": {
            "month": str(slow_month["month_name"]),
            "avgRevenue": _safe_float(slow_month["avg_monthly_revenue"]),
        },
    }


# ──────────────────────────────────────────────
# Main entry
# ──────────────────────────────────────────────

def generate_insights(df: pd.DataFrame) -> Dict[str, Any]:
    """
    Main entry point. Returns all insight types.
    Each key maps to an InsightType in the Prisma schema.
    """
    return {
        "TOP_PRODUCTS": top_products(df),
        "GROWTH_RATE": compute_growth_rates(df),
        "REGIONAL_PERF": regional_performance(df),
        "CUSTOMER_SEGMENTS": customer_segments(df),
        "PROFIT_MARGINS": profit_margins(df),
        "DISCOUNT_IMPACT": discount_impact(df),
        "SEASONAL_PATTERNS": seasonal_patterns(df),
    }
