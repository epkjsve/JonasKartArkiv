export interface OrienteeringRace {
  id: string;
  name: string;
  date: string;
  year: number | null;
  organiser: string;
  className: string;
  result: string;
  position: number | null;
  competitorsCount: number | null;
  time: string;
  timeBehind: string;
  lat: number;
  lng: number;
  eventorEventId: string | null;
  eventorUrl: string | null;
  liveloxUrl: string | null;
}

export interface RaceFilters {
  search: string;
  organiser: string;
  year: string;
  podiumOnly: boolean;
}

export interface DashboardStats {
  totalRaces: number;
  podiumCount: number;
  activeSeasonsCount: number;
  seasonSpan: string | null;
}

export interface ImportResult {
  races: OrienteeringRace[];
  totalInFile: number;
  skippedMissingCoords: number;
  importedAt: string;
  fileName: string;
}
