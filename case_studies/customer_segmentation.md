# Case Study: Customer Segmentation & Retention

## Business Problem
A subscription-based e-commerce platform was experiencing a rising churn rate. The marketing team was applying the same retention strategies to all users, resulting in high Customer Acquisition Cost (CAC) and inefficient retention spend.

## Dataset Used
- **Source**: CRM Database
- **Size**: 850k active customer profiles
- **Granularity**: Recency, Frequency, Monetary (RFM) scores, churn indicators, and demographic data.

## SQL Analysis
```sql
WITH RFM_Calc AS (
  SELECT 
    customer_id,
    MAX(date) as last_purchase_date,
    COUNT(id) as frequency,
    SUM(amount) as monetary_value
  FROM sales_data
  GROUP BY customer_id
)
SELECT 
  NTILE(4) OVER (ORDER BY monetary_value DESC) as value_quartile,
  AVG(frequency) as avg_orders,
  COUNT(customer_id) as customer_count
FROM RFM_Calc
GROUP BY 1;
```

## Key Findings & Visualizations
The InsightIQ platform automatically generated a Customer Segmentation matrix.
* **Finding 1:** 65% of the company’s profit came from the top 15% of customers ("Whales"). 
* **Finding 2:** The marketing team was spending heavily on retaining "Bargain Hunters" (bottom 25%) who only purchased during deep discount events and had negative lifetime value (LTV).

## Recommendations
1. **[CRITICAL]** Immediately halt retention marketing spend on the bottom quartile of customers.
2. **[HIGH]** Launch a VIP Loyalty Program specifically targeting the top 15% of high-LTV customers, offering early access rather than discounts.

## Expected Financial Impact
Eliminating unprofitable retention spend reduces marketing OPEX by $300k/year. The VIP program is projected to increase top-tier retention by 8%, protecting over **$2.1M in annual recurring revenue**.

## Lessons Learned
- **Not all customers are equal:** Treating all customers with the same retention strategy destroys margin. Focus investment on high-LTV segments.
