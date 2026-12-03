import { useEffect, useRef, type MutableRefObject } from "react";
import maplibregl from "maplibre-gl";
import type { Restaurant, Spot } from "@shared/types";
import { PLACE_KINDS, categoryIcon, categoryTone, placeKindFor } from "@/lib/format";
import type { Theme } from "@/context/AppContext";

interface MapViewProps {
  restaurants: Restaurant[];
  spots?: Spot[];
  center: { lat: number; lng: number };
  theme: Theme;
  selectedId: number | null;
  onSelect: (restaurant: Restaurant) => void;
  sponsoredIds?: number[];
  onSpot?: (spot: Spot) => void;
  onViewport?: (info: {
    ids: number[];
    center: { lat: number; lng: number };
    zoom: number;
  }) => void;
  userLocation: { lat: number; lng: number } | null;
  mapRef?: MutableRefObject<maplibregl.Map | null>;
}

const CARTO_API_KEY = "cb1_5kfc_1_ad169e607cf6d0b260064177";
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; CARTO';

function styleFor(theme: Theme): maplibregl.StyleSpecification {
  const dark = theme === "dark";
  return {
    version: 8,
    sources: {
      basemap: {
        type: "raster",
        tiles: [
          dark
            ? `https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=${CARTO_API_KEY}`
            : `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${CARTO_API_KEY}`,
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: OSM_ATTRIBUTION,
      },
    },
    layers: [
      {
        id: "background",
        type: "background",
        paint: { "background-color": dark ? "#111820" : "#F8F7F3" },
      },
      {
        id: "basemap",
        type: "raster",
        source: "basemap",
        paint: dark
          ? { "raster-saturation": -0.35, "raster-brightness-max": 0.72, "raster-contrast": 0.15 }
          : { "raster-saturation": -0.08 },
      },
    ],
  };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return map[char];
  });
}

