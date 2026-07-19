import { useState, useEffect, useCallback } from 'react';
import api from '../lib/api';
import { useFilters } from '../contexts/FilterContext';

// ─────────────────────────────────────────────────────
// Base hook factory
// ─────────────────────────────────────────────────────
const useApiData = (endpoint, deps = []) => {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(endpoint);
      setData(res.data?.data ?? res.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => { fetch(); }, [fetch, ...deps]);

  return { data, loading, error, refetch: fetch };
};

// ─────────────────────────────────────────────────────
// KPI Metrics
// ─────────────────────────────────────────────────────
export const useKPI = () => {
  const { buildQuery, appliedFilters } = useFilters();
  return useApiData(`/api/v1/analytics/kpi${buildQuery()}`, [appliedFilters]);
};

// ─────────────────────────────────────────────────────
// Revenue by Region
// ─────────────────────────────────────────────────────
export const useRevenue = () => {
  const { buildQuery, appliedFilters } = useFilters();
  return useApiData(`/api/v1/analytics/revenue${buildQuery()}`, [appliedFilters]);
};

// ─────────────────────────────────────────────────────
// Revenue Trends
// ─────────────────────────────────────────────────────
export const useTrends = () => {
  const { buildQuery, appliedFilters } = useFilters();
  return useApiData(`/api/v1/analytics/trends${buildQuery()}`, [appliedFilters]);
};

// ─────────────────────────────────────────────────────
// Category / Product Sales
// ─────────────────────────────────────────────────────
export const useCategories = () => {
  const { buildQuery, appliedFilters } = useFilters();
  return useApiData(`/api/v1/analytics/products${buildQuery()}`, [appliedFilters]);
};

// ─────────────────────────────────────────────────────
// Top Products
// ─────────────────────────────────────────────────────
export const useTopProducts = (limit = 10) => {
  const { buildQuery, appliedFilters } = useFilters();
  return useApiData(`/api/v1/analytics/top-products${buildQuery({ limit })}`, [appliedFilters, limit]);
};

// ─────────────────────────────────────────────────────
// System Metrics
// ─────────────────────────────────────────────────────
export const useSystemMetrics = () => {
  return useApiData('/api/v1/analytics/metrics');
};

// ─────────────────────────────────────────────────────
// Forecast
// ─────────────────────────────────────────────────────
export const useForecast = (horizon = 90) => {
  const { appliedFilters } = useFilters();
  const datasetId = appliedFilters.datasetId;
  const qs = new URLSearchParams({ horizon, ...(datasetId ? { datasetId } : {}) });
  return useApiData(`/api/v1/analytics/forecast?${qs}`, [appliedFilters, horizon]);
};

// ─────────────────────────────────────────────────────
// Correlation Matrix
// ─────────────────────────────────────────────────────
export const useCorrelation = () => {
  const { appliedFilters } = useFilters();
  const qs = appliedFilters.datasetId ? `?datasetId=${appliedFilters.datasetId}` : '';
  return useApiData(`/api/v1/analytics/correlation${qs}`, [appliedFilters]);
};

// ─────────────────────────────────────────────────────
// Customer Segments
// ─────────────────────────────────────────────────────
export const useSegments = () => {
  const { appliedFilters } = useFilters();
  const qs = appliedFilters.datasetId ? `?datasetId=${appliedFilters.datasetId}` : '';
  return useApiData(`/api/v1/analytics/segments${qs}`, [appliedFilters]);
};

// ─────────────────────────────────────────────────────
// Column Stats
// ─────────────────────────────────────────────────────
export const useColumnStats = () => {
  const { appliedFilters } = useFilters();
  const qs = appliedFilters.datasetId ? `?datasetId=${appliedFilters.datasetId}` : '';
  return useApiData(`/api/v1/analytics/columns${qs}`, [appliedFilters]);
};

// ─────────────────────────────────────────────────────
// Business Insights (per dataset)
// ─────────────────────────────────────────────────────
export const useInsights = (datasetId) => {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);

  const fetch = useCallback(async () => {
    if (!datasetId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/api/v1/insights/${datasetId}`);
      setData(res.data?.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [datasetId]);

  useEffect(() => { fetch(); }, [fetch]);

  return { data, loading, error, refetch: fetch };
};

// ─────────────────────────────────────────────────────
// Datasets list
// ─────────────────────────────────────────────────────
export const useDatasets = () => {
  return useApiData('/api/v1/datasets');
};
