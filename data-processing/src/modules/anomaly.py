"""
anomaly.py
----------
Time-series anomaly detection for revenue and order counts.
Uses Isolation Forest (scikit-learn) and fallback Z-Score methods to detect 
statistically significant spikes or drops in daily performance.
"""

import pandas as pd
import numpy as np
from typing import Dict, Any, List

def detect_anomalies(df: pd.DataFrame) -> Dict[str, Any]:
    if "date" not in df.columns or "amount" not in df.columns:
        return {}
        
    # Aggregate by day
    ts = (
        df.groupby(df["date"].dt.date)
        .agg(
            revenue=("amount", "sum"),
            order_count=("amount", "count")
        )
        .reset_index()
        .rename(columns={"date": "ds"})
    )
    ts["ds"] = pd.to_datetime(ts["ds"])
    ts = ts.sort_values("ds").reset_index(drop=True)
    
    if len(ts) < 14:
        return {"anomalies": [], "message": "Not enough data for anomaly detection (need 14+ days)."}
        
    # Attempt Isolation Forest first
    anomalies = []
    try:
        from sklearn.ensemble import IsolationForest
        
        X = ts[["revenue", "order_count"]].values
        
        # Train isolation forest
        # contamination = 0.05 means we expect ~5% of data to be anomalous
        clf = IsolationForest(n_estimators=100, contamination=0.05, random_state=42)
        ts["anomaly"] = clf.fit_predict(X)
        
        # -1 indicates anomaly, 1 indicates normal
        anomalies_df = ts[ts["anomaly"] == -1].copy()
        
    except ImportError:
        # Fallback to simple Z-score (std dev)
        mean_rev = ts["revenue"].mean()
        std_rev = ts["revenue"].std()
        
        # Threshold: 2.5 standard deviations
        threshold = 2.5
        
        ts["z_score"] = (ts["revenue"] - mean_rev) / (std_rev + 1e-9)
        anomalies_df = ts[np.abs(ts["z_score"]) > threshold].copy()
        
    for _, row in anomalies_df.iterrows():
        # Determine if it's a spike or a drop compared to a rolling 7-day average
        idx = ts[ts["ds"] == row["ds"]].index[0]
        # Look back up to 7 days
        start_idx = max(0, idx - 7)
        baseline = ts.iloc[start_idx:idx]["revenue"].mean() if idx > 0 else ts["revenue"].mean()
        
        if pd.isna(baseline) or baseline == 0:
            baseline = ts["revenue"].mean()
            
        variance_pct = ((row["revenue"] - baseline) / (baseline + 1e-9)) * 100
        
        anomalies.append({
            "date": str(row["ds"].date()),
            "revenue": float(row["revenue"]),
            "orders": int(row["order_count"]),
            "type": "SPIKE" if variance_pct > 0 else "DROP",
            "variancePct": round(variance_pct, 2),
            "baseline": round(float(baseline), 2)
        })
        
    # Sort by absolute variance to surface the most extreme anomalies first
    anomalies = sorted(anomalies, key=lambda x: abs(x["variancePct"]), reverse=True)
    
    return {
        "anomalies": anomalies[:10], # Return top 10
        "totalDetected": len(anomalies)
    }
