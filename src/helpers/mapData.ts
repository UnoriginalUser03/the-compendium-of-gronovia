import LZString from "lz-string";
import {
  MapExportData,
  MapSaveShareState,
  MapShareState,
  MapView,
  MarkerData,
  MarkerType,
} from "../components/Map/LeafletTypes";

/* =========================================================
   SSR SAFETY
========================================================= */

const isBrowser = typeof window !== "undefined";

/* =========================================================
   STORAGE KEYS
========================================================= */
/* =========================================================
   LOCAL STORAGE (UNIFIED)
========================================================= */

type MapLocalState = {
  version: number;

  userMarkers: MarkerData[];
  visibleMarkerTypes: Record<MarkerType, boolean>;

  selectedMarkerId: string | null;

  sessionCamera?: MapView;
  userDefaultCamera?: MapView;
};

const LOCAL_VERSION = 1;

const mapStateKey = (mapId: string) =>
  `map-state-${mapId}`;

/* =========================================================
   LOAD / SAVE
========================================================= */

export function loadMapState(mapId: string): MapLocalState | null {
  if (!isBrowser) return null;

  const raw = localStorage.getItem(mapStateKey(mapId));
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as MapLocalState;

    // basic validation
    if (!parsed || typeof parsed !== "object") return null;

    return {
      version: parsed.version ?? LOCAL_VERSION,
      userMarkers: parsed.userMarkers ?? [],
      visibleMarkerTypes: parsed.visibleMarkerTypes ?? {} as Record<MarkerType, boolean>,
      selectedMarkerId: parsed.selectedMarkerId ?? null,
      sessionCamera: parsed.sessionCamera,
      userDefaultCamera: parsed.userDefaultCamera,
    };
  } catch {
    return null;
  }
}

export function saveMapState(
  mapId: string,
  partial: Partial<MapLocalState>
) {
  if (!isBrowser) return;

  const existing = loadMapState(mapId);

  const next: MapLocalState = {
    version: LOCAL_VERSION,
    userMarkers: [],
    visibleMarkerTypes: {} as Record<MarkerType, boolean>,
    selectedMarkerId: null,

    ...existing,   // preserve old
    ...partial,    // override with new
  };

  localStorage.setItem(mapStateKey(mapId), JSON.stringify(next));
}

export function clearMapState(mapId: string) {
  if (!isBrowser) return;
  localStorage.removeItem(mapStateKey(mapId));
}

/* =========================================================
   SHARE STATE FACTORIES
========================================================= */

export function createMapShareState(
  visibleMarkerTypes: Record<MarkerType, boolean>,
  sessionCamera: MapView,
  selectedMarkerId: string | null
): MapShareState {
  return {
    visibleMarkerTypes,
    sessionCamera,
    selectedMarkerId,
  };
}

export function createMapSaveShareState(
  visibleMarkerTypes: Record<MarkerType, boolean>,
  userMarkers: MarkerData[],
  selectedMarkerId: string | null,
  sessionCamera?: MapView,
  userDefaultCamera?: MapView
): MapSaveShareState {
  return {
    visibleMarkerTypes,
    userMarkers,
    selectedMarkerId,
    sessionCamera,
    userDefaultCamera,
  };
}

/* =========================================================
   ENCODING HELPERS
========================================================= */

function encode<T>(data: T): string {
  return LZString.compressToEncodedURIComponent(
    JSON.stringify(data)
  );
}

function decode<T>(value: string): T | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(value);
    if (!json) return null;
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

/* =========================================================
   VIEW SHARE
========================================================= */

export function encodeViewState(state: MapShareState) {
  return encode(state);
}

export function decodeViewState(hash: string): MapShareState | null {
  return decode<MapShareState>(hash);
}

/* =========================================================
   FULL SHARE
========================================================= */

export function encodeMapSaveState(state: MapSaveShareState) {
  return encode(state);
}

export function decodeMapSaveState(
  hash: string
): MapSaveShareState | null {
  return decode<MapSaveShareState>(hash);
}

