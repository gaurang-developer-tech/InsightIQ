const ACRONYMS = new Set(['pct', 'aov', 'ltv', 'mrr', 'arr', 'sku', 'roi', 'id', 'ai', 'sql']);

const LABEL_OVERRIDES = {
  high_value_threshold: 'High-Value Threshold',
  top_region_share_pct: 'Top Region Share',
  current_margin_pct: 'Current Margin',
  discount_profit_correlation: 'Discount-Profit Correlation',
  lowest_margin_category: 'Lowest-Margin Category',
  Impacted_Factor: 'Impacted Factor',
  Specific_Entity: 'Specific Entity',
  Revenue_Impact: 'Revenue Impact',
};

/**
 * Convert snake_case / camelCase evidence keys into readable Title Case labels.
 */
export function formatEvidenceLabel(key) {
  if (!key) return '';
  if (LABEL_OVERRIDES[key]) return LABEL_OVERRIDES[key];

  // Strip trailing _pct so "top_region_share_pct" becomes "Top Region Share"
  const cleaned = String(key)
    .replace(/_pct$/i, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();

  return cleaned
    .split(/\s+/)
    .map((word) => {
      const lower = word.toLowerCase();
      if (ACRONYMS.has(lower)) return lower.toUpperCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

/**
 * Format an evidence value based on its key name and data type.
 */
export function formatEvidenceValue(key, value) {
  if (value === null || value === undefined || value === '') return 'N/A';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  if (typeof value === 'object') {
    if (Array.isArray(value)) return value.join(', ');
    return Object.entries(value)
      .map(([k, v]) => `${formatEvidenceLabel(k)}: ${formatEvidenceValue(k, v)}`)
      .join(' · ');
  }

  const lowerKey = String(key || '').toLowerCase();
  const strVal = String(value).trim();

  // Preserve pre-formatted strings like "$12,340" or "14.2%"
  if (typeof value === 'string' && (/^[$€£]/.test(strVal) || /%$/.test(strVal))) {
    return strVal;
  }

  const num = typeof value === 'number' ? value : Number(strVal);
  const isNumeric = strVal !== '' && !Number.isNaN(num) && Number.isFinite(num);

  if (!isNumeric) return strVal;

  if (/(correlation|corr|score)/.test(lowerKey)) {
    return num.toFixed(2);
  }

  if (/(pct|rate|margin|share)/.test(lowerKey)) {
    const formatted = Number.isInteger(num) ? num.toString() : num.toFixed(2).replace(/\.?0+$/, '');
    return `${formatted}%`;
  }

  if (/(threshold|revenue|profit|impact|spend|sales|value|aov|ltv|mrr)/.test(lowerKey)) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(num);
  }

  return num.toLocaleString('en-US', {
    maximumFractionDigits: Number.isInteger(num) ? 0 : 2,
  });
}

/**
 * Return formatted [{ key, label, value }] entries for rendering pills/cards.
 */
export function formatEvidenceEntries(evidence) {
  if (!evidence || typeof evidence !== 'object') return [];
  return Object.entries(evidence).map(([key, rawValue]) => ({
    key,
    label: formatEvidenceLabel(key),
    value: formatEvidenceValue(key, rawValue),
  }));
}

/**
 * Produce a concise 1-sentence plain-English summary for an evidence payload.
 */
export function summarizeEvidence(evidence) {
  if (!evidence || typeof evidence !== 'object') return '';

  if (evidence.top_region && evidence.top_region_share_pct != null) {
    const share = formatEvidenceValue('top_region_share_pct', evidence.top_region_share_pct);
    const productClause = evidence.hero_product ? `, led by ${evidence.hero_product}` : '';
    return `${evidence.top_region} generates ${share} of portfolio revenue${productClause}.`;
  }

  if (evidence.lowest_margin_category || evidence.discount_profit_correlation != null) {
    const cat = evidence.lowest_margin_category || 'This category';
    const marginTxt =
      evidence.current_margin_pct != null
        ? ` at a ${formatEvidenceValue('current_margin_pct', evidence.current_margin_pct)} margin`
        : '';
    const corrTxt =
      evidence.discount_profit_correlation != null
        ? ` with a ${formatEvidenceValue('discount_profit_correlation', evidence.discount_profit_correlation)} discount-to-profit correlation`
        : '';
    return `${cat} is operating${marginTxt}${corrTxt}.`;
  }

  if (evidence.total_customers != null && evidence.high_value_threshold != null) {
    const count = formatEvidenceValue('total_customers', evidence.total_customers);
    const threshold = formatEvidenceValue('high_value_threshold', evidence.high_value_threshold);
    return `Customer segmentation across ${count} accounts places high-value buyers at ${threshold}+ total spend.`;
  }

  if (evidence.factor && evidence.entity) {
    const valTxt =
      evidence.value != null
        ? ` (${formatEvidenceValue('revenue', evidence.value)} revenue exposure)`
        : '';
    return `Variance analysis flagged ${evidence.entity} under ${evidence.factor}${valTxt}.`;
  }

  const entries = formatEvidenceEntries(evidence);
  if (entries.length === 0) return '';
  const highlights = entries
    .slice(0, 3)
    .map((e) => `${e.label}: ${e.value}`)
    .join(', ');
  return `Supporting telemetry indicates ${highlights}.`;
}
