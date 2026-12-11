import { useEffect, useRef, useState } from "react";
import mapboxgl, { type Map as MapboxMap } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import {
  AlertTriangle,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock3,
  CloudRain,
  Compass,
  LoaderCircle,
  LocateFixed,
  MapPin,
  Menu,
  Navigation,
  Play,
  Route,
  Search,
  ShieldCheck,
  SkipForward,
  X,
} from "lucide-react";

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;

type LocationOption = {
  name: string;
  fullName: string;
  coordinates: [number, number];
};

const PLACES: LocationOption[] = [
  { name: "Indiranagar", fullName: "Indiranagar, Bengaluru", coordinates: [77.6408, 12.9784] },
  { name: "Koramangala", fullName: "Koramangala, Bengaluru", coordinates: [77.6245, 12.9352] },
  { name: "MG Road", fullName: "MG Road, Bengaluru", coordinates: [77.6067, 12.9756] },
  { name: "Bellandur", fullName: "Bellandur, Bengaluru", coordinates: [77.6781, 12.9255] },
  { name: "HSR Layout", fullName: "HSR Layout, Bengaluru", coordinates: [77.6382, 12.9116] },
  { name: "Whitefield", fullName: "Whitefield, Bengaluru", coordinates: [77.7499, 12.9698] },
];

type DirectionRoute = {
  geometry: { type: "LineString"; coordinates: [number, number][] };
  duration: number;
  distance: number;
  steps: DirectionStep[];
};

type DirectionStep = {
  instruction: string;
  distance: number;
  duration: number;
  location: [number, number];
};

type RouteOption = DirectionRoute & {
  exposure: number;
  hazardSegments: [number, number][][];
};

function emptyFeatureCollection() {
  return { type: "FeatureCollection", features: [] } as any;
}

