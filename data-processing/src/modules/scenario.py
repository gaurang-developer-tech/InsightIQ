"""
scenario.py
-----------
What-If Scenario Analysis engine.
Simulates the impact of business decisions (e.g., price increases, discount reductions, 
advertising spend) on total revenue, profit, and margin.
"""

import pandas as pd
from typing import Dict, Any

def simulate_scenario(df: pd.DataFrame, params: Dict[str, Any]) -> Dict[str, Any]:
    """
    Simulates the impact of applying parameters to the baseline data.
    params can contain:
      - price_adjustment_pct: float
      - discount_adjustment_pct: float
      - advertising_spend_increase: float
      - demand_elasticity: float
      - new_products_launched: int
      - new_regions_entered: int
      - new_sales_staff: int
    """
    
    # 1. Baseline metrics (Assuming the last 90 days as the baseline)
    max_date = df["date"].max()
    baseline_df = df[df["date"] > (max_date - pd.Timedelta(days=90))].copy()
    
    if len(baseline_df) == 0:
         return {"error": "Insufficient data for 90-day baseline simulation."}
         
    # Current Aggregates
    base_revenue = baseline_df["amount"].sum() if "amount" in baseline_df.columns else 0.0
    base_profit = baseline_df["profit"].sum() if "profit" in baseline_df.columns else 0.0
    base_qty = baseline_df["quantity"].sum() if "quantity" in baseline_df.columns else 0.0
    
    # Default to 0 if no profit available
    if pd.isna(base_profit):
         base_profit = 0.0
         
    base_margin = (base_profit / base_revenue * 100) if base_revenue > 0 else 0.0
    
    # 2. Extract Scenario Parameters
    price_adj = params.get("price_adjustment_pct", 0.0) / 100.0
    discount_adj = params.get("discount_adjustment_pct", 0.0) / 100.0 # Absolute points
    ad_spend = params.get("advertising_spend_increase", 0.0)
    
    # Demand Elasticity: How much volume changes per 1% change in price
    # Generally negative. If price goes up 10%, and elasticity is -1.5, demand drops 15%.
    elasticity = params.get("demand_elasticity", -1.0) 
    
    # 3. Simulate Volume (Quantity)
    # Volume is affected by Price (via elasticity), Discounts (positive elasticity), and Ads (assuming positive ROI)
    
    # Simplified assumptions:
    # 1% discount drop -> 1.5% demand drop
    # 10k ad spend -> 5% demand boost (arbitrary for simulation)
    
    # Enterprise Growth Drivers
    new_products = params.get("new_products_launched", 0)
    new_regions = params.get("new_regions_entered", 0)
    new_staff = params.get("new_sales_staff", 0)
    
    qty_change_from_price = (price_adj * 100) * elasticity 
    qty_change_from_discount = (discount_adj * 100) * 1.5 
    qty_change_from_ads = (ad_spend / (base_revenue + 1) * 100) * 2.0 
    
    # Arbitrary enterprise multipliers for the simulation
    qty_change_from_products = new_products * 0.5   # Each new product adds 0.5% volume
    qty_change_from_regions = new_regions * 2.0     # Each new region adds 2.0% volume
    qty_change_from_staff = new_staff * 0.2         # Each new staff adds 0.2% volume
    
    # Calculate costs associated with enterprise growth
    staff_cost = new_staff * 6000 # Estimate $6k per staff per quarter
    region_cost = new_regions * 50000 # Estimate $50k setup per region
    product_cost = new_products * 15000 # Estimate $15k R&D/marketing per product
    
    enterprise_costs = staff_cost + region_cost + product_cost
    
    total_qty_change_pct = (qty_change_from_price + qty_change_from_discount + 
                            qty_change_from_ads + qty_change_from_products + 
                            qty_change_from_regions + qty_change_from_staff)
    
    sim_qty = base_qty * (1 + (total_qty_change_pct / 100.0))
    sim_qty = max(0, sim_qty) # Cannot have negative volume
    
    # 4. Simulate Revenue
    # New Revenue = New Volume * New Price
    # Avg Price per unit
    avg_price = base_revenue / base_qty if base_qty > 0 else 0
    new_avg_price = avg_price * (1 + price_adj)
    
    # Apply discount directly to price (assuming discount is a % off list price)
    # Note: baseline avg_price already includes historical discount.
    # We adjust the price further based on the absolute discount adjustment.
    new_avg_price = new_avg_price * (1 - discount_adj)
    
    sim_revenue = sim_qty * new_avg_price
    
    # 5. Simulate Profit
    # Profit = Revenue - COGS - Ad Spend
    # Estimate COGS from baseline
    cogs = base_revenue - base_profit
    cogs_per_unit = cogs / base_qty if base_qty > 0 else 0
    
    sim_cogs = sim_qty * cogs_per_unit
    sim_profit = sim_revenue - sim_cogs - ad_spend - enterprise_costs
    
    sim_margin = (sim_profit / sim_revenue * 100) if sim_revenue > 0 else 0
    
    explanation = f"Simulating a {price_adj*100:+.1f}% price change, {discount_adj*100:+.1f}% discount change, plus enterprise growth vectors (Ads, Staff, Regions). "
    if enterprise_costs > 0:
        explanation += f"Additional CapEx of ${enterprise_costs:,.0f} factored in. "
    
    if sim_profit > base_profit:
         explanation += "This strategy is **PROFITABLE**. "
         explanation += f"Profit increases by ${(sim_profit - base_profit):,.0f}, driven by "
         if price_adj > 0 and elasticity > -1:
             explanation += "inelastic demand absorbing the price hike."
         elif sim_qty > base_qty:
             explanation += "higher sales volumes offsetting margin impacts."
         else:
             explanation += "improved margins offsetting volume drops."
    else:
         explanation += "This strategy is **UNPROFITABLE**. "
         explanation += f"Profit drops by ${(base_profit - sim_profit):,.0f}, primarily because "
         if sim_qty < base_qty:
             explanation += f"the demand drop ({total_qty_change_pct:+.1f}%) destroys more volume than price increases can make up for."
         else:
             explanation += "the ad spend or heavy discounting erodes margins faster than volume grows."
             
    return {
        "baseline": {
            "revenue": float(base_revenue),
            "profit": float(base_profit),
            "marginPct": float(base_margin),
            "quantity": float(base_qty)
        },
        "simulated": {
            "revenue": float(sim_revenue),
            "profit": float(sim_profit),
            "marginPct": float(sim_margin),
            "quantity": float(sim_qty)
        },
        "deltas": {
            "revenue": float(sim_revenue - base_revenue),
            "profit": float(sim_profit - base_profit),
            "marginPct": float(sim_margin - base_margin),
            "quantity": float(sim_qty - base_qty)
        },
        "explanation": explanation
    }
