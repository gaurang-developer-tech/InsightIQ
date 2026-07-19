"""
root_cause.py
-------------
Algorithm to determine likely causes of revenue decreases.
If the most recent period shows a decline in revenue compared to the prior period,
it analyzes dimensional variance (Category, Region, Product) and discount rates
to identify the primary drivers of the drop.
"""

import pandas as pd
from typing import Dict, Any, List

def analyze_root_cause(df: pd.DataFrame) -> Dict[str, Any]:
    if "date" not in df.columns or "amount" not in df.columns:
        return {"status": "insufficient_data"}
        
    df = df.copy()
    df["date"] = pd.to_datetime(df["date"])
    
    # Define current and prior periods (e.g., last 30 days vs previous 30 days)
    max_date = df["date"].max()
    current_start = max_date - pd.Timedelta(days=30)
    prior_start = current_start - pd.Timedelta(days=30)
    
    current_df = df[(df["date"] > current_start) & (df["date"] <= max_date)]
    prior_df = df[(df["date"] > prior_start) & (df["date"] <= current_start)]
    
    if len(current_df) == 0 or len(prior_df) == 0:
        return {"status": "insufficient_data"}
        
    current_rev = current_df["amount"].sum()
    prior_rev = prior_df["amount"].sum()
    
    variance = current_rev - prior_rev
    variance_pct = (variance / prior_rev) * 100 if prior_rev > 0 else 0
    
    # Only perform root cause if revenue decreased or flat (less than 2% growth)
    if variance_pct > 2.0:
        return {
            "status": "growth",
            "message": f"Revenue is growing ({variance_pct:.1f}%). Root cause analysis typically triggers on decline.",
            "currentRevenue": current_rev,
            "variancePct": variance_pct
        }
        
    causes = []
    
    # 1. Analyze by Category
    if "product_category" in df.columns:
        cat_curr = current_df.groupby("product_category")["amount"].sum()
        cat_prior = prior_df.groupby("product_category")["amount"].sum()
        cat_var = (cat_curr - cat_prior).dropna()
        worst_cats = cat_var[cat_var < 0].sort_values()
        
        for cat, var in worst_cats.head(2).items():
            causes.append({
                "factor": "Category",
                "entity": cat,
                "impact": float(var),
                "description": f"Category '{cat}' saw a revenue drop of ${abs(var):,.0f}"
            })
            
    # 2. Analyze by Region
    if "region" in df.columns:
        reg_curr = current_df.groupby("region")["amount"].sum()
        reg_prior = prior_df.groupby("region")["amount"].sum()
        reg_var = (reg_curr - reg_prior).dropna()
        worst_regs = reg_var[reg_var < 0].sort_values()
        
        for reg, var in worst_regs.head(2).items():
            causes.append({
                "factor": "Region",
                "entity": reg,
                "impact": float(var),
                "description": f"Region '{reg}' saw a revenue drop of ${abs(var):,.0f}"
            })
            
    # 3. Analyze Discount impact
    if "discount" in df.columns and "profit" in df.columns:
        curr_discount = current_df["discount"].mean()
        prior_discount = prior_df["discount"].mean()
        curr_profit_margin = current_df["profit"].sum() / (current_rev + 1e-9)
        prior_profit_margin = prior_df["profit"].sum() / (prior_rev + 1e-9)
        
        # If discount increased by > 2% absolute AND profit margin dropped
        if (curr_discount - prior_discount) > 0.02 and (curr_profit_margin < prior_profit_margin):
            impact = (curr_profit_margin - prior_profit_margin) * current_rev # Rough dollar impact
            causes.append({
                "factor": "Pricing Strategy",
                "entity": "Excessive Discounting",
                "impact": float(impact),
                "description": f"Average discount increased from {prior_discount*100:.1f}% to {curr_discount*100:.1f}%, compressing margins."
            })
            
    # 4. Analyze by Product (Specific lost drivers)
    prod_col = "product_name" if "product_name" in df.columns else "sub_category"
    if prod_col in df.columns:
        prod_curr = current_df.groupby(prod_col)["amount"].sum()
        prod_prior = prior_df.groupby(prod_col)["amount"].sum()
        prod_var = (prod_curr - prod_prior).dropna()
        worst_prods = prod_var[prod_var < 0].sort_values()
        
        for prod, var in worst_prods.head(3).items():
            # Only list product if the drop is significant (e.g. > 5% of the total variance)
            if var < (variance * 0.05):
                causes.append({
                    "factor": "Product",
                    "entity": prod,
                    "impact": float(var),
                    "description": f"Product '{prod}' dropped by ${abs(var):,.0f}"
                })

    # Sort causes by absolute financial impact
    causes = sorted(causes, key=lambda x: x["impact"])
    
    return {
        "status": "decline_analyzed",
        "currentRevenue": float(current_rev),
        "priorRevenue": float(prior_rev),
        "variance": float(variance),
        "variancePct": float(variance_pct),
        "likelyCauses": causes[:5] # Return top 5 biggest negative drivers
    }
