import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import { Maximize2, Upload } from 'lucide-react';
import type { OrienteeringRace } from '../types/race';
import { formatPositionLabel, isPodiumPosition } from '../utils/raceParser';

interface RaceMapProps {
  races: OrienteeringRace[];
  totalRacesCount: number;
  selectedRaceId: string | null;
  onSelectRace: (raceId: string | null) => void;
  onTriggerImport: () => void;
  onFileDrop: (file: File) => void;
  onResetFilters: () => void;
}

const SWEDEN_CENTER: L.LatLngExpression = [60.1282, 15.6435];
const SWEDEN_DEFAULT_ZOOM = 5;

function createRacePinIcon(race: OrienteeringRace): L.DivIcon {
  const podium = isPodiumPosition(race.position);
  const fill = podium ? '#d97706' : '#ea580c';
  const stroke = '#ffffff';
  const innerBadge = podium
    ? `<text x="14" y="15.5" text-anchor="middle" fill="#ffffff" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700">${race.position}</text>`
    : `<polygon points="14,7.5 19.5,17 8.5,17" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round" />`;

  return L.divIcon({
    className: 'orienteering-marker-icon',
    html: `
      <div class="orienteering-pin" title="${race.name.replace(/"/g, '&quot;')}">
        <svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M14 1C7.37258 1 2 6.37258 2 13C2 21.25 14 34.5 14 34.5C14 34.5 26 21.25 26 13C26 6.37258 20.6274 1 14 1Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
          ${innerBadge}
        </svg>
      </div>
    `,
    iconSize: [28, 36],
    iconAnchor: [14, 35],
    popupAnchor: [0, -32],
  });
}

function buildPopupElement(race: OrienteeringRace): HTMLElement {
  const container = document.createElement('div');
  container.className = 'p-4 text-slate-900';

  const podium = isPodiumPosition(race.position);

  // Header section
  const header = document.createElement('div');
  header.className = 'pr-6';

  const metaLine = document.createElement('div');
  metaLine.className = 'flex items-center gap-1.5 text-xs text-slate-500 font-mono tabular-nums';
  metaLine.textContent = race.date;
  if (podium) {
    const sep = document.createElement('span');
    sep.textContent = '·';
    const podiumText = document.createElement('span');
    podiumText.className = 'font-sans font-semibold text-amber-700';
    podiumText.textContent = formatPositionLabel(race);
    metaLine.appendChild(sep);
    metaLine.appendChild(podiumText);
  }
  header.appendChild(metaLine);

  const title = document.createElement('h3');
  title.className = 'mt-1 text-base font-semibold leading-snug text-slate-900';
  title.textContent = race.name;
  header.appendChild(title);

  const organiser = document.createElement('p');
  organiser.className = 'mt-0.5 text-xs text-slate-600';
  organiser.textContent = race.organiser;
  header.appendChild(organiser);

  container.appendChild(header);

  // Stats grid (Resultat / Klass / Tid)
  const grid = document.createElement('dl');
  grid.className =
    'mt-3 grid grid-cols-3 gap-2 border-y border-slate-200 py-2.5 text-left';

  const makeStat = (label: string, value: string, mono = false, highlight = false) => {
    const cell = document.createElement('div');
    const dt = document.createElement('dt');
    dt.className = 'text-[11px] font-medium text-slate-500';
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.className = `mt-0.5 text-xs font-semibold truncate ${
      mono ? 'font-mono tabular-nums' : ''
    } ${highlight ? 'text-amber-700' : 'text-slate-900'}`;
    dd.title = value;
    dd.textContent = value;
    cell.appendChild(dt);
    cell.appendChild(dd);
    return cell;
  };

  const resultText = race.position ? formatPositionLabel(race) : race.result;
  grid.appendChild(makeStat('Resultat', resultText, false, podium));
  grid.appendChild(makeStat('Klass', race.className, false, false));
  const timeText = race.timeBehind ? `${race.time} (${race.timeBehind})` : race.time;
  grid.appendChild(makeStat('Tid', timeText, true, false));

  container.appendChild(grid);

  // Action links (Eventor + Livelox)
  const actions = document.createElement('div');
  actions.className = 'mt-3 flex items-center gap-2';

  const makeExternalIconSvg = () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '13');
    svg.setAttribute('height', '13');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const path1 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path1.setAttribute('d', 'M15 3h6v6');
    const path2 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path2.setAttribute('d', 'M10 14 21 3');
    const path3 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path3.setAttribute('d', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6');
    svg.appendChild(path1);
    svg.appendChild(path2);
    svg.appendChild(path3);
    return svg;
  };

  if (race.eventorUrl) {
    const eventorBtn = document.createElement('a');
    eventorBtn.href = race.eventorUrl;
    eventorBtn.target = '_blank';
    eventorBtn.rel = 'noopener noreferrer';
    eventorBtn.className =
      'inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-orange-600 px-3 py-2 text-xs font-medium text-white hover:bg-orange-700 transition-colors whitespace-nowrap no-underline';
    const label = document.createElement('span');
    label.textContent = 'Eventor';
    eventorBtn.appendChild(label);
    eventorBtn.appendChild(makeExternalIconSvg());
    actions.appendChild(eventorBtn);
  } else {
    const eventorDisabled = document.createElement('span');
    eventorDisabled.className =
      'inline-flex flex-1 items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-400 whitespace-nowrap';
    eventorDisabled.textContent = 'Eventor saknas';
    actions.appendChild(eventorDisabled);
  }

  if (race.liveloxUrl) {
    const liveloxBtn = document.createElement('a');
    liveloxBtn.href = race.liveloxUrl;
    liveloxBtn.target = '_blank';
    liveloxBtn.rel = 'noopener noreferrer';
    liveloxBtn.className =
      'inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap no-underline';
    const label = document.createElement('span');
    label.textContent = 'Livelox';
    liveloxBtn.appendChild(label);
    liveloxBtn.appendChild(makeExternalIconSvg());
    actions.appendChild(liveloxBtn);
  } else {
    const liveloxDisabled = document.createElement('span');
    liveloxDisabled.className =
      'inline-flex flex-1 items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-400 whitespace-nowrap';
    liveloxDisabled.textContent = 'Livelox saknas';
    actions.appendChild(liveloxDisabled);
  }

  container.appendChild(actions);
  return container;
}

