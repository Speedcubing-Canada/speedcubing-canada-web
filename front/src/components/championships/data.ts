// Championship domain data + API fetchers.
// Region/province geography is static (matches the SVG map + backend Region/Province
// ids). The dynamic data - announced championships and past champions - is fetched
// from the backend (handlers/regional.py and handlers/champions_table.py).

import { API_BASE_URL } from "../api";
import httpClient from "../../httpClient";
import { ACTIVE_EVENTS, PROVINCES_DATA } from "../../types";

export type RegionId = "bc" | "pr" | "on" | "qc" | "at" | "te";

// Province (2-letter id) -> SCC region, derived from the canonical province list
// so the two can't drift apart.
export const PROVINCE_REGION: Record<string, RegionId> = Object.fromEntries(
  PROVINCES_DATA.map((province) => [province.id, province.region_id] as const),
);

export const REGION_ORDER: RegionId[] = ["bc", "pr", "on", "qc", "at", "te"];

// Inverted lookup: region -> list of province ids (derived from PROVINCE_REGION).
export const REGION_PROVINCES: Record<RegionId, string[]> = Object.entries(
  PROVINCE_REGION,
).reduce(
  (acc, [province, region]) => {
    (acc[region] ??= []).push(province);
    return acc;
  },
  {} as Record<RegionId, string[]>,
);

// Display order for the event picker: the canonical active-event list from types.ts.
// Event names are localized at render time via the `events._<id>` i18n keys (the same
// keys MyCubingIcon uses) - never hardcode them here. The backend champions route is
// the source of truth for which of these actually have champions in a given edition.
export const EVENTS = ACTIVE_EVENTS;

export type RegistrationStatus = "not_open" | "open" | "closed" | null;

export interface UpcomingChampionship {
  championship_id: string;
  competition_id: string;
  name: string;
  year: number;
  start_date: string | null;
  end_date: string | null;
  city: string | null;
  latitude: number | null; // degrees
  longitude: number | null; // degrees
  events: string[];
  wca_url: string;
  registration_open: string | null;
  registration_close: string | null;
  registration_status: RegistrationStatus;
}

export interface RegionInfo {
  id: RegionId;
  name: string | null;
  championship_name: string | null;
  provinces: string[]; // lowercase province ids
  editions: number[]; // descending
  upcoming: UpcomingChampionship | null;
}

// A region always exists on the static map, even before the backend overview
// loads or when it has no championship data for that region. This synthesises a
// "nothing announced, no past editions" RegionInfo from the static geography so a
// click never produces a blank panel.
export function fallbackRegion(id: RegionId): RegionInfo {
  return {
    id,
    name: null,
    championship_name: null,
    provinces: REGION_PROVINCES[id] ?? [],
    editions: [],
    upcoming: null,
  };
}

export interface ChampionResult {
  wca_id: string | null;
  name: string | null;
  province: string | null; // lowercase province id, when known
  pos: number;
  best: number;
  average: number;
  single_record: string | null;
  average_record: string | null;
  result: string; // pre-formatted WCA time/result string
}

export interface EventChampions {
  event_id: string | null;
  event_name: string | null;
  event_rank: number;
  champions: ChampionResult[];
}

const OVERVIEW_STORAGE_KEY = "championshipsOverview";

// The overview this browser last received, or an empty list. The API
// can take several seconds to answer after it has been idle, so the page draws the
// map from this copy first and replaces it when fetchOverview resolves.
export function cachedOverview(): RegionInfo[] {
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(OVERVIEW_STORAGE_KEY) ?? "[]",
    );
    return Array.isArray(stored) ? (stored as RegionInfo[]) : [];
  } catch {
    return [];
  }
}

// Resolves to null when the request fails or the response is not a list, for
// example an HTML error page served with status 200. Only a list is stored.
export async function fetchOverview(): Promise<RegionInfo[] | null> {
  const res = await httpClient.get<unknown>(
    `${API_BASE_URL}/championships_overview`,
  );
  if (!res.ok || !Array.isArray(res.data)) return null;
  try {
    window.localStorage.setItem(OVERVIEW_STORAGE_KEY, JSON.stringify(res.data));
  } catch {
    // Storage can be full or disabled. The page works without the cached copy.
  }
  return res.data as RegionInfo[];
}

export async function fetchChampions(
  region: RegionId,
  year: number,
): Promise<EventChampions[]> {
  const res = await httpClient.get<EventChampions[]>(
    `${API_BASE_URL}/champions_by_region/${region}/${year}`,
  );
  return res.ok && res.data ? res.data : [];
}
