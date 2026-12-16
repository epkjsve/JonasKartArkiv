import React, { useMemo, useState } from 'react';
import { Award, RotateCcw, Search, Trash2, X } from 'lucide-react';
import type { DashboardStats, OrienteeringRace, RaceFilters } from '../types/race';
import { formatPositionLabel, isPodiumPosition, type StoredMeta } from '../utils/raceParser';

interface DashboardSidebarProps {
  allRaces: OrienteeringRace[];
  filteredRaces: OrienteeringRace[];
  stats: DashboardStats;
  filters: RaceFilters;
  selectedRaceId: string | null;
  meta: StoredMeta | null;
  onFiltersChange: (next: RaceFilters) => void;
  onResetFilters: () => void;
  onSelectRace: (raceId: string) => void;
  onClearData: () => void;
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  allRaces,
  filteredRaces,
  stats,
  filters,
  selectedRaceId,
  meta,
  onFiltersChange,
  onResetFilters,
  onSelectRace,
  onClearData,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  const organiserOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const race of allRaces) {
      counts.set(race.organiser, (counts.get(race.organiser) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0], 'sv'));
  }, [allRaces]);

  const yearOptions = useMemo(() => {
    const counts = new Map<number, number>();
    for (const race of allRaces) {
      if (race.year !== null) {
        counts.set(race.year, (counts.get(race.year) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[0] - a[0]);
  }, [allRaces]);

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.organiser !== '' ||
    filters.year !== '' ||
    filters.podiumOnly;

  return (
    <aside className="flex flex-col w-full md:w-[360px] lg:w-[390px] shrink-0 border-r border-slate-200 bg-white h-full overflow-hidden">
      {/* Statistics Section */}
      <section className="px-4 py-4 border-b border-slate-200 shrink-0" aria-label="Statistik">
        <div className="flex items-baseline justify-between mb-3">
          <h1 className="text-sm font-semibold text-slate-900">Statistik</h1>
          {hasActiveFilters && allRaces.length > 0 && (
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {filteredRaces.length} / {allRaces.length} lopp
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 divide-x divide-slate-200">
          <div className="pr-3">
            <p className="text-[11px] font-medium text-slate-500 leading-tight">
              Totalt antal lopp
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums tracking-tight text-slate-900">
              {stats.totalRaces}
            </p>
          </div>

          <div className="px-3">
            <p className="text-[11px] font-medium text-slate-500 leading-tight">
              Pallplatser (1–3)
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums tracking-tight text-amber-700">
              {stats.podiumCount}
            </p>
          </div>

          <div className="pl-3">
            <p className="text-[11px] font-medium text-slate-500 leading-tight">
              Aktiva säsonger
            </p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <p className="text-2xl font-bold font-mono tabular-nums tracking-tight text-slate-900">
                {stats.activeSeasonsCount}
              </p>
              {stats.seasonSpan && (
                <span className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
                  {stats.seasonSpan}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Filter Controls */}
      <section className="px-4 py-3.5 border-b border-slate-200 bg-slate-50/70 shrink-0 space-y-2.5" aria-label="Filter">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-700">Filtrera lopp</h2>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:text-orange-700 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Återställ</span>
            </button>
          )}
        </div>

        {/* Search by race name */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
            placeholder="Sök på loppnamn..."
            aria-label="Sök på loppnamn"
            className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-8 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/15"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onFiltersChange({ ...filters, search: '' })}
              aria-label="Rensa sökning"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Organiser & Season Year */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-organiser" className="sr-only">
              Arrangörsklubb
            </label>
            <select
              id="filter-organiser"
              value={filters.organiser}
              onChange={(e) => onFiltersChange({ ...filters, organiser: e.target.value })}
              disabled={allRaces.length === 0}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/15 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">Alla arrangörer</option>
              {organiserOptions.map(([club, count]) => (
                <option key={club} value={club}>
                  {club} ({count})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-year" className="sr-only">
              Säsongsår
            </label>
            <select
              id="filter-year"
              value={filters.year}
              onChange={(e) => onFiltersChange({ ...filters, year: e.target.value })}
              disabled={allRaces.length === 0}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 font-mono tabular-nums focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/15 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">Alla säsonger</option>
              {yearOptions.map(([year, count]) => (
                <option key={year} value={String(year)}>
                  {year} ({count})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Podium filter toggle */}
        <label className="inline-flex items-center gap-2 pt-0.5 text-xs text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={filters.podiumOnly}
            onChange={(e) => onFiltersChange({ ...filters, podiumOnly: e.target.checked })}
            disabled={allRaces.length === 0}
            className="h-3.5 w-3.5 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
          />
          <Award className="h-3.5 w-3.5 text-amber-600" />
          <span>Visa endast pallplatser (1–3)</span>
        </label>
      </section>

      {/* Race List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {allRaces.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">Ingen loppdata laddad</p>
            <p className="mt-1 text-xs text-slate-500">
              Importera <span className="font-mono">jonas_alla_lopp.json</span> för att bläddra bland dina lopp.
            </p>
          </div>
        ) : filteredRaces.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">Inga träffar</p>
            <p className="mt-1 text-xs text-slate-500">
              Prova att ändra sökord eller återställ filtren.
            </p>
          </div>
        ) : (
          filteredRaces.map((race) => {
            const podium = isPodiumPosition(race.position);
            const isSelected = race.id === selectedRaceId;

            return (
              <button
                key={race.id}
                type="button"
                onClick={() => onSelectRace(race.id)}
                className={`w-full text-left px-4 py-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-orange-600 ${
                  isSelected
                    ? 'bg-orange-50/90'
                    : 'bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 leading-snug line-clamp-1">
                    {race.name}
                  </span>
                  {podium && (
                    <span className="text-xs font-mono font-semibold text-amber-700 whitespace-nowrap shrink-0 tabular-nums">
                      {formatPositionLabel(race)}
                    </span>
                  )}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
                  <span className="font-mono tabular-nums text-slate-600">{race.date}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[160px]">{race.organiser}</span>
                  {race.className !== '–' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-600">{race.className}</span>
                    </>
                  )}
                  {race.time !== '–' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-600">{race.time}</span>
                    </>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Stored Metadata & Clear Storage Footer */}
      {allRaces.length > 0 && (
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 truncate">
              {meta?.fileName ? (
                <>
                  Fil: <span className="font-mono text-slate-700">{meta.fileName}</span>
                </>
              ) : (
                'Sparad i localStorage'
              )}
            </p>
          </div>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-red-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
              <span>Rensa data</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onClearData();
                  setConfirmClear(false);
                }}
                className="text-[11px] font-semibold text-red-600 hover:text-red-700 whitespace-nowrap cursor-pointer"
              >
                Bekräfta
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-700 whitespace-nowrap cursor-pointer"
              >
                Avbryt
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
