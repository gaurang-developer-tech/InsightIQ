# Case Study: Reversing Retail Profit Decline Using Variance Analysis

## Business Problem
A mid-sized consumer electronics retailer experienced a **12% drop in overall profit margins** over a single fiscal quarter, despite stable top-line revenue. Executive leadership required immediate identification of the root cause and an actionable strategy to restore profitability before the upcoming holiday season.

## Dataset Used
- **Source**: Enterprise Data Warehouse (PostgreSQL)
- **Size**: 2.4M transaction records (trailing 12 months)
- **Granularity**: Line-item level sales data including unit cost, list price, discount applied, and regional metadata.

## SQL Analysis
To isolate the margin compression, the following variance analysis was executed:

```sql
WITH MonthlyMargins AS (
  SELECT 
    product_category,
    region,
    DATE_TRUNC('month', date) AS sales_month,
    SUM(profit) / SUM(amount) AS margin_pct,
    AVG(discount) AS avg_discount
  FROM sales_data
  WHERE date >= CURRENT_DATE - INTERVAL '6 months'
  GROUP BY 1, 2, 3
)
SELECT 
  product_category,
  region,
  margin_pct,
  avg_discount
FROM MonthlyMargins
ORDER BY margin_pct ASC
LIMIT 10;
```

## Key Findings & Visualizations
The analysis revealed a drastic negative correlation (r = -0.82) between discount depth and profit margins exclusively within the **West Region's "Home Appliances" category**.
* **Finding 1:** Regional sales managers in the West were aggressively discounting premium appliances by an average of 24% to hit quarterly volume quotas.
* **Finding 2:** Because these items have inherently high COGS, discounts above 15% completely wiped out the profit margin, rendering the sales unprofitable.

## Recommendations
Using the InsightIQ Action Center, the AI generated the following recommendations:
1. **[CRITICAL]** Cap maximum allowable discounts for Home Appliances in the West Region to 15%.
2. **[HIGH]** Transition regional sales incentives from volume-based (Gross Revenue) to margin-based (Net Profit).

## Expected Financial Impact
By simulating these changes using the InsightIQ What-If Scenario Engine, restricting discounts to 15% reduces sales volume by an estimated 4.2% but increases net profit by **$850,000 annually**, lifting the overall regional margin from 4% back to a healthy 18%.

## Lessons Learned
- **Volume ≠ Value:** Hitting revenue quotas through aggressive discounting can destroy business value if unit economics aren't strictly monitored.
- **Automated Anomaly Detection:** By implementing an automated variance detector in the ETL pipeline, margin erosion can be caught in days rather than waiting for quarterly executive reviews.
