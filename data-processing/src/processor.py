"""
processor.py
------------
ETL orchestrator. Coordinates all processing modules and returns
a single comprehensive JSON response to the Node.js backend.

IMPORTANT: This module does NOT write to the database.
All DB writes are handled by Node.js / Prisma after receiving this response.
This maintains clean separation of concerns:
  - Python  → data processing & analytics
  - Node.js → business logic, DB writes, API responses
"""

import sys
import json
import pandas as pd
import numpy as np

from .modules.preprocessing import preprocess
from .modules.cleaning import clean
from .modules.profiling import profile
from .modules.statistics import compute_statistics
from .modules.forecasting import generate_forecasts
from .modules.business_insights import generate_insights
from .modules.anomaly import detect_anomalies
from .modules.root_cause import analyze_root_cause
from .modules.executive import generate_executive_summary


# ──────────────────────────────────────────────
# JSON serialisation helper
# ──────────────────────────────────────────────

class _SafeEncoder(json.JSONEncoder):
    """Handle numpy types and pandas Timestamps."""
    def default(self, obj):
        if isinstance(obj, (np.integer,)):
            return int(obj)
        if isinstance(obj, (np.floating,)):
            v = float(obj)
            return None if (np.isnan(v) or np.isinf(v)) else v
        if isinstance(obj, (np.ndarray,)):
            return obj.tolist()
        if isinstance(obj, pd.Timestamp):
            return str(obj.date())
        return super().default(obj)


def _to_json_safe(obj):
    """Round-trip through JSON using SafeEncoder to strip numpy types."""
    return json.loads(json.dumps(obj, cls=_SafeEncoder))


# ──────────────────────────────────────────────
# DataFrame → cleaned records for DB insertion
# ──────────────────────────────────────────────

def _extract_cleaned_records(df: pd.DataFrame) -> list:
    """
    Convert the cleaned DataFrame to a list of dicts ready for
    Prisma's salesData.createMany().

    Only canonical columns are included; outlier-flag columns are stripped.
    """
    # Remove internal flag columns
    cols = [c for c in df.columns if not c.endswith("_outlier")]
    df_clean = df[cols].copy()

    records = []
    for _, row in df_clean.iterrows():
        rec = {}

        # Required
        rec["date"] = row["date"].isoformat() if pd.notna(row.get("date")) else None
        rec["customer_id"] = str(row["customer_id"]) if pd.notna(row.get("customer_id")) else "UNKNOWN"
        rec["product_category"] = str(row["product_category"]) if pd.notna(row.get("product_category")) else None
        rec["amount"] = float(row["amount"]) if pd.notna(row.get("amount")) else 0.0
        rec["region"] = str(row["region"]) if pd.notna(row.get("region")) else None

        # Optional — present only if column exists in this dataset
        optional_str = ["product_name", "sub_category", "country", "city", "state", "order_priority"]
        for col in optional_str:
            if col in df_clean.columns and pd.notna(row.get(col)):
                rec[col] = str(row[col])

        optional_num = ["quantity", "discount", "profit", "shipping_cost"]
        for col in optional_num:
            if col in df_clean.columns and pd.notna(row.get(col)):
                rec[col] = float(row[col])

        if rec["date"] is None or rec["amount"] is None:
            continue  # Skip rows that would violate NOT NULL

        records.append(rec)

    return records


# ──────────────────────────────────────────────
# Main process function
# ──────────────────────────────────────────────

def process_csv(file_path: str) -> dict:
    """
    Full ETL pipeline for a CSV/Excel file.

    Steps:
      1. Load
      2. Preprocess (column mapping, type coercion)
      3. Clean (dedup, nulls, outlier flagging)
      4. Profile (quality score, column stats)
      5. Statistics (correlations, aggregations)
      6. Forecasting (Prophet / linear 30/60/90 day)
      7. Business Insights (growth, segments, etc.)
      8. Return comprehensive JSON to Node.js
    """
    try:
        # ── 1. Load ──────────────────────────────────────────────────────────
        if file_path.lower().endswith((".xlsx", ".xls")):
            df_raw = pd.read_excel(file_path)
        else:
            df_raw = pd.read_csv(file_path, low_memory=False)

        original_row_count = len(df_raw)

        # ── 2. Preprocess ────────────────────────────────────────────────────
        df, column_map, pre_issues = preprocess(df_raw)

        # Abort on missing required columns
        error_issues = [i for i in pre_issues if i["severity"] == "ERROR"]
        if error_issues:
            return {
                "status": "error",
                "message": "; ".join(i["message"] for i in error_issues),
                "validationIssues": pre_issues,
            }

        # ── 3. Clean ─────────────────────────────────────────────────────────
        df, cleaning_metrics, clean_issues = clean(df)
        all_issues = pre_issues + clean_issues

        if len(df) == 0:
            return {
                "status": "error",
                "message": "No valid rows remaining after cleaning.",
                "validationIssues": all_issues,
            }

        # ── 4. Profile ───────────────────────────────────────────────────────
        profile_data = profile(
            df,
            original_row_count=original_row_count,
            duplicates_removed=cleaning_metrics["duplicates_removed"],
            outliers_total=cleaning_metrics["total_outliers"],
        )

        # ── 5. Statistics ────────────────────────────────────────────────────
        statistics_data = compute_statistics(df)

        # ── 6. Forecasting ───────────────────────────────────────────────────
        forecasts = generate_forecasts(df)

        # ── 7. Business Insights ─────────────────────────────────────────────
        insights = generate_insights(df)
        
        # ── 7a. Advanced Intelligence Layer ──────────────────────────────────
        anomalies = detect_anomalies(df)
        root_cause = analyze_root_cause(df)
        executive_summary = generate_executive_summary(df, insights, root_cause)
        
        # Merge advanced insights into the main insights dictionary 
        # so they get saved to BusinessInsight table via Prisma
        insights["ANOMALIES"] = anomalies
        insights["ROOT_CAUSE"] = root_cause
        insights["EXECUTIVE_SUMMARY"] = executive_summary

        # ── 8. Cleaned records for DB ────────────────────────────────────────
        cleaned_records = _extract_cleaned_records(df)

        # ── Build response ───────────────────────────────────────────────────
        response = {
            "status": "success",
            "message": "Data processed successfully",
            "metrics": {
                "initial_rows": original_row_count,
                "cleaned_rows": len(df),
                "dropped_rows": original_row_count - len(df),
                "duplicates_removed": cleaning_metrics["duplicates_removed"],
                "null_rows_dropped": cleaning_metrics["null_rows_dropped"],
                "total_outliers": cleaning_metrics["total_outliers"],
            },
            "columnMap": column_map,
            "profile": profile_data,
            "statistics": statistics_data,
            "forecasts": {
                str(h): v for h, v in forecasts.items()
            },
            "insights": insights,
            "validationIssues": all_issues,
            "cleanedData": cleaned_records,   # Node.js batch-inserts via Prisma
        }

        return _to_json_safe(response)

    except Exception as exc:
        return {
            "status": "error",
            "message": str(exc),
            "validationIssues": [],
        }


# ──────────────────────────────────────────────
# CLI entry (for testing / manual runs)
# ──────────────────────────────────────────────
if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"status": "error", "message": "No file path provided."}))
        sys.exit(1)

    result = process_csv(sys.argv[1])
    print(json.dumps(result, cls=_SafeEncoder))
