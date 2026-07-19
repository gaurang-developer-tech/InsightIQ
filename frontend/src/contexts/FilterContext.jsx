import { createContext, useContext, useState, useCallback } from 'react';

const FilterContext = createContext(null);

const defaultFilters = {
  datasetId:   '',
  startDate:   '',
  endDate:     '',
  region:      '',
  category:    '',
  granularity: 'monthly',
};

export const FilterProvider = ({ children }) => {
  const [filters, setFilters] = useState(defaultFilters);
  const [appliedFilters, setAppliedFilters] = useState(defaultFilters);

  const updateFilter = useCallback((key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const applyFilters = useCallback(() => {
    setAppliedFilters({ ...filters });
  }, [filters]);

  const resetFilters = useCallback(() => {
    setFilters(defaultFilters);
    setAppliedFilters(defaultFilters);
  }, []);

  // Build query string for API calls
  const buildQuery = useCallback((overrides = {}) => {
    const params = { ...appliedFilters, ...overrides };
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) q.set(k, v);
    });
    return q.toString() ? `?${q.toString()}` : '';
  }, [appliedFilters]);

  return (
    <FilterContext.Provider value={{
      filters,
      appliedFilters,
      updateFilter,
      applyFilters,
      resetFilters,
      buildQuery,
    }}>
      {children}
    </FilterContext.Provider>
  );
};

export const useFilters = () => {
  const ctx = useContext(FilterContext);
  if (!ctx) throw new Error('useFilters must be inside <FilterProvider>');
  return ctx;
};
