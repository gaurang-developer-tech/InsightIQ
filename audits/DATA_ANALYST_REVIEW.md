# Data Analyst Interview Review

**Reviewer Persona:** Staff Data Analyst at Microsoft / Deloitte
**Goal:** Evaluate if this project proves the candidate is hireable for a Senior Data Analyst or Analytics Engineer role.

## 1. What analytical skills does this project demonstrate?
- **Variance Analysis:** The ability to decompose changes in revenue/profit to isolate root causes (e.g., identifying that a specific region's discount strategy destroyed margins).
- **Executive Storytelling:** Translating complex data into actionable, plain-English business narratives rather than just dumping charts onto a dashboard.
- **Scenario Modeling (What-If):** Proves the candidate understands that analytics is about *future decisions*, not just past reporting.

## 2. What SQL skills are demonstrated?
- **Advanced Aggregations:** Window functions (`LAG`, `OVER`, `PARTITION BY`), CTEs (Common Table Expressions), and complex `JOIN` logic are clearly mapped in the Case Studies.
- **Data Engineering:** Understanding how to extract from an unstructured source (CSV), load it into a structured relational database (Postgres), and transform it for BI consumption.

## 3. What statistics/ML knowledge is demonstrated?
- **Time Series Forecasting:** Selecting Prophet or Random Forest based on error metrics (MAPE, RMSE, R²).
- **Statistical Significance:** Using Correlation Matrices (Pearson's *r*) to prove that a relationship (e.g., Discounts vs Profit) is statistically valid before making a recommendation.
- **Explainable AI:** The candidate proves they don't treat ML as a "black box" by explicitly surfacing confidence intervals and error metrics to the end-user.

## 4. What business knowledge is demonstrated?
- **Unit Economics:** The platform actively monitors Customer Acquisition Cost (CAC), Gross Margin, and Price Elasticity of Demand.
- **Incentive Alignment:** The candidate understands that sales teams might sacrifice company margin to hit revenue quotas if incentives are misaligned (highlighted in the Discount Analysis case study).

## 5. What questions would I ask in an interview based on this?
1. *"You chose Prophet for time series forecasting. How did you handle massive, anomalous outliers like Black Friday sales in your training data?"*
2. *"If the correlation between marketing spend and revenue is high, does that prove marketing caused the revenue? How would you prove causation?"*
3. *"Walk me through how you calculated the Price Elasticity of Demand in your Scenario Simulator."*

## 6. Where is the project weak?
- **Lack of Cohort Analysis:** There is no visualization showing customer retention over time (e.g., a standard triangle cohort retention chart).
- **A/B Testing Framework:** The platform lacks a module for analyzing the results of randomized controlled trials (A/B tests), which is a core duty of a modern Data Analyst.

## 7. How can the project become more impressive?
- Integrate an **A/B Test Calculator** that takes sample sizes and conversion rates and outputs statistical significance (p-values) to help product managers declare test winners.
