import { HOTSPOTS } from "./hotspots.mjs";
import { predictExposure } from "./model.mjs";

const RADIUS_KM = 0.7;
const LONGITUDE_KM = 111.32 * Math.cos((12.97 * Math.PI) / 180);
const LATITUDE_KM = 111.32;

export const isPoint = (point) =>
  Array.isArray(point) &&
  point.length === 2 &&
  point.every(Number.isFinite) &&
  Math.abs(point[0]) <= 180 &&
  Math.abs(point[1]) <= 90;

function offset(from, to) {
  return [(to[0] - from[0]) * LONGITUDE_KM, (to[1] - from[1]) * LATITUDE_KM];
}

function intersect(start, delta, center) {
  const [x, y] = offset(center, start);
  const [dx, dy] = delta;
  const lengthSquared = dx * dx + dy * dy;
  const projection = -(x * dx + y * dy) / lengthSquared;
  const perpendicular = (x * dy - y * dx) ** 2 / lengthSquared;
  if (perpendicular >= RADIUS_KM ** 2) return [];
  const half = Math.sqrt((RADIUS_KM ** 2 - perpendicular) / lengthSquared);
  const entry = Math.max(0, projection - half);
  const exit = Math.min(1, projection + half);
  return entry < exit ? [[entry, exit]] : [];
}

export function scoreRoute(route, centers) {
  const coordinates = route.geometry.coordinates;
  let length = 0;
  let exposed = 0;
  const hazardSegments = [];
  const detourEdges = [];
  for (let index = 1; index < coordinates.length; index++) {
    const start = coordinates[index - 1];
    const end = coordinates[index];
    const delta = offset(start, end);
    const segmentLength = Math.hypot(...delta);
    if (!segmentLength) continue;
    length += segmentLength;
    const intervals = centers
      .flatMap((center) => intersect(start, delta, center))
      .sort(([a], [b]) => a - b);
    const merged = [];
    for (const [entry, exit] of intervals) {
      const previous = merged.at(-1);
      if (previous && entry <= previous[1]) previous[1] = Math.max(exit, previous[1]);
      else merged.push([entry, exit]);
    }
    const interpolate = (fraction) =>
      start.map((value, axis) => value + (end[axis] - value) * fraction);
    for (const [entry, exit] of merged) {
      hazardSegments.push([interpolate(entry), interpolate(exit)]);
      detourEdges.push({ midpoint: interpolate((entry + exit) / 2), delta, segmentLength });
      exposed += (exit - entry) * segmentLength;
    }
  }
  const share = length ? exposed / length : 0;
  return {
    ...route,
    exposure: share ? Math.min(100, Math.max(0.1, Math.round(share * 1000) / 10)) : 0,
    exposedShare: share,
    hazardSegments,
    detourEdges,
  };
}

function detourPoints(route, centers) {
  const points = [];
  for (const {
    midpoint,
    delta: [dx, dy],
    segmentLength,
  } of route.detourEdges) {
    for (const side of [-1, 1]) {
      const distance = (side * 1.4) / segmentLength;
      const point = [
        midpoint[0] - (dy * distance) / LONGITUDE_KM,
        midpoint[1] + (dx * distance) / LATITUDE_KM,
      ];
      if (
        [...centers, ...points].some((center) => Math.hypot(...offset(center, point)) < RADIUS_KM)
      )
        continue;
      points.push(point);
      if (points.length === 6) return points;
    }
  }
  return points;
}

export async function findRoutes(
  { from, to, rainfall, destination },
  token,
  signal,
  fetchDirections = fetch,
) {
  const centers = HOTSPOTS.filter(({ base }) => predictExposure(rainfall, base) >= 0.5).map(
    ({ coordinates }) => coordinates,
  );
  const rank = (routes) =>
    routes.sort((a, b) => a.exposedShare - b.exposedShare || a.duration - b.duration);
  const request = async (points) => {
    const coordinates = points.map((point) => point.join(",")).join(";");
    const query = new URLSearchParams({
      alternatives: String(points.length === 2),
      geometries: "geojson",
      overview: "full",
      steps: "true",
      access_token: token,
    });
    const response = await fetchDirections(
      `https://api.mapbox.com/directions/v5/mapbox/driving/${coordinates}?${query}`,
      { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) },
    );
    if (!response.ok) throw new Error("Directions service is unavailable.");
    const data = await response.json();
    return (Array.isArray(data.routes) ? data.routes : [])
      .filter(
        ({ geometry, distance, duration }) =>
          geometry?.type === "LineString" &&
          Array.isArray(geometry.coordinates) &&
          geometry.coordinates.length >= 2 &&
          geometry.coordinates.every(isPoint) &&
          Number.isFinite(distance) &&
          Number.isFinite(duration),
      )
      .map(({ geometry, distance, duration, legs }) => {
        const steps = (legs ?? []).flatMap((leg) =>
          (leg.steps ?? []).map((step) => ({
            instruction: step.maneuver?.instruction || `Continue on ${step.name || "the route"}`,
            distance: step.distance ?? 0,
            duration: step.duration ?? 0,
            location: isPoint(step.maneuver?.location)
              ? step.maneuver.location
              : geometry.coordinates[0],
          })),
        );
        return scoreRoute(
          {
            geometry,
            distance,
            duration,
            steps: steps.length
              ? steps
              : [
                  {
                    instruction: `Continue to ${destination}`,
                    distance,
                    duration,
                    location: geometry.coordinates[0],
                  },
                ],
          },
          centers,
        );
      });
  };

  const routes = rank(await request([from, to]));
  if (!routes.length) return [];
  const detours = detourPoints(routes[0], centers);
  for (let index = 0; index < detours.length && routes[0].exposure > 0; index += 2) {
    signal.throwIfAborted();
    const results = await Promise.allSettled(
      detours.slice(index, index + 2).map((point) => request([from, point, to])),
    );
    for (const result of results) {
      if (result.status === "fulfilled") routes.push(...result.value);
    }
    rank(routes);
  }

  const unique = new Map();
  for (const { detourEdges, exposedShare, ...route } of routes) {
    const key = JSON.stringify(route.geometry.coordinates);
    if (!unique.has(key)) unique.set(key, route);
  }
  return [...unique.values()].slice(0, 2);
}