/* =========================================================
   FILE EXPORT FORMAT
========================================================= */
const fileVersion = 2;

export function createMapExport(
  userMarkers: MarkerData[],
  visibleMarkerTypes: Record<MarkerType, boolean>,
  selectedMarkerId: string | null,
  sessionCamera?: MapView,
  userDefaultCamera?: MapView
): MapExportData {
  return {
    version: fileVersion,
    userMarkers,
    visibleMarkerTypes,
    selectedMarkerId,
    sessionCamera,
    userDefaultCamera,
  };
}

export function encodeMapFile(data: MapExportData): string {
  return LZString.compressToBase64(JSON.stringify(data));
}

export function decodeMapFile(raw: string): MapExportData {
  const json = LZString.decompressFromBase64(raw);

  if (!json) {
    throw new Error("Invalid or corrupted map file");
  }

  const data = JSON.parse(json);

  if (!Array.isArray(data.userMarkers) || !data.visibleMarkerTypes) {
    throw new Error("Invalid map file structure");
  }

  return {
    version: data.version ?? fileVersion,
    userMarkers: data.userMarkers,
    visibleMarkerTypes: data.visibleMarkerTypes,
    sessionCamera: data.sessionCamera,
    userDefaultCamera: data.userDefaultCamera,
    selectedMarkerId: data.selectedMarkerId,
  };
}

/* =========================================================
   DOWNLOAD
========================================================= */

export function getBaseName(path: string): string {
  const clean = path.split("?")[0];
  const file = clean.split("/").pop() || "";
  return file.replace(/\.[^/.]+$/, "");
}

function getDateStamp(): string {
  const now = new Date();

  const d = String(now.getDate()).padStart(2, "0");
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const y = now.getFullYear();

  return `${d}-${m}-${y}`;
}

export function downloadMapExport(
  data: MapExportData,
  filename: string
) {
  if (!isBrowser) return;

  const baseName = getBaseName(filename);
  const date = getDateStamp();

  const encoded = encodeMapFile(data);

  const blob = new Blob([encoded], {
    type: "application/octet-stream",
  });

  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `${date}-${baseName}.mapdata`;

  a.click();
  URL.revokeObjectURL(url);
}

/* =========================================================
   MERGE LOGIC
========================================================= */

export function mergeMarkers(
  existing: MarkerData[],
  incoming: MarkerData[]
): MarkerData[] {
  const existingMap = new Map(existing.map(m => [m.id, m]));

  const merged = [...existing];

  for (const incomingMarker of incoming) {
    const current = existingMap.get(incomingMarker.id);

    if (!current) {
      merged.push(incomingMarker);
      continue;
    }

    const currentTime =
      current.updatedAt ?? current.createdAt ?? 0;

    const incomingTime =
      incomingMarker.updatedAt ?? incomingMarker.createdAt ?? 0;

    const winner =
      incomingTime > currentTime ? incomingMarker : current;

    const updated: MarkerData = {
      ...winner,
      id: current.id,
      createdAt: current.createdAt ?? incomingMarker.createdAt,
    };

    const index = merged.findIndex(m => m.id === current.id);
    merged[index] = updated;
  }

  return merged;
}

/* =========================================================
   FILE LOADER
========================================================= */

export function readMapFile(file: File): Promise<MapExportData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const raw = e.target?.result as string;
        const json = LZString.decompressFromBase64(raw);

        if (!json) throw new Error("Corrupted file");

        const data = JSON.parse(json);

        if (!Array.isArray(data.userMarkers)) {
          throw new Error("Invalid file structure");
        }

        resolve({
          version: data.version ?? fileVersion,
          userMarkers: data.userMarkers,
          visibleMarkerTypes: data.visibleMarkerTypes,
          sessionCamera: data.sessionCamera,
          userDefaultCamera: data.userDefaultCamera,
          selectedMarkerId: data.selectedMarkerId,
        });
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = reject;
    reader.readAsText(file);
  });
}