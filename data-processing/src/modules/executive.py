"""
executive.py
------------
Synthesizes data across all dimensions to generate a top-level executive summary,
highlighting opportunities, risks, and recommended actions.
"""

import pandas as pd
from typing import Dict, Any

def generate_executive_summary(df: pd.DataFrame, insights: Dict[str, Any], root_cause: Dict[str, Any]) -> Dict[str, Any]:
    summary = {
        "topOpportunities": [],
        "topRisks": [],
        "recommendedActions": [],
        "structuredRecommendations": [],
        "timelineEvents": []
    }
    
    # 1. Opportunities from Growth Rates
    growth = insights.get("GROWTH_RATE", {})
    avg_yoy = growth.get("avgYoyGrowthPct")
    if avg_yoy and avg_yoy > 10:
        summary["topOpportunities"].append(
            f"Strong overall year-over-year growth of {avg_yoy:.1f}%. Capitalize on this momentum by expanding marketing spend."
        )
        
    # Opportunities from Regional Performance
    regions = insights.get("REGIONAL_PERF", [])
    if len(regions) > 1:
        # Check for regions with high growth but low current penetration (simulated here via AOV/volume)
        top_region = regions[0]
        if top_region.get("revenue_share_pct", 0) > 30:
            summary["topOpportunities"].append(
                f"Region '{top_region['region']}' is driving {top_region['revenue_share_pct']:.1f}% of revenue. Consider introducing premium product tiers here."
            )
            
    # Opportunities from Products
    products = insights.get("TOP_PRODUCTS", {}).get("top", [])
    if len(products) > 0:
        top_prod = products[0]
        summary["topOpportunities"].append(
            f"Product '{top_prod.get('product', 'Unknown')}' is your top performer. Bundle it with slower moving items to increase AOV."
        )

    # 2. Risks from Root Cause Analysis & Margins
    if root_cause.get("status") == "decline_analyzed" and len(root_cause.get("likelyCauses", [])) > 0:
        top_cause = root_cause["likelyCauses"][0]
        summary["topRisks"].append(
            f"Revenue Decline Driver: {top_cause.get('description')}."
        )
        summary["recommendedActions"].append(
            f"Investigate {top_cause.get('factor')} '{top_cause.get('entity')}' to reverse the recent revenue decline."
        )
        summary["structuredRecommendations"].append({
            "description": f"Investigate {top_cause.get('factor')} '{top_cause.get('entity')}' to reverse the recent revenue decline.",
            "priority": "CRITICAL",
            "businessImpact": "Stop revenue leakage",
            "revenueImpact": float(top_cause.get('value', 0)),
            "difficulty": "MEDIUM",
            "confidenceScore": 0.95,
            "evidence": {"factor": top_cause.get('factor'), "entity": top_cause.get('entity'), "value": float(top_cause.get('value', 0))}
        })
        summary["timelineEvents"].append({
            "eventType": "ANOMALY_DETECTED",
            "description": f"Detected significant revenue decline driven by {top_cause.get('factor')} '{top_cause.get('entity')}'.",
            "impact": "Negative"
        })
        
    # Risks from Profit Margins
    margins = insights.get("PROFIT_MARGINS", [])
    if len(margins) > 0:
        worst_margin = margins[-1] # lowest margin
        if worst_margin.get("profit_margin_pct", 100) < 5:
            summary["topRisks"].append(
                f"Margin Erosion: Category '{worst_margin.get('product_category')}' is operating at dangerously low margins ({worst_margin.get('profit_margin_pct')}%)"
            )
            summary["recommendedActions"].append(
                f"Audit pricing and discount strategies for category '{worst_margin.get('product_category')}'. Consider raising prices or cutting high-discount promotions."
            )
            summary["structuredRecommendations"].append({
                "description": f"Audit pricing and discount strategies for category '{worst_margin.get('product_category')}'.",
                "priority": "HIGH",
                "businessImpact": "Improve Profit Margin",
                "difficulty": "HARD",
                "confidenceScore": 0.88,
                "evidence": {"category": worst_margin.get('product_category'), "current_margin": worst_margin.get('profit_margin_pct')}
            })
            summary["timelineEvents"].append({
                "eventType": "RISK_IDENTIFIED",
                "description": f"Identified margin erosion in '{worst_margin.get('product_category')}'.",
                "impact": "Negative"
            })
            
    # Risks from Customer Concentration
    segments = insights.get("CUSTOMER_SEGMENTS", {}).get("segments", [])
    high_value_seg = next((s for s in segments if s["segment"] == "High Value"), None)
    if high_value_seg and high_value_seg.get("revenue_share_pct", 0) > 60:
         summary["topRisks"].append(
             f"High Customer Concentration: {high_value_seg.get('revenue_share_pct')}% of revenue relies heavily on your 'High Value' segment."
         )
         summary["recommendedActions"].append(
             "Diversify acquisition channels to build a stronger 'Mid Value' customer base and reduce reliance on top buyers."
         )

    # Fallback recommendations if none were generated
    if not summary["recommendedActions"]:
        summary["recommendedActions"].append("Continue monitoring KPIs. No critical alerts detected.")
        summary["structuredRecommendations"].append({
            "description": "Continue monitoring KPIs. No critical alerts detected.",
            "priority": "LOW",
            "difficulty": "EASY",
            "confidenceScore": 0.99
        })
        
    # Cap lists to top 3 each
    summary["topOpportunities"] = summary["topOpportunities"][:3]
    summary["topRisks"] = summary["topRisks"][:3]
    summary["recommendedActions"] = summary["recommendedActions"][:3]
    
    return summary
