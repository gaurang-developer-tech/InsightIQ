# Case Study: Regional Sales Optimization

## Business Problem
A global distributor noticed plateauing sales in the European market. Executives needed to know whether to aggressively expand marketing efforts, alter product mix, or reduce footprint in underperforming countries to optimize capital allocation.

## Dataset Used
- **Source**: ERP System Extracts (Excel)
- **Size**: 1.2M historical records spanning 3 years
- **Granularity**: Country and city-level sales, marketing spend by region, and product-category mix.

## SQL Analysis
```sql
SELECT 
  country,
  SUM(amount) as total_revenue,
  SUM(marketing_spend) as total_cac,
  SUM(amount) / NULLIF(SUM(marketing_spend), 0) as roi_multiplier
FROM regional_sales
WHERE region = 'Europe'
GROUP BY country
ORDER BY roi_multiplier DESC;
```

## Key Findings & Visualizations
Using the InsightIQ Correlation Matrix, it became evident that marketing spend had a high correlation with revenue in Northern Europe (r=0.88), but almost zero correlation in Southern Europe (r=0.12). 
* **Finding 1:** Southern European markets were saturated; additional marketing spend was yielding diminishing returns.
* **Finding 2:** Emerging markets in Eastern Europe showed the highest ROI multiplier, but received only 5% of the overall marketing budget.

## Recommendations
1. **[HIGH]** Reallocate 30% of the Southern European marketing budget into Eastern European emerging markets.
2. **[MEDIUM]** Localize product offerings in Southern Europe rather than relying on top-of-funnel marketing spend.

## Expected Financial Impact
Reallocating $1.2M in marketing spend to high-ROI regions is projected to generate an additional **$4.5M in topline revenue** over the next fiscal year without increasing the total marketing budget.

## Lessons Learned
- **Granular ROI Tracking:** Regional averages obscure localized performance. Marketing efficiency must be measured at the country or city level.
