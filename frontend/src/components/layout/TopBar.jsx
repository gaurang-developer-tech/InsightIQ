import { useState } from 'react';
import { Calendar, Filter, RotateCcw, ChevronDown, Database, Loader2, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useFilters } from '../../contexts/FilterContext';
import { useDatasets } from '../../hooks/useAnalytics';

const REGIONS = ['West', 'East', 'Central', 'South', 'North', 'Africa', 'Asia Pacific', 'Canada', 'Caribbean', 'Central Asia', 'EMEA', 'Europe', 'LATAM', 'Middle East', 'Oceania'];
const CATEGORIES = ['Technology', 'Furniture', 'Office Supplies'];
const GRANULARITIES = [
  { value: 'daily',    label: 'D' },
  { value: 'monthly',  label: 'M' },
  { value: 'yearly',   label: 'Y' },
];

const Select = ({ value, onChange, options, placeholder, icon: Icon }) => (
  <div className="relative">
    {Icon && <Icon size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none z-10" />}
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`appearance-none bg-slate-800 border border-slate-700 rounded-lg text-sm text-slate-300
        pr-7 py-2 focus:outline-none focus:border-blue-500 transition-colors
        ${Icon ? 'pl-8' : 'pl-3'}`}
    >
      <option value="">{placeholder}</option>
      {options.map((opt) => (
        <option key={opt.value ?? opt} value={opt.value ?? opt} disabled={opt.disabled}>
          {opt.label ?? opt}
        </option>
      ))}
    </select>
    <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
  </div>
);

export default function TopBar({ title, subtitle }) {
  const { filters, updateFilter, applyFilters, resetFilters } = useFilters();
  const { data: datasetsData } = useDatasets();
  const datasets = datasetsData?.datasets || [];

  const selectedDataset = datasets.find(d => d.id === filters.datasetId);
  const dateColumn = selectedDataset?.dataProfile?.profileData?.columns?.find?.(c => c.dtype === 'datetime') 
    || selectedDataset?.dataProfile?.profileData?.columns?.date;
  const minDate = dateColumn?.minVal ? dateColumn.minVal.split(' ')[0] : undefined;
  const maxDate = dateColumn?.maxVal ? dateColumn.maxVal.split(' ')[0] : undefined;
  const displayStartDate = filters.startDate || minDate || '';
  const displayEndDate = filters.endDate || maxDate || '';

  const [isApplying, setIsApplying] = useState(false);
  const [justApplied, setJustApplied] = useState(false);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  const handleApplyClick = async () => {
    setIsApplying(true);
    // Give user feedback by simulating a short delay
    await new Promise(resolve => setTimeout(resolve, 600));
    applyFilters();
    setIsApplying(false);
    setJustApplied(true);
    toast.success('Filters applied');
    
    setTimeout(() => {
      setJustApplied(false);
    }, 2000);
  };

  return (
    <header className="shrink-0 min-h-[4rem] py-3 border-b border-slate-800 flex flex-col lg:flex-row items-start lg:items-center justify-between px-4 md:px-6 gap-3 w-full"
      style={{ background: 'var(--bg-card)' }}>
      
      {/* Page title & Mobile Toggle */}
      <div className="flex items-center justify-between w-full lg:w-auto min-w-0">
        <div className="min-w-0">
          <h1 className="text-sm font-semibold text-white truncate">{title}</h1>
          {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
        </div>
        <button 
          type="button"
          onClick={() => setIsMobileFiltersOpen(!isMobileFiltersOpen)}
          className="lg:hidden p-2 text-slate-400 hover:text-white bg-slate-800 rounded-lg border border-slate-700"
          aria-label="Toggle filters"
        >
          <Filter size={16} />
        </button>
      </div>

      {/* Filters */}
      <div className={`${isMobileFiltersOpen ? 'flex' : 'hidden'} lg:flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto lg:justify-end`}>

        {/* Dataset */}
        {datasets.length > 0 && (
          <Select
            value={filters.datasetId}
            onChange={(v) => updateFilter('datasetId', v)}
            options={datasets.map((d) => ({
              value: d.id,
              label: d.status === 'COMPLETED' ? d.name : `${d.name} (${d.status.toLowerCase()})`,
              disabled: d.status !== 'COMPLETED',
            }))}
            placeholder="Select dataset"
            icon={Database}
          />
        )}

        {/* Date range */}
        <div className="flex items-center gap-1.5">
          <div className="relative">
            <Calendar size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white pointer-events-none z-10" />
            <input
              type="date"
              value={displayStartDate}
              min={minDate}
              max={maxDate}
              onChange={(e) => updateFilter('startDate', e.target.value)}
              className="appearance-none bg-slate-800 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-blue-500 transition-colors w-full md:w-36 [color-scheme:dark]"
            />
          </div>
          <span className="text-slate-600 text-xs">–</span>
          <div className="relative">
            <Calendar size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white pointer-events-none z-10 md:hidden" />
            <input
              type="date"
              value={displayEndDate}
              min={minDate}
              max={maxDate}
              onChange={(e) => updateFilter('endDate', e.target.value)}
              className="appearance-none bg-slate-800 border border-slate-700 rounded-lg pl-8 md:pl-3 pr-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-blue-500 transition-colors w-full md:w-36 [color-scheme:dark]"
            />
          </div>
        </div>

        {/* Region */}
        <Select
          value={filters.region}
          onChange={(v) => updateFilter('region', v)}
          options={REGIONS}
          placeholder="All regions"
          icon={Filter}
        />

        {/* Granularity */}
        <div className="flex items-center bg-slate-800 border border-slate-700 rounded-lg overflow-hidden w-full md:w-auto">
          {GRANULARITIES.map((g) => (
            <button
              key={g.value}
              onClick={() => updateFilter('granularity', g.value)}
              className={`flex-1 md:flex-none px-3 py-2 text-xs font-semibold transition-all ${
                filters.granularity === g.value
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        {/* Apply */}
        <button
          onClick={handleApplyClick}
          disabled={isApplying}
          className={`flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${
            isApplying
              ? 'bg-blue-800 text-blue-200 cursor-wait'
              : justApplied
                ? 'bg-emerald-600 text-white'
                : 'bg-blue-600 hover:bg-blue-500 text-white'
          }`}
        >
          {isApplying ? (
            <><Loader2 size={14} className="animate-spin" /> Applying...</>
          ) : justApplied ? (
            <><CheckCircle2 size={14} /> Applied</>
          ) : (
            'Apply'
          )}
        </button>

        {/* Reset */}
        <button
          onClick={resetFilters}
          className="p-2 text-slate-500 hover:text-slate-300 hover:bg-slate-800 rounded-lg transition-colors"
          title="Reset filters"
        >
          <RotateCcw size={14} />
        </button>
      </div>
    </header>
  );
}
