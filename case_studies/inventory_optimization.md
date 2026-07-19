# Case Study: Inventory Optimization via Predictive Modeling

## Business Problem
A retail chain suffered from frequent stockouts of high-demand items during peak seasons, alongside a massive accumulation of unsold dead stock. They needed a data-driven approach to optimize inventory purchasing.

## Dataset Used
- **Source**: Supply Chain Logistics & POS Data
- **Size**: 3.5M records
- **Granularity**: Daily SKU-level inventory counts and sales volume.

## SQL Analysis
```sql
SELECT 
  product_id,
  AVG(daily_sales) as avg_velocity,
  MAX(lead_time_days) as max_lead_time,
  current_stock_level
FROM inventory_log
GROUP BY product_id
HAVING current_stock_level < (AVG(daily_sales) * MAX(lead_time_days));
```

## Key Findings & Visualizations
Using InsightIQ's Model Tournament, the AI deployed the Prophet model to forecast SKU demand.
* **Finding 1:** Historical data showed massive seasonal spikes that a simple Moving Average failed to predict. Prophet identified a recurring 3-week lag in supply chain deliveries leading up to major holidays.
* **Finding 2:** 22% of capital was tied up in slow-moving C-class inventory, preventing agile purchasing of fast-moving A-class inventory.

## Recommendations
1. **[CRITICAL]** Implement an automated reorder point system utilizing the Prophet model's 90-day demand forecast.
2. **[MEDIUM]** Liquidate C-class inventory at a 40% discount to free up working capital.

## Expected Financial Impact
Reducing dead stock clears $1.5M in capital. Preventing stockouts on top-tier items using predictive modeling captures an estimated **$2.2M in missed revenue opportunities** annually.

## Lessons Learned
- **Predictive > Reactive:** Relying on past averages fails during highly seasonal demand. Advanced ML models are required to handle complex seasonal supply chains.
