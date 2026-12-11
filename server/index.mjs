import { createServer } from "node:http";
import { findRoutes, isPoint } from "./routes.mjs";

const token = process.env.MAPBOX_TOKEN;
const port = Number(process.env.API_PORT ?? 8787);

function json(response, status, body) {
  if (response.destroyed) return;
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(body));
}

async function readRequest(request) {
  let body = "";
  request.setEncoding("utf8");
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 4096) return null;
  }
  return JSON.parse(body);
}

createServer(async (request, response) => {
  if (request.url === "/api/health" && request.method === "GET") {
    return json(response, 200, { status: "ok", directionsConfigured: Boolean(token) });
  }
  if (request.url !== "/api/routes") return json(response, 404, { error: "Unknown endpoint." });
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return json(response, 405, { error: "Send a POST request." });
  }

  const controller = new AbortController();
  response.on("close", () => controller.abort());
  const input = await readRequest(request).catch(() => null);
  if (
    !input ||
    !isPoint(input.from) ||
    !isPoint(input.to) ||
    input.from.every((value, index) => value === input.to[index]) ||
    !Number.isFinite(input.rainfall) ||
    input.rainfall < 0 ||
    input.rainfall > 80
  ) {
    return json(response, 400, {
      error: "Choose two different locations and rainfall from 0 to 80 mm/hr.",
    });
  }
  if (!token) return json(response, 503, { error: "Configure MAPBOX_TOKEN on the route backend." });

  try {
    const routes = await findRoutes(
      {
        ...input,
        destination:
          typeof input.destination === "string"
            ? input.destination.slice(0, 120)
            : "your destination",
      },
      token,
      controller.signal,
    );
    if (!routes.length)
      return json(response, 404, { error: "No drivable route was found between these places." });
    return json(response, 200, { routes });
  } catch {
    return json(response, 502, {
      error: "The directions service is unavailable. Try again shortly.",
    });
  }
}).listen(port, "127.0.0.1", () =>
  console.log(`Hydromap API listening on http://127.0.0.1:${port}`),
);
