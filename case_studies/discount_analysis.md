# Case Study: Discount Analysis & Cannibalization

## Business Problem
A B2B software vendor heavily utilized end-of-month discounting to close deals. However, gross margins were deteriorating, and executives suspected that sales teams were discounting unnecessarily to clients who would have paid full price.

## Dataset Used
- **Source**: Salesforce CRM
- **Size**: 120k closed-won and closed-lost opportunities
- **Granularity**: Opportunity level, including close date, discount percentage, and sales rep ID.

## SQL Analysis
```sql
SELECT 
  sales_rep_id,
  AVG(discount_pct) as avg_discount,
  SUM(amount) as total_booked,
  COUNT(CASE WHEN EXTRACT(DAY FROM close_date) >= 25 THEN 1 END) / COUNT(*)::FLOAT as eom_close_ratio
FROM sales_opportunities
WHERE stage = 'Closed Won'
GROUP BY sales_rep_id
ORDER BY avg_discount DESC;
```

## Key Findings & Visualizations
InsightIQ's What-If Simulator and Correlation matrix highlighted a severe misalignment in sales incentives.
* **Finding 1:** 70% of all deals closed in the final 5 days of the month, with an average discount of 22%.
* **Finding 2:** The "win rate" did not statistically improve when discounts exceeded 10%. Sales reps were giving away margin without increasing the probability of closing the deal.

## Recommendations
1. **[CRITICAL]** Implement a hard stop on discounts over 10% without VP-level approval.
2. **[HIGH]** Restructure commissions so that reps are paid a higher percentage on full-price deals, penalizing heavy discounting.

## Expected Financial Impact
By restricting unnecessary discounting, average deal size increases by 12%. Over a portfolio of $50M in annual recurring revenue, this preserves **$6M in pure gross margin**.

## Lessons Learned
- **Behavior Follows Incentives:** If sales teams are compensated purely on revenue closed, they will sacrifice company margin to guarantee their commission. Incentives must align with company profitability.
