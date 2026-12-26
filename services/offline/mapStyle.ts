import type { StyleSpecification } from "@maplibre/maplibre-react-native";

export type MapLayerKind = "topo" | "hybrid" | "terrain";

export const MAP_LAYER_ORDER: MapLayerKind[] = ["topo", "hybrid", "terrain"];

export const MAP_LAYER_LABELS: Record<MapLayerKind, string> = {
  topo: "Topo",
  hybrid: "Hybrid",
  terrain: "Terrain",
};

export const USGS_TOPO_STYLE_URL =
  process.env.EXPO_PUBLIC_MAP_STYLE_URL ||
  "https://trailclaim.vercel.app/usgs-topo-style.json";

export const USGS_TOPO_TILES =
  "https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}";

// Crisp aerial satellite imagery (Esri World Imagery, globally reliable HTTP 200 up to zoom 17)
export const USGS_HYBRID_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

// Transparent place, peak, boundary & trail-area labels layered over satellite imagery for Hybrid mode
export const WORLD_HYBRID_LABELS_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";

// Crisp outdoor relief terrain with subtle green parklands & clean typography
export const OUTDOOR_TERRAIN_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}";

// Backwards-compatible alias
export const USGS_SATELLITE_TILES = USGS_HYBRID_TILES;

export const USGS_TOPO_STYLE: StyleSpecification = {
  version: 8,
  name: "Trailclaim USGS Topo",
  sources: {
    "usgs-topo": {
      type: "raster",
      tiles: [USGS_TOPO_TILES],
      tileSize: 256,
      minzoom: 0,
      maxzoom: 16,
      attribution: "USGS National Map Topo",
    },
  },
  layers: [
    {
      id: "usgs-topo-layer",
      type: "raster",
      source: "usgs-topo",
      paint: {
        "raster-saturation": -0.06,
        "raster-contrast": 0.06,
      },
    },
  ],
};

export const USGS_HYBRID_STYLE: StyleSpecification = {
  version: 8,
  name: "Trailclaim Satellite Hybrid",
  sources: {
    "world-imagery": {
      type: "raster",
      tiles: [USGS_HYBRID_TILES],
      tileSize: 256,
      minzoom: 0,
      maxzoom: 17,
      attribution: "Esri World Imagery",
    },
    "world-labels": {
      type: "raster",
      tiles: [WORLD_HYBRID_LABELS_TILES],
      tileSize: 256,
      minzoom: 0,
      maxzoom: 17,
      attribution: "Esri Reference Labels",
    },
  },
  layers: [
    {
      id: "world-imagery-layer",
      type: "raster",
      source: "world-imagery",
      paint: {
        "raster-contrast": 0.05,
      },
    },
    {
      id: "world-labels-layer",
      type: "raster",
      source: "world-labels",
      paint: {
        "raster-opacity": 0.92,
      },
    },
  ],
};

export const OUTDOOR_TERRAIN_STYLE: StyleSpecification = {
  version: 8,
  name: "Trailclaim Outdoor Terrain",
  sources: {
    "outdoor-terrain": {
      type: "raster",
      tiles: [OUTDOOR_TERRAIN_TILES],
      tileSize: 256,
      minzoom: 0,
      maxzoom: 17,
      attribution: "Esri Outdoor Terrain",
    },
  },
  layers: [
    {
      id: "outdoor-terrain-layer",
      type: "raster",
      source: "outdoor-terrain",
    },
  ],
};

export const USGS_SATELLITE_STYLE = USGS_HYBRID_STYLE;

export function getMapTileUrl(layer: MapLayerKind): string {
  if (layer === "hybrid") return USGS_HYBRID_TILES;
  if (layer === "terrain") return OUTDOOR_TERRAIN_TILES;
  return USGS_TOPO_TILES;
}

export function getMapOverlayTileUrl(layer: MapLayerKind): string | null {
  if (layer === "hybrid") return WORLD_HYBRID_LABELS_TILES;
  return null;
}

export function getMapStyle(layer: MapLayerKind): StyleSpecification {
  if (layer === "hybrid") return USGS_HYBRID_STYLE;
  if (layer === "terrain") return OUTDOOR_TERRAIN_STYLE;
  return USGS_TOPO_STYLE;
}

export function getMapAttribution(layer: MapLayerKind): string {
  if (layer === "hybrid") return "Satellite Hybrid · Esri · © OSM";
  if (layer === "terrain") return "Outdoor Terrain · USGS · © OSM";
  return "USGS Topo · © OSM · USFS";
}