export default function MapView({
  restaurants,
  spots = [],
  center,
  theme,
  selectedId,
  sponsoredIds = [],
  onSelect,
  onSpot,
  onViewport,
  userLocation,
  mapRef,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const internalRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const dataRef = useRef({ restaurants, spots, selectedId, sponsoredIds });
  const selectRef = useRef(onSelect);
  const spotRef = useRef(onSpot);
  const viewportRef = useRef(onViewport);
  const themeRef = useRef(theme);

  dataRef.current = { restaurants, spots, selectedId, sponsoredIds };
  selectRef.current = onSelect;
  spotRef.current = onSpot;
  viewportRef.current = onViewport;

  const renderMarkersRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (!containerRef.current || internalRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: styleFor(theme),
      center: [center.lng, center.lat],
      zoom: 13.5,
      minZoom: 10,
      maxZoom: 18,
      dragRotate: false,
      pitchWithRotate: false,
      attributionControl: { compact: true },
    });
    internalRef.current = map;
    if (mapRef) mapRef.current = map;
    map.touchZoomRotate.disableRotation();

    const renderMarkers = () => {
      const current = internalRef.current;
      if (!current) return;
      for (const marker of markersRef.current) marker.remove();
      markersRef.current = [];

      const { restaurants: list, spots: spotList, selectedId: activeId, sponsoredIds: sponsored } =
        dataRef.current;
      const cellSize = 76;
      const buckets = new Map<string, Restaurant[]>();

      for (const restaurant of list) {
        const point = current.project([restaurant.lng, restaurant.lat]);
        const key = `${Math.floor(point.x / cellSize)}:${Math.floor(point.y / cellSize)}`;
        const bucket = buckets.get(key);
        if (bucket) bucket.push(restaurant);
        else buckets.set(key, [restaurant]);
      }

      for (const bucket of buckets.values()) {
        const hasSelected = bucket.some((restaurant) => restaurant.id === activeId);
        if (bucket.length > 1 && !hasSelected) {
          const lat = bucket.reduce((sum, item) => sum + item.lat, 0) / bucket.length;
          const lng = bucket.reduce((sum, item) => sum + item.lng, 0) / bucket.length;
          const element = document.createElement("button");
          element.type = "button";
          element.className = "mi-marker";
          element.innerHTML = `<span class="mi-cluster">${bucket.length}</span>`;
          element.addEventListener("click", (event) => {
            event.stopPropagation();
            const mapInstance = internalRef.current;
            if (!mapInstance) return;
            const bounds = new maplibregl.LngLatBounds();
            for (const item of bucket) bounds.extend([item.lng, item.lat]);
            mapInstance.fitBounds(bounds, { padding: 90, maxZoom: 16, duration: 700 });
          });
          const marker = new maplibregl.Marker({ element, anchor: "center" })
            .setLngLat([lng, lat])
            .addTo(current);
          markersRef.current.push(marker);
          continue;
        }

        for (const restaurant of bucket) {
          const active = restaurant.id === activeId;
          const sponsoredPin = sponsored.includes(restaurant.id);
          const kind = placeKindFor(restaurant);
          const element = document.createElement("button");
          element.type = "button";
          element.className = "mi-marker";
          element.setAttribute(
            "aria-label",
            `${PLACE_KINDS[kind].label}${sponsoredPin ? " sponsorise" : ""} : ${restaurant.name}`,
          );
          element.innerHTML = `<span class="mi-pin ${active ? "mi-pin--active" : ""} ${
            sponsoredPin ? "mi-pin--sponsored" : ""
          }" style="--mi-tone:${
            PLACE_KINDS[kind].tone
          }"><span class="mi-pin__icon">${PLACE_KINDS[kind].icon}</span><span class="mi-pin__label">${escapeHtml(
            restaurant.name,
          )}</span></span>`;
          element.addEventListener("click", (event) => {
            event.stopPropagation();
            selectRef.current(restaurant);
          });
          const marker = new maplibregl.Marker({ element, anchor: "center" })
            .setLngLat([restaurant.lng, restaurant.lat])
            .addTo(current);
          markersRef.current.push(marker);
        }
      }

      /* Spots photogeniques : affiches a partir d'un zoom de quartier. */
      if (current.getZoom() >= 11.8) {
        for (const spot of spotList) {
          if (spot.lat === null || spot.lng === null) continue;
          const element = document.createElement("button");
          element.type = "button";
          element.className = "mi-marker";
          element.setAttribute("aria-label", `Spot photo : ${spot.name}`);
          element.innerHTML = `<span class="mi-pin mi-pin--spot" style="--mi-tone:${PLACE_KINDS.spot.tone}"><span class="mi-pin__icon">${PLACE_KINDS.spot.icon}</span><span class="mi-pin__label">${escapeHtml(
            spot.name,
          )}</span></span>`;
          element.addEventListener("click", (event) => {
            event.stopPropagation();
            spotRef.current?.(spot);
          });
          const marker = new maplibregl.Marker({ element, anchor: "center" })
            .setLngLat([spot.lng, spot.lat])
            .addTo(current);
          markersRef.current.push(marker);
        }
      }
    };

    const reportViewport = () => {
      const current = internalRef.current;
      if (!current || !viewportRef.current) return;
      const bounds = current.getBounds();
      const ids = dataRef.current.restaurants
        .filter((restaurant) => bounds.contains([restaurant.lng, restaurant.lat]))
        .map((restaurant) => restaurant.id);
      const mapCenter = current.getCenter();
      viewportRef.current({
        ids,
        center: { lat: mapCenter.lat, lng: mapCenter.lng },
        zoom: current.getZoom(),
      });
    };

    renderMarkersRef.current = renderMarkers;
    map.on("load", () => {
      renderMarkers();
      reportViewport();
    });
    map.on("moveend", () => {
      renderMarkers();
      reportViewport();
    });
    map.on("zoomend", renderMarkers);

    return () => {
      for (const marker of markersRef.current) marker.remove();
      markersRef.current = [];
      map.remove();
      internalRef.current = null;
      if (mapRef) mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = internalRef.current;
    if (!map) return;
    if (themeRef.current !== theme) {
      themeRef.current = theme;
      map.setStyle(styleFor(theme));
    }
  }, [theme]);

  useEffect(() => {
    renderMarkersRef.current();
  }, [restaurants, spots, selectedId, sponsoredIds.join(",")]);

  useEffect(() => {
    const map = internalRef.current;
    if (!map) return;
    map.flyTo({ center: [center.lng, center.lat], duration: 700 });
  }, [center.lat, center.lng]);

  const userMarkerRef = useRef<maplibregl.Marker | null>(null);

  useEffect(() => {
    const map = internalRef.current;
    if (!map) return;
    if (!userLocation) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }
    if (!userMarkerRef.current) {
      const element = document.createElement("div");
      element.className = "mi-user";
      userMarkerRef.current = new maplibregl.Marker({ element, anchor: "center" });
    }
    userMarkerRef.current.setLngLat([userLocation.lng, userLocation.lat]).addTo(map);
  }, [userLocation]);

  return <div ref={containerRef} className="map-root" />;
}
