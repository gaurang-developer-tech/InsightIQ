export const KPISkeleton = () => (
  <div className="card p-5">
    <div className="flex items-center justify-between mb-4">
      <div className="h-3 w-20 bg-slate-800 rounded skeleton" />
      <div className="h-6 w-6 bg-slate-800 rounded-full skeleton" />
    </div>
    <div className="h-8 w-32 bg-slate-800 rounded skeleton mb-3" />
    <div className="h-3 w-24 bg-slate-800 rounded skeleton" />
  </div>
);

export const ChartSkeleton = () => (
  <div className="card p-5 h-full flex flex-col">
    <div className="h-4 w-48 bg-slate-800 rounded skeleton mb-2" />
    <div className="h-3 w-32 bg-slate-800 rounded skeleton mb-8" />
    <div className="flex-1 w-full bg-slate-800/50 rounded-lg skeleton min-h-[250px]" />
  </div>
);

export const PageSkeleton = () => (
  <div className="space-y-6">
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => <KPISkeleton key={i} />)}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <ChartSkeleton />
      <ChartSkeleton />
    </div>
  </div>
);
