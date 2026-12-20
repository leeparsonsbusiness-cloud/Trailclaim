import type { StyleSpecification } from "@maplibre/maplibre-react-native";

export const USGS_TOPO_STYLE_URL =
  process.env.EXPO_PUBLIC_MAP_STYLE_URL ||
  "https://trailclaim.vercel.app/usgs-topo-style.json";

export const USGS_TOPO_STYLE: StyleSpecification = {
  version: 8,
  name: "Trailclaim USGS Topo",
  sources: {
    "usgs-topo": {
      type: "raster",
      tiles: [
        "https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}",
      ],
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