export const RaceMap: React.FC<RaceMapProps> = ({
  races,
  totalRacesCount,
  selectedRaceId,
  onSelectRace,
  onTriggerImport,
  onFileDrop,
  onResetFilters,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterGroupRef = useRef<MarkerClusterGroup | null>(null);
  const markersByIdRef = useRef<Map<string, L.Marker>>(new Map());
  const boundsRef = useRef<L.LatLngBounds | null>(null);
  const onSelectRaceRef = useRef(onSelectRace);
  onSelectRaceRef.current = onSelectRace;

  const [isDragOver, setIsDragOver] = useState(false);

  // Initialize Leaflet map + Esri World Topo Map + MarkerClusterGroup once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: SWEDEN_CENTER,
      zoom: SWEDEN_DEFAULT_ZOOM,
      zoomControl: true,
    });

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution:
          'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, Intermap, iPC, USGS, FAO, NPS, NRCAN, GeoBase, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), and the GIS User Community',
        maxZoom: 19,
      }
    ).addTo(map);

    const clusterGroup = new MarkerClusterGroup({
      chunkedLoading: true,
      maxClusterRadius: 50,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      iconCreateFunction: (cluster) => {
        const count = cluster.getChildCount();
        let sizeClass = 'orienteering-cluster-sm';
        let pixelSize = 34;
        if (count >= 100) {
          sizeClass = 'orienteering-cluster-lg';
          pixelSize = 48;
        } else if (count >= 20) {
          sizeClass = 'orienteering-cluster-md';
          pixelSize = 40;
        }
        return L.divIcon({
          html: `<div class="orienteering-cluster-inner ${sizeClass}">${count}</div>`,
          className: 'orienteering-cluster',
          iconSize: L.point(pixelSize, pixelSize),
        });
      },
    });

    map.addLayer(clusterGroup as unknown as L.Layer);

    mapRef.current = map;
    clusterGroupRef.current = clusterGroup;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      clusterGroup.clearLayers();
      map.remove();
      mapRef.current = null;
      clusterGroupRef.current = null;
      markersByIdRef.current.clear();
    };
  }, []);

  // Sync filtered races to MarkerClusterGroup
  useEffect(() => {
    const map = mapRef.current;
    const clusterGroup = clusterGroupRef.current;
    if (!map || !clusterGroup) return;

    clusterGroup.clearLayers();
    markersByIdRef.current.clear();

    if (races.length === 0) {
      boundsRef.current = null;
      return;
    }

    const markers: L.Marker[] = [];
    const latLngs: L.LatLngExpression[] = [];

    for (const race of races) {
      const marker = L.marker([race.lat, race.lng], {
        icon: createRacePinIcon(race),
      });

      marker.bindPopup(() => buildPopupElement(race), {
        className: 'race-popup',
        maxWidth: 320,
        minWidth: 280,
      });

      marker.on('click', () => {
        onSelectRaceRef.current(race.id);
      });

      markers.push(marker);
      latLngs.push([race.lat, race.lng]);
      markersByIdRef.current.set(race.id, marker);
    }

    clusterGroup.addLayers(markers);

    const bounds = L.latLngBounds(latLngs);
    boundsRef.current = bounds;
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13 });
  }, [races]);

  // Focus & open popup when a race is selected from sidebar
  useEffect(() => {
    if (!selectedRaceId) return;
    const clusterGroup = clusterGroupRef.current;
    const marker = markersByIdRef.current.get(selectedRaceId);
    if (!clusterGroup || !marker) return;

    clusterGroup.zoomToShowLayer(marker, () => {
      marker.openPopup();
    });
  }, [selectedRaceId]);

  const handleFitBounds = () => {
    const map = mapRef.current;
    const bounds = boundsRef.current;
    if (!map) return;
    if (bounds && bounds.isValid()) {
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13 });
    } else {
      map.setView(SWEDEN_CENTER, SWEDEN_DEFAULT_ZOOM);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileDrop(file);
    }
  };

  return (
    <div
      className="relative flex-1 h-full min-h-[420px] bg-slate-100"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Fit bounds floating button */}
      {races.length > 0 && (
        <button
          type="button"
          onClick={handleFitBounds}
          title="Zooma ut till alla filtrerade lopp"
          className="absolute top-3 right-3 z-[400] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs font-medium text-slate-800 shadow-sm backdrop-blur-sm hover:bg-white transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
        >
          <Maximize2 className="h-3.5 w-3.5 text-slate-600" />
          <span>Visa alla ({races.length})</span>
        </button>
      )}

      {/* Drag & drop overlay */}
      {isDragOver && (
        <div className="absolute inset-0 z-[500] flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-6 pointer-events-none">
          <div className="rounded-xl border-2 border-dashed border-orange-500 bg-white px-8 py-7 text-center shadow-lg max-w-sm">
            <Upload className="mx-auto h-7 w-7 text-orange-600" />
            <p className="mt-3 text-base font-semibold text-slate-900">
              Släpp JSON-filen här
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Loppinformationen sparas automatiskt i din webbläsare.
            </p>
          </div>
        </div>
      )}

      {/* Empty state when no races imported yet */}
      {totalRacesCount === 0 && !isDragOver && (
        <div className="absolute inset-0 z-[400] flex items-center justify-center p-4 pointer-events-none">
          <div className="pointer-events-auto max-w-md w-full rounded-xl border border-slate-200 bg-white/95 p-6 shadow-md backdrop-blur-sm">
            <p className="text-xs font-mono text-slate-500">SI 9050409 · Esri World Topo Map</p>
            <h2 className="mt-1.5 text-lg font-semibold text-slate-900">
              Inga lopp importerade ännu
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Ladda upp <span className="font-mono text-xs text-slate-800">jonas_alla_lopp.json</span> för att visa alla orienteringslopp med markörklustring, säsongsstatistik samt länkar till Eventor och Livelox.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onTriggerImport}
                className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-orange-700 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
              >
                <span>📂 Importera lopp</span>
              </button>
              <span className="text-xs text-slate-500">
                eller dra och släpp filen på kartan
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Empty filter result notice */}
      {totalRacesCount > 0 && races.length === 0 && !isDragOver && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[400] max-w-sm w-[calc(100%-2rem)]">
          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white/95 px-4 py-3 shadow-md backdrop-blur-sm">
            <p className="text-xs font-medium text-slate-700">
              Inga lopp matchar nuvarande filter.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="text-xs font-semibold text-orange-600 hover:text-orange-700 whitespace-nowrap shrink-0"
            >
              Återställ
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
