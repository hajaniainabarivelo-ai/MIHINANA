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
  radiusKm?: number;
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

/** Cercle geodesique approximatif, suffisant pour un perimetre visuel. */
function radiusFeature(lat: number, lng: number, radiusKm: number) {
  const points: [number, number][] = [];
  const earthRadius = 6371;
  const angular = radiusKm / earthRadius;
  const lat1 = (lat * Math.PI) / 180;
  const lng1 = (lng * Math.PI) / 180;
  for (let index = 0; index <= 72; index++) {
    const bearing = (index / 72) * Math.PI * 2;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(angular) + Math.cos(lat1) * Math.sin(angular) * Math.cos(bearing),
    );
    const lng2 =
      lng1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angular) * Math.cos(lat1),
        Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2),
      );
    points.push([(lng2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
  }
  return {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "Polygon" as const, coordinates: [points] },
  };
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
  radiusKm = 0,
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
          const spotCount = spotList.filter(
            (spot) =>
              spot.restaurantId === restaurant.id && spot.lat !== null && spot.lng !== null,
          ).length;
          const element = document.createElement("button");
          element.type = "button";
          element.className = "mi-marker";
          element.setAttribute(
            "aria-label",
            `${PLACE_KINDS[kind].label}${sponsoredPin ? " sponsorise" : ""} : ${restaurant.name}${
              spotCount ? `, ${spotCount} spot${spotCount > 1 ? "s" : ""} photo` : ""
            }`,
          );
          const brand = restaurant.logo
            ? `<img class="mi-pin__logo" src="${escapeHtml(restaurant.logo)}" alt="" />`
            : `<span class="mi-pin__icon">${PLACE_KINDS[kind].icon}</span>`;
          const spotBadge = spotCount
            ? `<span class="mi-pin__spot-badge" title="${spotCount} spot${
                spotCount > 1 ? "s" : ""
              } photo">${PLACE_KINDS.spot.icon}${spotCount > 1 ? `<b>${spotCount}</b>` : ""}</span>`
            : "";
          element.innerHTML = `<span class="mi-pin ${active ? "mi-pin--active" : ""} ${
            sponsoredPin ? "mi-pin--sponsored" : ""
          }" style="--mi-tone:${
            PLACE_KINDS[kind].tone
          }">${brand}<span class="mi-pin__label">${escapeHtml(
            restaurant.name,
          )}</span>${spotBadge}</span>`;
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

      /*
       * Les spots photo restent attaches au restaurant selectionne.
       * On les dispose en petit cercle autour de son logo : pas de pin
       * isolee qui pourrait etre confondue avec le restaurant voisin.
       */
      const activeRestaurant = list.find((restaurant) => restaurant.id === activeId);
      if (activeRestaurant) {
        const activeSpots = spotList.filter(
          (spot) =>
            spot.restaurantId === activeRestaurant.id && spot.lat !== null && spot.lng !== null,
        );
        activeSpots.forEach((spot, index) => {
          const angle = -Math.PI / 2 + (Math.PI * 2 * index) / Math.max(1, activeSpots.length);
          const radius = activeSpots.length === 1 ? 32 : 38;
          const offset: [number, number] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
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
          const marker = new maplibregl.Marker({ element, anchor: "center", offset })
            .setLngLat([activeRestaurant.lng, activeRestaurant.lat])
            .addTo(current);
          markersRef.current.push(marker);
        });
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

  useEffect(() => {
    const map = internalRef.current;
    if (!map) return;
    const syncRadius = () => {
      if (!map.isStyleLoaded()) return;
      const data =
        userLocation && radiusKm > 0
          ? radiusFeature(userLocation.lat, userLocation.lng, radiusKm)
          : { type: "FeatureCollection" as const, features: [] };
      const source = map.getSource("user-radius") as
        | (maplibregl.GeoJSONSource & { setData: (value: unknown) => void })
        | undefined;
      if (source) source.setData(data);
      else map.addSource("user-radius", { type: "geojson", data: data as never });
      if (!map.getLayer("user-radius-fill")) {
        map.addLayer({
          id: "user-radius-fill",
          type: "fill",
          source: "user-radius",
          paint: { "fill-color": "#167C63", "fill-opacity": 0.08 },
        });
      }
      if (!map.getLayer("user-radius-line")) {
        map.addLayer({
          id: "user-radius-line",
          type: "line",
          source: "user-radius",
          paint: { "line-color": "#167C63", "line-opacity": 0.55, "line-width": 1.5 },
        });
      }
    };
    syncRadius();
    map.on("style.load", syncRadius);
    map.on("load", syncRadius);
    return () => {
      map.off("style.load", syncRadius);
      map.off("load", syncRadius);
    };
  }, [radiusKm, userLocation?.lat, userLocation?.lng, theme]);

  return <div ref={containerRef} className="map-root" />;
}
