import L from 'leaflet';
import type { OrienteeringRace } from '../types/race';
import { isPodiumPosition } from './raceParser';

export function createRaceDivIcon(race: OrienteeringRace): L.DivIcon {
  const podium = isPodiumPosition(race.position);
  const accent = podium ? '#d97706' : '#ea580c';
  const darkBorder = podium ? '#92400e' : '#0f172a';
  const safeTitle = race.name.replace(/"/g, '&quot;');

  const badge = podium
    ? `<circle cx="22" cy="6" r="5.5" fill="#d97706" stroke="#ffffff" stroke-width="1.4"/>
       <text x="22" y="8.8" text-anchor="middle" fill="#ffffff" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${race.position}</text>`
    : '';

  const svg = `<svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="22" height="22" rx="2.5" fill="#ffffff" stroke="#ffffff" stroke-width="3"/>
    <rect x="4" y="4" width="20" height="20" rx="2" fill="#ffffff" stroke="${darkBorder}" stroke-width="1.5"/>
    <path d="M4 24L24 4V22C24 23.1046 23.1046 24 22 24H4Z" fill="${accent}"/>
    <rect x="4" y="4" width="20" height="20" rx="2" fill="none" stroke="${darkBorder}" stroke-width="1.5"/>
    ${badge}
  </svg>`;

  return L.divIcon({
    className: 'orienteering-marker-icon',
    html: `<div class="orienteering-pin" title="${safeTitle}">${svg}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}