function LocationSearch({
  label,
  value,
  onSelect,
  onUseCurrentLocation,
  locating = false,
}: {
  label: string;
  value: LocationOption;
  onSelect: (location: LocationOption) => void;
  onUseCurrentLocation?: () => void;
  locating?: boolean;
}) {
  const [query, setQuery] = useState(value.name);
  const [suggestions, setSuggestions] = useState<LocationOption[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => setQuery(value.name), [value]);

  useEffect(() => {
    if (!open || query.trim().length < 2 || query === value.name) {
      setSuggestions(
        query === value.name ? PLACES.filter((place) => place.name !== value.name) : [],
      );
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSuggestions(
        PLACES.filter(
          (place) =>
            place.name.toLowerCase().includes(query.toLowerCase()) && place.name !== value.name,
        ),
      );
      setLoading(true);
      fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?autocomplete=true&country=in&limit=5&proximity=77.626,12.963&types=place,locality,neighborhood,address,poi&access_token=${MAPBOX_TOKEN}`,
        { signal: controller.signal },
      )
        .then((response) => {
          if (!response.ok) throw new Error("Search unavailable");
          return response.json();
        })
        .then((data) => {
          setSuggestions(
            (data.features || []).map((feature: any) => ({
              name: feature.text,
              fullName: feature.place_name,
              coordinates: feature.center as [number, number],
            })),
          );
        })
        .catch((error) => {
          if (error.name !== "AbortError") setSuggestions([]);
        })
        .finally(() => setLoading(false));
    }, 280);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, open, value.name]);

  return (
    <div className="location-search">
      <label>
        <span>{label}</span>
        <div className="location-input">
          <Search size={13} />
          <input
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => window.setTimeout(() => setOpen(false), 150)}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            aria-label={`${label} location`}
            autoComplete="off"
          />
          {(loading || locating) && <LoaderCircle className="search-spinner" size={13} />}
        </div>
      </label>
      {open && (Boolean(onUseCurrentLocation) || suggestions.length > 0) && (
        <div
          className="location-suggestions"
          onWheel={(event) => event.stopPropagation()}
          onTouchMove={(event) => event.stopPropagation()}
        >
          {onUseCurrentLocation && (
            <button
              className="current-location-option"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onUseCurrentLocation();
                setOpen(false);
              }}
              disabled={locating}
            >
              {locating ? (
                <LoaderCircle className="search-spinner" size={13} />
              ) : (
                <LocateFixed size={13} />
              )}
              <span>
                <strong>{locating ? "Locating…" : "Use current location"}</strong>
                <small>Use this device's GPS position</small>
              </span>
            </button>
          )}
          {suggestions.map((suggestion, index) => (
            <button
              key={`${suggestion.fullName}-${index}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onSelect(suggestion);
                setQuery(suggestion.name);
                setOpen(false);
              }}
            >
              <MapPin size={13} />
              <span>
                <strong>{suggestion.name}</strong>
                <small>{suggestion.fullName}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function RainChart({ rainfall }: { rainfall: number }) {
  const values = [
    rainfall,
    Math.max(0, Math.round(rainfall * 0.8)),
    Math.max(0, Math.round(rainfall * 0.55)),
  ];
  const hourlyValues = [
    values[0],
    Math.round(rainfall * 1.18),
    Math.round(rainfall * 0.92),
    values[1],
    Math.round(rainfall * 0.98),
    Math.round(rainfall * 0.68),
    values[2],
  ].map((value) => Math.min(80, value));
  const points = hourlyValues.map((value, index) => ({
    x: 10 + index * (260 / 6),
    y: 57 - (value / 80) * 46,
  }));
  const curvePath = points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1];
    const controlX = (point.x - previous.x) * 0.36;
    return `${path} C ${previous.x + controlX} ${previous.y}, ${point.x - controlX} ${point.y}, ${point.x} ${point.y}`;
  }, "");
  const areaPath = `${curvePath} L 270 61 L 10 61 Z`;
  const timeLabels = ["Now", "+3h", "+6h"];
  return (
    <div
      className="rain-chart"
      aria-label={`Simulated rainfall forecast: ${values[0]} millimetres per hour now, ${values[1]} in 3 hours, and ${values[2]} in 6 hours`}
    >
      <svg viewBox="0 0 280 66" role="img">
        <title>
          Simulated forecast: {values[0]} millimetres per hour now, {values[1]} in 3 hours, and{" "}
          {values[2]} in 6 hours
        </title>
        <defs>
          <linearGradient id="rainSparkFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a9e7cc" stopOpacity=".38" />
            <stop offset="100%" stopColor="#ecfdf5" stopOpacity=".04" />
          </linearGradient>
        </defs>
        <path className="chart-fade" d={areaPath} />
        <path className="chart-curve" d={curvePath} />
      </svg>
      <div className="chart-baseline" aria-hidden="true">
        {timeLabels.map((label, index) => (
          <span key={label}>
            <small>{label}</small>
            <strong>{values[index]} mm/hr</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

function AppLogo() {
  return (
    <div className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 32 32">
        <path d="M8 7.5 16 3l8 4.5v9L16 21l-8-4.5v-9Z" />
        <path d="M8 15.5 16 20l8-4.5v9L16 29l-8-4.5v-9Z" opacity=".52" />
      </svg>
    </div>
  );
}

export default function App() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const routeEndpointsRef = useRef("");
  const [rainfall, setRainfall] = useState(32);
  const [fromLocation, setFromLocation] = useState<LocationOption>(PLACES[0]);
  const [toLocation, setToLocation] = useState<LocationOption>(PLACES[1]);
  const [routeOptions, setRouteOptions] = useState<RouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [routeStatus, setRouteStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [routeError, setRouteError] = useState("");
  const [navigationActive, setNavigationActive] = useState(false);
  const [navigationStepIndex, setNavigationStepIndex] = useState(0);
  const [routePlannerExpanded, setRoutePlannerExpanded] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [locatingUser, setLocatingUser] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [mapLoaded, setMapLoaded] = useState(false);
  const rainfallLevel =
    rainfall <= 15 ? "Light" : rainfall <= 35 ? "Moderate" : rainfall <= 55 ? "Heavy" : "Extreme";
  const rainfallTone = rainfallLevel.toLowerCase();

  useEffect(() => {
    if (!MAPBOX_TOKEN || !mapContainer.current || mapRef.current) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;

    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/light-v11",
      center: [77.626, 12.963],
      zoom: 11.8,
      minZoom: 10,
      attributionControl: false,
    });

    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "bottom-right");

    map.on("load", () => {
      const paintIfPresent = (layer: string, property: string, value: string) => {
        if (map.getLayer(layer)) map.setPaintProperty(layer, property as any, value);
      };
      paintIfPresent("land", "background-color", "#f7f4ee");
      paintIfPresent("water", "fill-color", "#a9dded");
      paintIfPresent("landuse", "fill-color", "#e5f0e7");
      paintIfPresent("national-park", "fill-color", "#d8ebdc");
      paintIfPresent("road-street", "line-color", "#ffffff");
      paintIfPresent("road-secondary-tertiary", "line-color", "#fffdf7");
      paintIfPresent("road-primary", "line-color", "#fff4cf");

      map.addSource("route-options", { type: "geojson", data: emptyFeatureCollection() });
      map.addSource("selected-route", { type: "geojson", data: emptyFeatureCollection() });
      map.addSource("flooded-route-segments", {
        type: "geojson",
        data: emptyFeatureCollection(),
      });
      map.addSource("route-indicator", { type: "geojson", data: emptyFeatureCollection() });
      map.addLayer({
        id: "route-options-casing",
        type: "line",
        source: "route-options",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#ffffff", "line-width": 7, "line-opacity": 0.8 },
      });
      map.addLayer({
        id: "route-options-line",
        type: "line",
        source: "route-options",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#789da8",
          "line-width": 3.5,
          "line-opacity": 0.48,
          "line-dasharray": [2, 1.4],
        },
      });
      map.addLayer({
        id: "selected-route-casing",
        type: "line",
        source: "selected-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#ffffff",
          "line-width": 10,
          "line-opacity": 0.96,
          "line-opacity-transition": { duration: 240, delay: 0 },
        },
      });
      map.addLayer({
        id: "selected-route-line",
        type: "line",
        source: "selected-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#0b7486",
          "line-width": 6,
          "line-opacity": 1,
          "line-opacity-transition": { duration: 240, delay: 0 },
        },
      });
      map.addLayer({
        id: "flooded-route-segments",
        type: "line",
        source: "flooded-route-segments",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#dc625d",
          "line-width": 6.5,
          "line-opacity": 0.95,
          "line-dasharray": [0.65, 0.8],
        },
      });
      map.addLayer({
        id: "route-indicator",
        type: "circle",
        source: "route-indicator",
        paint: {
          "circle-radius": 4.5,
          "circle-color": "#ffffff",
          "circle-stroke-width": 2.5,
          "circle-stroke-color": "#0b7486",
          "circle-opacity": 0.95,
        },
      });

      setMapLoaded(true);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapLoaded) return;
    const map = mapRef.current;
    const controller = new AbortController();
    setRouteStatus("loading");
    setRouteError("");
    setSelectedRouteIndex(0);
    setNavigationActive(false);
    setNavigationStepIndex(0);

    const clearRoutes = () => {
      setRouteOptions([]);
      for (const sourceId of [
        "route-options",
        "selected-route",
        "flooded-route-segments",
        "route-indicator",
      ]) {
        (map?.getSource(sourceId) as mapboxgl.GeoJSONSource | undefined)?.setData(
          emptyFeatureCollection(),
        );
      }
    };
    const endpointKey = `${fromLocation.coordinates.join(",")}:${toLocation.coordinates.join(",")}`;
    if (routeEndpointsRef.current !== endpointKey) {
      clearRoutes();
      routeEndpointsRef.current = endpointKey;
    }

    if (
      fromLocation.coordinates[0] === toLocation.coordinates[0] &&
      fromLocation.coordinates[1] === toLocation.coordinates[1]
    ) {
      setRouteStatus("error");
      setRouteError("Choose two different locations to see available routes.");
      return;
    }

    const fitBestRoute = (route: DirectionRoute) => {
      const allCoordinates = route.geometry.coordinates;
      const bounds = allCoordinates.reduce(
        (box, coordinate) => box.extend(coordinate),
        new mapboxgl.LngLatBounds(allCoordinates[0], allCoordinates[0]),
      );
      map?.fitBounds(bounds, {
        padding:
          window.innerWidth <= 780
            ? { top: 100, right: 40, bottom: 320, left: 40 }
            : { top: 110, right: 80, bottom: 180, left: 470 },
        maxZoom: 14,
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1000,
      });
    };

    const searchRoutes = async () => {
      try {
        const response = await fetch("/api/routes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            from: fromLocation.coordinates,
            to: toLocation.coordinates,
            destination: toLocation.name,
            rainfall,
          }),
          signal: controller.signal,
        });
        const { routes, error } = await response.json();
        if (!response.ok) throw new Error(error);
        if (controller.signal.aborted) return;
        const finalRoutes: RouteOption[] = routes;
        setRouteOptions(finalRoutes);
        setSelectedRouteIndex(0);
        setRouteStatus("ready");
        if (finalRoutes[0]) fitBestRoute(finalRoutes[0]);
      } catch (error: any) {
        if (controller.signal.aborted) return;
        clearRoutes();
        setRouteStatus("error");
        setRouteError(error.message || "We could not generate a route. Try nearby locations.");
      }
    };

    const timer = window.setTimeout(searchRoutes, 420);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [fromLocation, toLocation, mapLoaded, rainfall]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapLoaded || !map) return;
    const selectedRoute = routeOptions[selectedRouteIndex];
    const optionFeatures = routeOptions.map((route, index) => ({
      type: "Feature",
      properties: { index },
      geometry: route.geometry,
    }));
    (map.getSource("route-options") as mapboxgl.GeoJSONSource)?.setData({
      type: "FeatureCollection",
      features: optionFeatures,
    } as any);
    (map.getSource("selected-route") as mapboxgl.GeoJSONSource)?.setData(
      selectedRoute
        ? ({ type: "Feature", properties: {}, geometry: selectedRoute.geometry } as any)
        : emptyFeatureCollection(),
    );
    (map.getSource("flooded-route-segments") as mapboxgl.GeoJSONSource)?.setData({
      type: "FeatureCollection",
      features: (selectedRoute?.hazardSegments || []).map((segment) => ({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: segment },
      })),
    } as any);
  }, [routeOptions, selectedRouteIndex, mapLoaded]);

  useEffect(() => {
    const map = mapRef.current;
    const route = routeOptions[selectedRouteIndex];
    if (!mapLoaded || !map || !route) return;
    const source = map.getSource("route-indicator") as mapboxgl.GeoJSONSource | undefined;
    const coordinates = route.geometry.coordinates;
    if (!source || coordinates.length < 2) return;

    const updatePoint = (coordinate: [number, number]) =>
      source.setData({
        type: "Feature",
        properties: {},
        geometry: { type: "Point", coordinates: coordinate },
      } as any);

    if (navigationActive) {
      const step = route.steps[navigationStepIndex];
      const coordinate = step?.location || coordinates[0];
      const nextCoordinate =
        route.steps[Math.min(navigationStepIndex + 1, route.steps.length - 1)]?.location ||
        coordinates[Math.min(1, coordinates.length - 1)];
      const bearing =
        (Math.atan2(nextCoordinate[0] - coordinate[0], nextCoordinate[1] - coordinate[1]) * 180) /
        Math.PI;
      updatePoint(coordinate);
      map.easeTo({
        center: coordinate,
        zoom: 15.7,
        pitch: 48,
        bearing,
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 850,
      });
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      updatePoint(coordinates[0]);
      return;
    }

    let animationFrame = 0;
    const startedAt = performance.now();
    const animate = (time: number) => {
      const progress = ((time - startedAt) % 7000) / 7000;
      const position = progress * (coordinates.length - 1);
      const index = Math.min(coordinates.length - 2, Math.floor(position));
      const localProgress = position - index;
      const start = coordinates[index];
      const end = coordinates[index + 1];
      updatePoint([
        start[0] + (end[0] - start[0]) * localProgress,
        start[1] + (end[1] - start[1]) * localProgress,
      ]);
      animationFrame = requestAnimationFrame(animate);
    };
    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [routeOptions, selectedRouteIndex, mapLoaded, navigationActive, navigationStepIndex]);

  useEffect(() => {
    setNavigationActive(false);
    setNavigationStepIndex(0);
  }, [fromLocation, toLocation, selectedRouteIndex]);

  const locateUser = () => {
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) =>
        mapRef.current?.flyTo({ center: [coords.longitude, coords.latitude], zoom: 14 }),
      () => mapRef.current?.flyTo({ center: [77.626, 12.963], zoom: 12.2 }),
    );
  };

  const useCurrentLocation = () => {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Current location is not supported by this browser.");
      return;
    }

    setLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setFromLocation({
          name: "Current location",
          fullName: "Your current GPS location",
          coordinates: [coords.longitude, coords.latitude],
        });
        setLocatingUser(false);
      },
      (error) => {
        setLocatingUser(false);
        setLocationError(
          error.code === error.PERMISSION_DENIED
            ? "Location permission was denied. Allow access and try again."
            : "Your current location could not be detected. Try again.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const selectedNavigationRoute = routeOptions[selectedRouteIndex];
  const hasFloodAvoidingRoute = routeOptions[0]?.exposure === 0;
  const selectedRouteHasExposure = (selectedNavigationRoute?.exposure || 0) > 0;
  const navigationSteps = selectedNavigationRoute?.steps || [];
  const currentNavigationStep = navigationSteps[navigationStepIndex];
  const nextNavigationStep = navigationSteps[navigationStepIndex + 1];
  const navigationRemainingDistance = navigationSteps
    .slice(navigationStepIndex)
    .reduce((total, step) => total + step.distance, 0);
  const navigationRemainingDuration = navigationSteps
    .slice(navigationStepIndex)
    .reduce((total, step) => total + step.duration, 0);
  const navigationProgress =
    navigationSteps.length > 1 ? navigationStepIndex / (navigationSteps.length - 1) : 1;

  const startNavigation = () => {
    if (!selectedNavigationRoute || navigationSteps.length === 0) return;
    setRoutePlannerExpanded(true);
    setNavigationStepIndex(0);
    setNavigationActive(true);
  };

  const stopNavigation = () => {
    setNavigationActive(false);
    setNavigationStepIndex(0);
    const route = routeOptions[selectedRouteIndex];
    if (!route || !mapRef.current) return;
    const bounds = route.geometry.coordinates.reduce(
      (box, coordinate) => box.extend(coordinate),
      new mapboxgl.LngLatBounds(route.geometry.coordinates[0], route.geometry.coordinates[0]),
    );
    mapRef.current.fitBounds(bounds, {
      padding:
        window.innerWidth <= 780
          ? { top: 90, right: 35, bottom: 270, left: 35 }
          : { top: 100, right: 70, bottom: 160, left: 460 },
      maxZoom: 14,
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 850,
    });
  };

  const advanceNavigation = () => {
    if (navigationStepIndex >= navigationSteps.length - 1) {
      stopNavigation();
      return;
    }
    setNavigationStepIndex((index) => index + 1);
  };

  return (
    <main className={`app-shell ${navigationActive ? "navigation-active" : ""}`}>
      <header className="topbar">
        <button
          className="mobile-menu"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open dashboard"
        >
          <Menu size={20} />
        </button>
        <a className="brand" href="#" aria-label="Hydromap home">
          <AppLogo />
          <div>
            <span>HYDROMAP</span>
            <small>Urban flood intelligence</small>
          </div>
        </a>
        <div className="topbar-status">
          <span className="status-dot" />
          <span>Simulation active</span>
        </div>
        <button className="city-button">
          <MapPin size={15} />
          Bengaluru
          <ChevronDown size={14} />
        </button>
      </header>

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="mobile-sidebar-head">
          <span>Flood dashboard</span>
          <button onClick={() => setSidebarOpen(false)} aria-label="Close dashboard">
            <X size={19} />
          </button>
        </div>

        <section className="weather-summary">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Simulated conditions</p>
              <h2>Rainfall overview</h2>
            </div>
            <div className="weather-icon">
              <CloudRain size={21} />
            </div>
          </div>
          <div className="rainfall-value">
            <strong>{rainfall}</strong>
            <div>
              <span>mm/hr</span>
              <small>{rainfallLevel} rainfall</small>
            </div>
          </div>
          <p className="rainfall-explanation">
            mm/hr means the amount of rain falling in one hour.
          </p>
          <RainChart rainfall={rainfall} />
          <div className={`simulation-control intensity-${rainfallTone}`}>
            <div className="simulation-header">
              <div className="simulation-icon">
                <CloudRain size={17} />
              </div>
              <div>
                <label htmlFor="rainfall">Rainfall simulator</label>
                <small>Adjust forecast intensity</small>
              </div>
              <span className="simulation-value">
                <strong>{rainfall}</strong>
                <small>mm/h</small>
              </span>
            </div>
            <div className="simulation-status">
              <span className="intensity-pill">
                <i />
                {rainfallLevel}
              </span>
            </div>
            <input
              id="rainfall"
              type="range"
              min="0"
              max="80"
              value={rainfall}
              onChange={(event) => setRainfall(Number(event.target.value))}
              style={{ "--range-progress": `${(rainfall / 80) * 100}%` } as React.CSSProperties}
            />
            <div className="range-labels">
              <span>Light</span>
              <span>Moderate</span>
              <span>Heavy</span>
              <span>Extreme</span>
            </div>
            <div className="simulated-note" aria-live="polite">
              <Compass size={13} />
              <span>Rainfall changes trigger a new route analysis</span>
            </div>
          </div>
        </section>
      </aside>

      {sidebarOpen && (
        <button
          className="sidebar-scrim"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close dashboard"
        />
      )}

      <section className="map-area" aria-label="Bengaluru route map">
        <div ref={mapContainer} className="map-container" />
        {!mapLoaded && (
          <div className="map-loader">
            <span />
            {MAPBOX_TOKEN ? "Loading route map" : "Set VITE_MAPBOX_TOKEN in .env and restart Vite."}
          </div>
        )}

        <div className="map-title-card">
          <div>
            <p className="eyebrow">Bengaluru urban area</p>
            <h1>Route map</h1>
          </div>
          <span className="sim-label">SIMULATED</span>
        </div>

        <div className="map-actions">
          <button onClick={locateUser} aria-label="Go to my location" title="Go to my location">
            <LocateFixed size={18} />
          </button>
        </div>

        <div
          className={`route-planner ${navigationActive ? "navigation-panel" : ""} ${
            !navigationActive && !routePlannerExpanded ? "route-planner-collapsed" : ""
          }`}
        >
          {!navigationActive && (
            <button
              className="route-panel-toggle"
              onClick={() => setRoutePlannerExpanded((expanded) => !expanded)}
              aria-expanded={routePlannerExpanded}
              aria-label={routePlannerExpanded ? "Collapse route planner" : "Expand route planner"}
            >
              <span className="route-panel-grip" aria-hidden="true" />
              <span className="route-panel-toggle-copy">
                <span className="compact-route-location">
                  <small>From</small>
                  <strong>{fromLocation.name}</strong>
                </span>
                <ChevronRight size={13} />
                <span className="compact-route-location">
                  <small>To</small>
                  <strong>{toLocation.name}</strong>
                </span>
                <span className="compact-route-go">Go</span>
              </span>
              {routePlannerExpanded ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
            </button>
          )}
          <div className="route-planner-content">
            {navigationActive && currentNavigationStep ? (
              <>
                <div className="navigation-instruction">
                  <div className="navigation-turn-icon">
                    {navigationStepIndex === navigationSteps.length - 1 ? (
                      <MapPin size={24} />
                    ) : (
                      <ArrowUp size={25} />
                    )}
                  </div>
                  <div>
                    <p className="eyebrow">
                      Step {navigationStepIndex + 1} of {navigationSteps.length}
                    </p>
                    <h2>{currentNavigationStep.instruction}</h2>
                  </div>
                  <button onClick={stopNavigation} aria-label="End navigation">
                    <X size={18} />
                  </button>
                </div>
                <div className="navigation-progress" aria-hidden="true">
                  <span style={{ width: `${navigationProgress * 100}%` }} />
                </div>
                {selectedRouteHasExposure && (
                  <div className="navigation-risk-warning" role="status">
                    <AlertTriangle size={14} />
                    Route includes simulated high-risk sections
                  </div>
                )}
                <div className="navigation-summary">
                  <div>
                    <strong>{Math.max(1, Math.round(navigationRemainingDuration / 60))} min</strong>
                    <span>
                      {navigationRemainingDistance >= 1000
                        ? `${(navigationRemainingDistance / 1000).toFixed(1)} km`
                        : `${Math.round(navigationRemainingDistance)} m`}{" "}
                      remaining
                    </span>
                  </div>
                  <div className="navigation-next">
                    <span>{nextNavigationStep ? "Then" : "Destination"}</span>
                    <strong>
                      {nextNavigationStep?.instruction || `Arrive at ${toLocation.name}`}
                    </strong>
                  </div>
                  <button className="navigation-next-button" onClick={advanceNavigation}>
                    {navigationStepIndex === navigationSteps.length - 1 ? (
                      <>
                        <X size={16} /> Finish
                      </>
                    ) : (
                      <>
                        <SkipForward size={16} /> Next
                      </>
                    )}
                  </button>
                </div>
                <p className="navigation-simulation-note">
                  {selectedRouteHasExposure ? "Lowest-exposure available" : "Clear in simulation"}{" "}
                  preview · Advance steps to simulate progress
                </p>
              </>
            ) : (
              <>
                <div className="route-heading">
                  <div className="route-heading-icon">
                    <Route size={19} />
                  </div>
                  <div>
                    <p className="eyebrow">Safer navigation</p>
                    <h2>Plan your route</h2>
                  </div>
                </div>
                <div className="route-fields">
                  <span className="route-line-decor">
                    <i />
                    <i />
                  </span>
                  <LocationSearch
                    label="From"
                    value={fromLocation}
                    onSelect={(location) => {
                      setLocationError("");
                      setFromLocation(location);
                    }}
                    onUseCurrentLocation={useCurrentLocation}
                    locating={locatingUser}
                  />
                  <LocationSearch label="To" value={toLocation} onSelect={setToLocation} />
                </div>
                {locationError && (
                  <div className="location-error" role="alert">
                    <AlertTriangle size={13} />
                    <span>{locationError}</span>
                  </div>
                )}
                {routeStatus === "loading" && (
                  <div className="route-feedback route-loading">
                    <LoaderCircle size={15} />
                    <span>
                      <strong>Finding available routes</strong>
                      <small>Checking road geometry and flood exposure…</small>
                    </span>
                  </div>
                )}
                {routeStatus === "error" && (
                  <div className="route-feedback route-error">
                    <AlertTriangle size={15} />
                    <span>
                      <strong>Route unavailable</strong>
                      <small>{routeError}</small>
                    </span>
                  </div>
                )}
                {routeStatus === "ready" && (
                  <div className="route-options">
                    {!hasFloodAvoidingRoute && (
                      <div className="route-fallback-warning" aria-live="polite">
                        <AlertTriangle size={16} />
                        <span>
                          <strong>All available routes have modeled exposure</strong>
                          <small>
                            Showing the lowest-exposure route first. Coral sections indicate modeled
                            exposure.
                          </small>
                        </span>
                      </div>
                    )}
                    {routeOptions.map((route, index) => {
                      const floodAvoiding = route.exposure === 0;
                      const bestFallback = index === 0 && !hasFloodAvoidingRoute;
                      return (
                        <button
                          key={`${route.distance}-${index}`}
                          className={selectedRouteIndex === index ? "selected" : ""}
                          onClick={() => setSelectedRouteIndex(index)}
                        >
                          {floodAvoiding ? (
                            <ShieldCheck size={18} />
                          ) : bestFallback ? (
                            <AlertTriangle size={18} />
                          ) : (
                            <Navigation size={18} />
                          )}
                          <span>
                            <strong>
                              {floodAvoiding
                                ? "No modeled exposure"
                                : bestFallback
                                  ? "Lowest-exposure available"
                                  : "Alternative route"}
                            </strong>
                            <small>
                              <Clock3 size={10} />
                              {Math.round(route.duration / 60)} min ·{" "}
                              {(route.distance / 1000).toFixed(1)} km ·{" "}
                              {floodAvoiding
                                ? "No modeled exposure"
                                : `${route.exposure}% high-risk exposure`}
                            </small>
                          </span>
                          {floodAvoiding ? (
                            <i>Clear in simulation</i>
                          ) : bestFallback ? (
                            <i className="fallback-badge">{route.exposure}% exposure</i>
                          ) : route.exposure > 15 ? (
                            <AlertTriangle size={15} className="route-warning" />
                          ) : null}
                        </button>
                      );
                    })}
                    {selectedRouteHasExposure && (
                      <div className="route-start-warning" role="alert">
                        <AlertTriangle size={16} />
                        <span>
                          <strong>Modeled exposure on this route</strong>
                          <small>
                            This route has {selectedNavigationRoute?.exposure}% simulated high-risk
                            exposure. Review the red route sections before starting.
                          </small>
                        </span>
                      </div>
                    )}
                    <button
                      className={`start-route-button ${selectedRouteHasExposure ? "fallback-start" : ""}`}
                      onClick={startNavigation}
                      disabled={navigationSteps.length === 0}
                    >
                      <Play size={16} fill="currentColor" />
                      {selectedRouteHasExposure ? "Preview exposed route" : "Preview route"}
                    </button>
                    <p className="route-source-note">
                      Mapbox road routes · Experimental model trained on simulated data
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
