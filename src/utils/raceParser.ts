import type { DashboardStats, ImportResult, OrienteeringRace, RaceFilters } from '../types/race';

const STORAGE_KEY_RACES = 'jonas_svensson_orienteering_races_v1';
const STORAGE_KEY_META = 'jonas_svensson_orienteering_meta_v1';

export interface StoredMeta {
  fileName: string;
  importedAt: string;
  totalInFile: number;
  skippedMissingCoords: number;
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function parseCoordinate(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const normalized = value.trim().replace(',', '.');
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function extractCoordinates(raw: UnknownRecord): { lat: number; lng: number } | null {
  const directLat =
    parseCoordinate(raw.lat) ??
    parseCoordinate(raw.latitude) ??
    parseCoordinate(raw.eventCenterLat) ??
    parseCoordinate(raw.centerLat) ??
    parseCoordinate(raw.y);
  const directLng =
    parseCoordinate(raw.lng) ??
    parseCoordinate(raw.lon) ??
    parseCoordinate(raw.long) ??
    parseCoordinate(raw.longitude) ??
    parseCoordinate(raw.eventCenterLng) ??
    parseCoordinate(raw.eventCenterLon) ??
    parseCoordinate(raw.centerLng) ??
    parseCoordinate(raw.x);

  if (directLat !== null && directLng !== null) {
    return validateLatLng(directLat, directLng);
  }

  const nestedCandidates = [raw.coordinates, raw.coords, raw.location, raw.position, raw.geo, raw.center];
  for (const candidate of nestedCandidates) {
    if (Array.isArray(candidate) && candidate.length >= 2) {
      const a = parseCoordinate(candidate[0]);
      const b = parseCoordinate(candidate[1]);
      if (a !== null && b !== null) {
        // Handle [lat, lng] vs GeoJSON-like [lng, lat] in Sweden (lat ~ 55-69, lng ~ 10-25)
        if (a < 35 && b > 45) {
          return validateLatLng(b, a);
        }
        return validateLatLng(a, b);
      }
    }
    if (isRecord(candidate)) {
      const lat =
        parseCoordinate(candidate.lat) ??
        parseCoordinate(candidate.latitude) ??
        parseCoordinate(candidate.y);
      const lng =
        parseCoordinate(candidate.lng) ??
        parseCoordinate(candidate.lon) ??
        parseCoordinate(candidate.longitude) ??
        parseCoordinate(candidate.x);
      if (lat !== null && lng !== null) {
        return validateLatLng(lat, lng);
      }
    }
  }

  if (isRecord(raw.geometry) && Array.isArray(raw.geometry.coordinates) && raw.geometry.coordinates.length >= 2) {
    // GeoJSON is [lng, lat]
    const lng = parseCoordinate(raw.geometry.coordinates[0]);
    const lat = parseCoordinate(raw.geometry.coordinates[1]);
    if (lat !== null && lng !== null) {
      return validateLatLng(lat, lng);
    }
  }

  return null;
}

function validateLatLng(lat: number, lng: number): { lat: number; lng: number } | null {
  if (lat === 0 && lng === 0) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

function extractOrganiser(raw: UnknownRecord): string {
  const candidates = [
    raw.organiser,
    raw.organizer,
    raw.organiserName,
    raw.organizerName,
    raw.arrangor,
    raw.arrangör,
    raw.club,
    raw.clubName,
    raw.organisation,
    raw.organization,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
    if (Array.isArray(candidate) && candidate.length > 0) {
      const joined = candidate
        .map((item) => (isRecord(item) ? asString(item.name ?? item.shortName) : asString(item)))
        .filter(Boolean)
        .join(', ');
      if (joined) return joined;
    }
    if (isRecord(candidate)) {
      const name = asString(candidate.name ?? candidate.Name ?? candidate.shortName);
      if (name) return name;
    }
  }

  return 'Okänd arrangör';
}

function extractDateAndYear(raw: UnknownRecord): { date: string; year: number | null } {
  const rawDate = asString(
    raw.date ??
      raw.eventDate ??
      raw.raceDate ??
      raw.startDate ??
      raw.startTime ??
      raw.datum ??
      raw.StartDate
  );

  let cleanDate = rawDate;
  if (rawDate.includes('T')) {
    cleanDate = rawDate.split('T')[0];
  } else if (/^\d{4}-\d{2}-\d{2}\s/.test(rawDate)) {
    cleanDate = rawDate.slice(0, 10);
  }

  const explicitYear = parseCoordinate(raw.year ?? raw.season ?? raw.sasong ?? raw.säsong);
  let year: number | null =
    explicitYear !== null && explicitYear >= 1950 && explicitYear <= 2100 ? Math.trunc(explicitYear) : null;

  if (year === null && cleanDate) {
    const match = cleanDate.match(/\b(19\d{2}|20\d{2})\b/);
    if (match) {
      year = Number(match[1]);
    }
  }

  return {
    date: cleanDate || (year ? String(year) : 'Okänt datum'),
    year,
  };
}

function parsePositionNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    // Match exact integer or ordinal like "1", "2.", "3:e", "1 / 42", "2 av 18", "1:a"
    const match = trimmed.match(/^(\d+)(?:\s*(?:\.|:a|:e|\/|av\b))?(?:\s|$)/i);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isInteger(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }
  return null;
}

function extractSafeHttpUrl(value: unknown): string | null {
  const str = asString(value);
  if (!str) return null;
  try {
    const parsed = new URL(str);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeRace(raw: unknown, index: number): OrienteeringRace | null {
  if (!isRecord(raw)) return null;

  const coords = extractCoordinates(raw);
  if (!coords) return null;

  const name =
    asString(
      raw.name ??
        raw.eventName ??
        raw.raceName ??
        raw.title ??
        raw.loppnamn ??
        raw.EventName ??
        raw.Name
    ) || `Lopp #${index + 1}`;

  const { date, year } = extractDateAndYear(raw);
  const organiser = extractOrganiser(raw);

  const nestedResult = Array.isArray(raw.results)
    ? (raw.results.find(
        (item) => isRecord(item) && String(item.siCard ?? '') === '9050409'
      ) ?? raw.results.find(isRecord))
    : undefined;
  const resObj = isRecord(nestedResult) ? nestedResult : undefined;

  const className =
    asString(
      raw.className ??
        raw.class ??
        raw.klass ??
        raw.category ??
        raw.ClassName ??
        raw.eventClass ??
        resObj?.className ??
        resObj?.class ??
        resObj?.klass ??
        resObj?.category
    ) || '–';

  const rawPositionValue =
    raw.position ??
    raw.place ??
    raw.placering ??
    raw.resultPosition ??
    raw.rank ??
    raw.Position ??
    resObj?.position ??
    resObj?.place ??
    resObj?.placering ??
    resObj?.rank;
  const rawResultValue =
    raw.result ??
    raw.resultat ??
    raw.resultStatus ??
    raw.status ??
    raw.Result ??
    resObj?.result ??
    resObj?.resultat ??
    resObj?.status;

  const position =
    parsePositionNumber(rawPositionValue) ?? parsePositionNumber(rawResultValue);

  const competitorsRaw = parseCoordinate(
    raw.competitorsCount ??
      raw.starters ??
      raw.started ??
      raw.antalStartande ??
      raw.totalCompetitors ??
      resObj?.competitorsCount ??
      resObj?.starters
  );
  const competitorsCount =
    competitorsRaw !== null && competitorsRaw > 0 ? Math.trunc(competitorsRaw) : null;

  let resultDisplay = asString(rawResultValue);
  if (!resultDisplay && position !== null) {
    resultDisplay = competitorsCount ? `${position} / ${competitorsCount}` : `${position}:a`;
    if (position > 2 && position !== 1 && position !== 2) {
      resultDisplay = competitorsCount ? `${position} / ${competitorsCount}` : `Placering ${position}`;
    }
  } else if (position !== null && resultDisplay === String(position) && competitorsCount) {
    resultDisplay = `${position} / ${competitorsCount}`;
  }
  if (!resultDisplay) {
    resultDisplay = '–';
  }

  const rawTimeStr = asString(
    raw.time ??
      raw.tid ??
      raw.runningTime ??
      raw.resultTime ??
      raw.Time ??
      resObj?.time ??
      resObj?.tid ??
      resObj?.runningTime
  );
  const time = rawTimeStr && rawTimeStr !== '-' ? rawTimeStr : '–';
  const timeBehind = asString(
    raw.timeBehind ?? raw.efter ?? raw.diff ?? raw.TimeDiff ?? resObj?.timeBehind ?? resObj?.efter
  );

  let eventorEventId = asString(
    raw.eventorEventId ?? raw.eventorId ?? raw.eventId ?? raw.eventor_event_id ?? raw.EventorEventId
  );
  const rawEventorUrl = extractSafeHttpUrl(raw.eventorUrl ?? raw.eventorLink);
  if (!eventorEventId && rawEventorUrl) {
    const idMatch = rawEventorUrl.match(/Events\/Show\/(\d+)/i);
    if (idMatch) {
      eventorEventId = idMatch[1];
    }
  }

  const eventorUrl = eventorEventId
    ? `https://eventor.orientering.se/Events/Show/${encodeURIComponent(eventorEventId)}`
    : rawEventorUrl;

  const liveloxUrl = extractSafeHttpUrl(
    raw.liveloxUrl ?? raw.livelox_url ?? raw.liveloxLink ?? raw.livelox
  );

  const idSource = asString(raw.id ?? raw.raceId ?? raw.resultId ?? eventorEventId);
  const id = idSource ? `${idSource}-${index}` : `race-${index}-${date}-${name.slice(0, 12)}`;

  return {
    id,
    name,
    date,
    year,
    organiser,
    className,
    result: resultDisplay,
    position,
    competitorsCount,
    time,
    timeBehind,
    lat: coords.lat,
    lng: coords.lng,
    eventorEventId: eventorEventId || null,
    eventorUrl,
    liveloxUrl,
  };
}

function extractRaceArray(parsed: unknown): unknown[] | null {
  if (Array.isArray(parsed)) return parsed;
  if (isRecord(parsed)) {
    const arrayKeys = ['races', 'lopp', 'events', 'results', 'items', 'data'];
    for (const key of arrayKeys) {
      if (Array.isArray(parsed[key])) {
        return parsed[key] as unknown[];
      }
    }
  }
  return null;
}

export function parseRacesJson(jsonText: string, fileName: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Filen innehåller inte giltig JSON.');
  }

  const rawItems = extractRaceArray(parsed);
  if (!rawItems) {
    throw new Error(
      'Kunde inte hitta en lista med lopp i JSON-filen (förväntade en array eller ett fält som "races" / "lopp").'
    );
  }

  const races: OrienteeringRace[] = [];
  let skippedMissingCoords = 0;

  rawItems.forEach((item, index) => {
    const normalized = normalizeRace(item, index);
    if (normalized) {
      races.push(normalized);
    } else {
      skippedMissingCoords += 1;
    }
  });

  // Sort newest first
  races.sort((a, b) => b.date.localeCompare(a.date));

  return {
    races,
    totalInFile: rawItems.length,
    skippedMissingCoords,
    importedAt: new Date().toISOString(),
    fileName,
  };
}

export function saveRacesToStorage(result: ImportResult): void {
  try {
    localStorage.setItem(STORAGE_KEY_RACES, JSON.stringify(result.races));
    const meta: StoredMeta = {
      fileName: result.fileName,
      importedAt: result.importedAt,
      totalInFile: result.totalInFile,
      skippedMissingCoords: result.skippedMissingCoords,
    };
    localStorage.setItem(STORAGE_KEY_META, JSON.stringify(meta));
  } catch {
    throw new Error('Kunde inte spara datan i localStorage (lagringsutrymmet kan vara fullt).');
  }
}

export function loadRacesFromStorage(): { races: OrienteeringRace[]; meta: StoredMeta | null } {
  try {
    const rawRaces = localStorage.getItem(STORAGE_KEY_RACES);
    const rawMeta = localStorage.getItem(STORAGE_KEY_META);
    if (!rawRaces) {
      return { races: [], meta: null };
    }
    const parsedRaces = JSON.parse(rawRaces);
    const parsedMeta = rawMeta ? (JSON.parse(rawMeta) as StoredMeta) : null;
    if (!Array.isArray(parsedRaces)) {
      return { races: [], meta: null };
    }
    return { races: parsedRaces as OrienteeringRace[], meta: parsedMeta };
  } catch {
    return { races: [], meta: null };
  }
}

export function clearRacesStorage(): void {
  localStorage.removeItem(STORAGE_KEY_RACES);
  localStorage.removeItem(STORAGE_KEY_META);
}

export function isPodiumPosition(position: number | null): boolean {
  return position === 1 || position === 2 || position === 3;
}

export function filterRaces(races: OrienteeringRace[], filters: RaceFilters): OrienteeringRace[] {
  const query = filters.search.trim().toLowerCase();

  return races.filter((race) => {
    if (query) {
      const matchesName = race.name.toLowerCase().includes(query);
      const matchesClass = race.className.toLowerCase().includes(query);
      if (!matchesName && !matchesClass) return false;
    }

    if (filters.organiser && race.organiser !== filters.organiser) {
      return false;
    }

    if (filters.year) {
      const targetYear = Number(filters.year);
      if (race.year !== targetYear) return false;
    }

    if (filters.podiumOnly && !isPodiumPosition(race.position)) {
      return false;
    }

    return true;
  });
}

export function computeDashboardStats(races: OrienteeringRace[]): DashboardStats {
  let podiumCount = 0;
  const years = new Set<number>();

  for (const race of races) {
    if (isPodiumPosition(race.position)) {
      podiumCount += 1;
    }
    if (race.year !== null) {
      years.add(race.year);
    }
  }

  const sortedYears = Array.from(years).sort((a, b) => a - b);
  let seasonSpan: string | null = null;
  if (sortedYears.length === 1) {
    seasonSpan = String(sortedYears[0]);
  } else if (sortedYears.length > 1) {
    seasonSpan = `${sortedYears[0]}–${sortedYears[sortedYears.length - 1]}`;
  }

  return {
    totalRaces: races.length,
    podiumCount,
    activeSeasonsCount: years.size,
    seasonSpan,
  };
}

export function formatPositionLabel(race: OrienteeringRace): string {
  if (race.position === 1) return '1:a plats';
  if (race.position === 2) return '2:a plats';
  if (race.position === 3) return '3:e plats';
  return race.result;
}
