import type { StyleSpecification } from "@maplibre/maplibre-react-native";

export type MapLayerKind = "topo" | "satellite";

export const USGS_TOPO_STYLE_URL =
  process.env.EXPO_PUBLIC_MAP_STYLE_URL ||
  "https://trailclaim.vercel.app/usgs-topo-style.json";

export const USGS_TOPO_TILES =
  "https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}";

export const USGS_SATELLITE_TILES =
  "https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}";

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
    },
  ],
};

export const USGS_SATELLITE_STYLE: StyleSpecification = {
  version: 8,
  name: "Trailclaim USGS Satellite",
  sources: {
    "usgs-satellite": {
      type: "raster",
      tiles: [USGS_SATELLITE_TILES],
      tileSize: 256,
      minzoom: 0,
      maxzoom: 16,
      attribution: "USGS National Map Imagery",
    },
  },
  layers: [
    {
      id: "usgs-satellite-layer",
      type: "raster",
      source: "usgs-satellite",
    },
  ],
};
