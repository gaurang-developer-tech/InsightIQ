import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import api from '../lib/api';

const FilterContext = createContext(null);

const defaultFilters = {
  datasetId: '',
  startDate: '',
  endDate: '',
  region: '',
  category: '',
  granularity: 'monthly',
};

export const FilterProvider = ({ children }) => {
  const [filters, setFilters] = useState(defaultFilters);
  const [appliedFilters, setAppliedFilters] = useState(defaultFilters);
  const [defaultDatasetId, setDefaultDatasetId] = useState('');

  // Auto-select the first completed dataset (preferring 1_us_superstore_retail.csv)
  useEffect(() => {
    let active = true;

    const autoSelectDataset = async () => {
      try {
        const res = await api.get('/api/v1/datasets');
        const datasets = res.data?.data?.datasets || [];
        const completed = datasets.filter((d) => d.status === 'COMPLETED');
        if (!active || completed.length === 0) return;

        const preferred =
          completed.find((d) => d.fileName === '1_us_superstore_retail.csv') ||
          completed[0];

        if (!preferred?.id) return;
        setDefaultDatasetId(preferred.id);

        setFilters((prev) => (prev.datasetId ? prev : { ...prev, datasetId: preferred.id }));
        setAppliedFilters((prev) =>
          prev.datasetId ? prev : { ...prev, datasetId: preferred.id }
        );
      } catch {
        // Non-blocking: handled by global interceptor / TopBar
      }
    };

    autoSelectDataset();
    return () => {
      active = false;
    };
  }, []);

  const updateFilter = useCallback((key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const applyFilters = useCallback(() => {
    setAppliedFilters({ ...filters });
  }, [filters]);

  const resetFilters = useCallback(() => {
    const next = { ...defaultFilters, datasetId: defaultDatasetId || filters.datasetId || '' };
    setFilters(next);
    setAppliedFilters(next);
  }, [defaultDatasetId, filters.datasetId]);

  const buildQuery = useCallback(
    (overrides = {}) => {
      const params = { ...appliedFilters, ...overrides };
      const q = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v) q.set(k, v);
      });
      return q.toString() ? `?${q.toString()}` : '';
    },
    [appliedFilters]
  );

  return (
    <FilterContext.Provider
      value={{
        filters,
        appliedFilters,
        updateFilter,
        applyFilters,
        resetFilters,
        buildQuery,
      }}
    >
      {children}
    </FilterContext.Provider>
  );
};

export const useFilters = () => {
  const ctx = useContext(FilterContext);
  if (!ctx) throw new Error('useFilters must be inside <FilterProvider>');
  return ctx;
};
