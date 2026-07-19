/**
 * insights.js
 * ──────────────────────────────────────────────────
 * Client-side business insight generation.
 * Each function takes live API data and returns a
 * structured 4-part insight object:
 *   { question, finding, action, risk }
 *
 * All values are data-driven — no hard-coded strings.
 */

// ── Number formatting ──────────────────────────────
export const fmt = {
  currency: (v) => {
    if (v == null || isNaN(v)) return '$—';
    if (Math.abs(v) >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
    if (Math.abs(v) >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
    return `$${Number(v).toFixed(0)}`;
  },
  pct: (v) => (v == null || isNaN(v) ? '—%' : `${Number(v).toFixed(1)}%`),
  num: (v) => (v == null || isNaN(v) ? '—' : Number(v).toLocaleString()),
};

// ── Concentration (HHI-style) ──────────────────────
const concentration = (shares) => shares.reduce((s, p) => s + (p / 100) ** 2, 0) * 10000;

// ──────────────────────────────────────────────────
// Revenue Trend Insight
// ──────────────────────────────────────────────────
export const trendInsight = (data) => {
  if (!data || data.length < 2) return null;

  const sorted = [...data].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const latest = sorted[sorted.length - 1];
  const prev   = sorted[sorted.length - 2];
  const momGrowth = prev.revenue > 0
    ? ((latest.revenue - prev.revenue) / prev.revenue) * 100
    : 0;

  const peak = sorted.reduce((m, d) => d.revenue > m.revenue ? d : m);
  const totalRevenue = sorted.reduce((s, d) => s + (d.revenue || 0), 0);
  const peakPct = totalRevenue > 0 ? (peak.revenue / totalRevenue) * 100 : 0;

  const last3 = sorted.slice(-3);
  const consecutiveGrowth = last3.length >= 3 &&
    last3[1].revenue > last3[0].revenue && last3[2].revenue > last3[1].revenue;

  return {
    question: 'Is revenue growing consistently, or driven by isolated seasonal spikes?',
    finding: `Revenue ${momGrowth >= 0 ? 'increased' : 'declined'} ${fmt.pct(Math.abs(momGrowth))} in the latest period (${fmt.currency(latest.revenue)}). Peak period ${peak.date} contributed ${fmt.pct(peakPct)} of total revenue.`,
    action: consecutiveGrowth
      ? 'Three consecutive periods of growth — scale marketing and operations proportionally to sustain momentum.'
      : momGrowth > 0
        ? `Positive but inconsistent. Identify what drove the ${fmt.pct(momGrowth)} uptick and replicate it across all periods.`
        : 'Revenue declining — prioritise root-cause analysis: pricing, demand shift, or market contraction.',
    risk: peakPct > 20
      ? `Seasonal concentration risk: ${peak.date} alone drove ${fmt.pct(peakPct)} of total revenue. High sensitivity to seasonal disruptions.`
      : 'Revenue reasonably distributed across periods — low seasonal concentration risk.',
  };
};

// ──────────────────────────────────────────────────
// Revenue by Region Insight
// ──────────────────────────────────────────────────
export const regionInsight = (data) => {
  if (!data || data.length === 0) return null;

  const sorted = [...data].sort((a, b) => (b.value || 0) - (a.value || 0));
  const top = sorted[0];
  const bottom = sorted[sorted.length - 1];
  const hhi = concentration(sorted.map((d) => d.sharePercent || 0));

  return {
    question: 'Which regions are driving growth, and is there over-dependence on a single region?',
    finding: `${top.name} leads with ${fmt.pct(top.sharePercent)} share (${fmt.currency(top.value)}). ${bottom.name} is the weakest region at ${fmt.pct(bottom.sharePercent)}.`,
    action: `Investigate why ${bottom.name} underperforms. A targeted 10–15% increase in that region's budget could improve portfolio balance.`,
    risk: hhi > 2500
      ? `High concentration index (HHI ${Math.round(hhi)}): ${top.name} dominates. Any regional disruption (logistics, regulation, competition) could impact overall revenue significantly.`
      : `Healthy regional diversification (HHI ${Math.round(hhi)}). Continue expanding into lower-share regions.`,
  };
};

// ──────────────────────────────────────────────────
// Category Performance Insight
// ──────────────────────────────────────────────────
export const categoryInsight = (data) => {
  if (!data || data.length === 0) return null;

  const sorted = [...data].sort((a, b) => (b.total_sales || 0) - (a.total_sales || 0));
  const top = sorted[0];
  const bottom = sorted[sorted.length - 1];
  const totalSales = sorted.reduce((s, d) => s + (d.total_sales || 0), 0);

  // Find highest margin category
  const withMargin = sorted.map((d) => ({
    ...d,
    margin: d.total_sales > 0 ? (d.total_profit / d.total_sales) * 100 : 0,
  }));
  const highMargin = withMargin.reduce((m, d) => d.margin > m.margin ? d : m);

  return {
    question: 'Which product categories deliver the best revenue-to-profit ratio?',
    finding: `${top.category} is the top revenue category (${fmt.currency(top.total_sales)}, ${fmt.pct((top.total_sales / totalSales) * 100)} share). ${highMargin.category} has the highest margin at ${fmt.pct(highMargin.margin)}.`,
    action: `Prioritise ${highMargin.category} in the product mix — highest margin returns most profit per dollar sold. Evaluate whether to reduce focus on ${bottom.category}.`,
    risk: top.category !== highMargin.category
      ? `Revenue leader (${top.category}) is not the margin leader (${highMargin.category}). High volume in a low-margin category compresses overall profitability.`
      : `${top.category} is both revenue and margin leader — low risk. Monitor for market saturation.`,
  };
};

// ──────────────────────────────────────────────────
// Forecast Insight
// ──────────────────────────────────────────────────
export const forecastInsight = (data) => {
  if (!data) return null;

  const { trend, mape, modelUsed, forecastData } = data;
  if (!forecastData || forecastData.length === 0) return null;

  const avgForecast = forecastData.reduce((s, d) => s + d.yhat, 0) / forecastData.length;
  const peakForecast = forecastData.reduce((m, d) => d.yhat > m.yhat ? d : m);
  const confidence = mape != null ? (100 - mape).toFixed(0) : null;

  return {
    question: 'What does the revenue trajectory look like over the next 90 days?',
    finding: `Model: ${modelUsed || 'ML'} predicts a ${trend || 'stable'} trend. Average projected daily revenue: ${fmt.currency(avgForecast)}. Peak forecast: ${fmt.currency(peakForecast.yhat)} on ${peakForecast.ds}. ${confidence ? `Model accuracy: ~${confidence}%.` : ''}`,
    action: trend === 'upward'
      ? 'Forecast signals growth — increase inventory, staffing, and marketing spend proactively ahead of the projected peak.'
      : trend === 'downward'
        ? 'Declining forecast — implement retention campaigns, review pricing, and investigate demand drivers immediately.'
        : 'Stable outlook. Focus on operational efficiency and incremental market expansion.',
    risk: mape != null && mape > 15
      ? `Forecast uncertainty is elevated (MAPE: ${fmt.pct(mape)}). High variance in actual vs predicted — use forecast as directional, not operational, guidance.`
      : `Forecast confidence appears acceptable. Monitor actuals weekly against projections and recalibrate if divergence exceeds 10%.`,
  };
};

// ──────────────────────────────────────────────────
// Discount Impact Insight
// ──────────────────────────────────────────────────
export const discountInsight = (data) => {
  if (!data) return null;

  const { correlationDiscountProfit, interpretation, buckets } = data;
  const corr = correlationDiscountProfit;

  if (!buckets) return null;

  const noBucket = buckets.find((b) => b.discountRange === 'No discount');
  const high = buckets.find((b) => b.discountRange === '50%+');

  return {
    question: 'Do discounts drive volume growth, or do they simply erode profit margins?',
    finding: `Discount–Profit correlation: ${corr != null ? corr.toFixed(2) : '—'}. ${interpretation || ''}${noBucket ? ` Non-discounted orders average ${fmt.currency(noBucket.avg_profit)} profit.` : ''}${high ? ` Deep-discounted (50%+) orders average ${fmt.currency(high.avg_profit)} profit.` : ''}`,
    action: corr != null && corr < -0.2
      ? 'Discounting is destroying margin. Introduce minimum-margin guardrails: no discount if it takes gross margin below 15%.'
      : 'Discounts appear controlled. Formalise a discount approval matrix tied to customer LTV and order size thresholds.',
    risk: corr != null && corr < -0.3
      ? 'Strong negative correlation between discount and profit. Sales team may be over-discounting to hit volume targets at the expense of profitability.'
      : 'Discount impact is moderate. Periodic auditing is sufficient — no immediate structural risk.',
  };
};

// ──────────────────────────────────────────────────
// Customer Segments Insight
// ──────────────────────────────────────────────────
export const segmentInsight = (data) => {
  if (!data) return null;

  const { segments, totalCustomers } = data;
  if (!segments || segments.length === 0) return null;

  const highValue = segments.find((s) => s.segment === 'High Value');
  const oneTime   = segments.find((s) => s.segment === 'One-Time');

  const highValuePct = highValue ? (highValue.customer_count / totalCustomers) * 100 : 0;
  const oneTimePct   = oneTime   ? (oneTime.customer_count / totalCustomers) * 100   : 0;

  return {
    question: 'Who are our most valuable customers, and are we retaining them?',
    finding: `${totalCustomers?.toLocaleString()} total customers. ${highValue ? `High-Value segment (${fmt.pct(highValuePct)} of customers) generates ${fmt.pct(highValue.revenue_share_pct)} of revenue.` : ''} ${oneTime ? `${fmt.pct(oneTimePct)} are one-time buyers — highest churn risk.` : ''}`,
    action: highValuePct < 10
      ? 'High-Value segment is small. Implement a VIP loyalty programme and dedicated account management for top 10% of customers by LTV.'
      : oneTimePct > 40
        ? `${fmt.pct(oneTimePct)} one-time buyers is alarming. Launch a post-purchase email sequence with personalised re-engagement offers within 30 days of first purchase.`
        : 'Segment distribution is healthy. Focus on converting Mid-Value to High-Value through upsell programmes.',
    risk: oneTimePct > 50
      ? `Majority of customers are one-time buyers — acquisition-dependent growth model is unsustainable. Customer retention must become a top priority.`
      : highValue && highValue.revenue_share_pct > 60
        ? `${fmt.pct(highValue.revenue_share_pct)} of revenue concentrated in a small High-Value group. Loss of even a few key accounts would materially impact revenue.`
        : 'Customer concentration risk is moderate. Continue diversifying the customer base.',
  };
};

// ──────────────────────────────────────────────────
// Top Products Insight
// ──────────────────────────────────────────────────
export const productsInsight = (data) => {
  if (!data || data.length === 0) return null;

  const sorted = [...data].sort((a, b) => (b.revenue || 0) - (a.revenue || 0));
  const total = sorted.reduce((s, d) => s + (d.revenue || 0), 0);
  const top3Pct = sorted.slice(0, 3).reduce((s, d) => s + (d.revenue || 0), 0) / total * 100;

  const withMargin = sorted.map((d) => ({
    ...d,
    margin: d.revenue > 0 ? (d.profit / d.revenue) * 100 : 0,
  }));
  const lowMarginTop = withMargin.filter((d, i) => i < 5 && d.margin < 10);

  return {
    question: 'Which products drive the most revenue, and are they profitable enough to prioritise?',
    finding: `Top 3 products account for ${fmt.pct(top3Pct)} of total product revenue. ${sorted[0]?.name || 'Top product'} leads with ${fmt.currency(sorted[0]?.revenue)}.${lowMarginTop.length > 0 ? ` ${lowMarginTop.length} top-5 product(s) have margin below 10%.` : ''}`,
    action: lowMarginTop.length > 0
      ? `Investigate ${lowMarginTop.map((d) => d.name).join(', ')} — high revenue but low margin. Consider repricing or renegotiating supplier costs.`
      : 'Top products are both high-revenue and profitable. Double down on their marketing and distribution reach.',
    risk: top3Pct > 50
      ? `Product concentration risk: top 3 SKUs drive ${fmt.pct(top3Pct)} of revenue. Portfolio vulnerability to product discontinuation or competitive substitution is high.`
      : `Product revenue reasonably distributed. SKU diversification appears healthy.`,
  };
};

// ──────────────────────────────────────────────────
// Regional Performance Insight
// ──────────────────────────────────────────────────
export const regionalPerfInsight = (data) => {
  if (!data || data.length === 0) return null;

  const sorted = [...data].sort((a, b) => (b.total_revenue || 0) - (a.total_revenue || 0));
  const best   = sorted[0];
  const worst  = sorted[sorted.length - 1];
  const gap = best.total_revenue > 0
    ? ((best.total_revenue - worst.total_revenue) / worst.total_revenue) * 100
    : 0;

  return {
    question: 'Which regions are performing above expectations, and where is growth being left on the table?',
    finding: `${best.region} leads with ${fmt.currency(best.total_revenue)} revenue (${fmt.pct(best.revenue_share_pct)} share). ${worst.region} trails with ${fmt.currency(worst.total_revenue)} — a ${fmt.pct(gap)} gap between best and worst.`,
    action: `Conduct a regional capability assessment for ${worst.region}: analyse sales team size, market maturity, and competitive landscape before increasing investment.`,
    risk: gap > 300
      ? `Extreme performance gap between ${best.region} and ${worst.region} (${fmt.pct(gap)}). Geographic concentration creates risk if ${best.region} market conditions change.`
      : 'Regional performance gap is manageable. Standard territory management practices should be sufficient.',
  };
};

// ──────────────────────────────────────────────────
// Pareto / ABC Insight
// ──────────────────────────────────────────────────
export const paretoInsight = (data) => {
  if (!data || data.length === 0) return null;

  const sorted = [...data].sort((a, b) => (b.revenue || b.value || 0) - (a.revenue || a.value || 0));
  const total = sorted.reduce((s, d) => s + (d.revenue || d.value || 0), 0);

  let cumulative = 0;
  let count80 = 0;
  for (const item of sorted) {
    cumulative += (item.revenue || item.value || 0);
    count80++;
    if (cumulative / total >= 0.80) break;
  }

  const pct80 = (count80 / sorted.length) * 100;

  return {
    question: 'Does the Pareto principle apply — do 20% of products drive 80% of revenue?',
    finding: `${count80} products (${fmt.pct(pct80)} of the portfolio) generate 80% of revenue. ${pct80 < 25 ? 'Classic Pareto pattern confirmed.' : 'Revenue is more distributed than a classic 80/20 split.'}`,
    action: pct80 < 25
      ? `Focus 70% of marketing, inventory, and support resources on the top ${count80} products. Implement ABC classification: these are your "A" items.`
      : 'Revenue is distributed across a broader product mix — good portfolio balance. Maintain breadth but optimise the top quartile.',
    risk: pct80 < 15
      ? `Extreme Pareto concentration: fewer than 15% of products drive 80% of revenue. Loss of any of these critical SKUs would be severely disruptive.`
      : 'Pareto concentration within acceptable range. Standard inventory and SKU management controls apply.',
  };
};
