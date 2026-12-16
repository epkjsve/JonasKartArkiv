import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { DashboardSidebar } from './components/DashboardSidebar';
import { Header } from './components/Header';
import { RaceMap } from './components/RaceMap';
import type { OrienteeringRace, RaceFilters } from './types/race';
import {
  clearRacesStorage,
  computeDashboardStats,
  filterRaces,
  loadRacesFromStorage,
  parseRacesJson,
  saveRacesToStorage,
  type StoredMeta,
} from './utils/raceParser';

const INITIAL_FILTERS: RaceFilters = {
  search: '',
  organiser: '',
  year: '',
  podiumOnly: false,
};

interface StatusNotice {
  type: 'success' | 'error';
  message: string;
}

export default function App() {
  const initialData = useMemo(() => loadRacesFromStorage(), []);
  const [races, setRaces] = useState<OrienteeringRace[]>(initialData.races);
  const [meta, setMeta] = useState<StoredMeta | null>(initialData.meta);
  const [filters, setFilters] = useState<RaceFilters>(INITIAL_FILTERS);
  const [selectedRaceId, setSelectedRaceId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'map' | 'dashboard'>('map');
  const [notice, setNotice] = useState<StatusNotice | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredRaces = useMemo(() => filterRaces(races, filters), [races, filters]);
  const stats = useMemo(() => computeDashboardStats(filteredRaces), [filteredRaces]);

  const handleTriggerImport = () => {
    fileInputRef.current?.click();
  };

  const processImportedFile = async (file: File) => {
    try {
      const text = await file.text();
      const result = parseRacesJson(text, file.name);
      saveRacesToStorage(result);

      setRaces(result.races);
      setMeta({
        fileName: result.fileName,
        importedAt: result.importedAt,
        totalInFile: result.totalInFile,
        skippedMissingCoords: result.skippedMissingCoords,
      });
      setFilters(INITIAL_FILTERS);
      setSelectedRaceId(null);

      const skippedNote =
        result.skippedMissingCoords > 0
          ? ` (${result.skippedMissingCoords} saknade koordinater och hoppades över)`
          : '';
      setNotice({
        type: 'success',
        message: `Importerade ${result.races.length} lopp från ${file.name}${skippedNote}.`,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Ett oväntat fel uppstod vid import av filen.';
      setNotice({
        type: 'error',
        message: msg,
      });
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processImportedFile(file);
    }
    e.target.value = '';
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setSelectedRaceId(null);
  };

  const handleSelectRaceFromSidebar = (raceId: string) => {
    setSelectedRaceId(raceId);
    setMobileTab('map');
  };

  const handleClearData = () => {
    clearRacesStorage();
    setRaces([]);
    setMeta(null);
    setFilters(INITIAL_FILTERS);
    setSelectedRaceId(null);
    setNotice({
      type: 'success',
      message: 'All sparad loppdata har rensats från webbläsaren.',
    });
  };

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden bg-slate-50 text-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileInputChange}
        className="hidden"
        aria-hidden="true"
      />

      <Header onTriggerImport={handleTriggerImport} />

      {/* Mobile view switcher */}
      <div className="flex md:hidden border-b border-slate-200 bg-white px-4 py-1.5 gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setMobileTab('map')}
          className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            mobileTab === 'map'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Karta ({filteredRaces.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('dashboard')}
          className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            mobileTab === 'dashboard'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Statistik &amp; filter
        </button>
      </div>

      {/* Main split workspace */}
      <main className="relative flex flex-1 min-h-0 overflow-hidden">
        <div
          className={`${
            mobileTab === 'dashboard' ? 'flex' : 'hidden'
          } md:flex w-full md:w-auto h-full min-h-0`}
        >
          <DashboardSidebar
            allRaces={races}
            filteredRaces={filteredRaces}
            stats={stats}
            filters={filters}
            selectedRaceId={selectedRaceId}
            meta={meta}
            onFiltersChange={setFilters}
            onResetFilters={handleResetFilters}
            onSelectRace={handleSelectRaceFromSidebar}
            onClearData={handleClearData}
          />
        </div>

        <div
          className={`${
            mobileTab === 'map' ? 'flex' : 'hidden'
          } md:flex flex-1 min-w-0 h-full relative`}
        >
          <RaceMap
            races={filteredRaces}
            totalRacesCount={races.length}
            selectedRaceId={selectedRaceId}
            onSelectRace={setSelectedRaceId}
            onTriggerImport={handleTriggerImport}
            onFileDrop={(file) => void processImportedFile(file)}
            onResetFilters={handleResetFilters}
          />
        </div>

        {/* Non-blocking status toast */}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 right-4 z-[600] max-w-sm rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-lg flex items-start gap-2.5"
          >
            {notice.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            )}
            <p className="text-xs leading-relaxed text-slate-700">{notice.message}</p>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Stäng meddelande"
              className="rounded p-0.5 text-slate-400 hover:text-slate-700 shrink-0 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
