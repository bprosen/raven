/**
 * Production server for the built app (`pnpm build && pnpm serve`, and the Docker image).
 *
 * `vite build` emits a fetch handler (dist/server/server.js) and static files
 * (dist/client). This wraps both in node:http with no extra dependencies:
 * hashed assets are served from disk with a long cache, everything else goes
 * to the TanStack Start handler. `GET /healthz` answers without touching the
 * database, for container health checks.
 *
 * Runs on Node ≥ 22.18 directly (type stripping): `node scripts/serve.ts`.
 */
import { createReadStream } from "node:fs"
import { stat } from "node:fs/promises"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import { extname, join, resolve, sep } from "node:path"
import { Readable } from "node:stream"
import { pathToFileURL } from "node:url"

type FetchHandler = { fetch: (request: Request) => Response | Promise<Response> }

const DIST = resolve(process.env.DIST_DIR ?? "dist")
const CLIENT = join(DIST, "client")
const PORT = Number(process.env.PORT ?? 3000)
const HOST = process.env.HOST ?? "0.0.0.0"

const TYPES: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json",
}

function isHandler(value: unknown): value is FetchHandler {
  return typeof value === "object" && value !== null && "fetch" in value && typeof value.fetch === "function"
}

async function loadHandler(): Promise<FetchHandler> {
  const mod: { default?: unknown } = await import(pathToFileURL(join(DIST, "server", "server.js")).href)
  if (!isHandler(mod.default)) throw new Error("dist/server/server.js has no fetch handler; run `pnpm build`")
  return mod.default
}

/** Serves a file from dist/client if the path names one; returns false otherwise. */
async function serveStatic(req: IncomingMessage, res: ServerResponse, pathname: string): Promise<boolean> {
  if (req.method !== "GET" && req.method !== "HEAD") return false
  let file: string
  try {
    file = resolve(CLIENT, `.${decodeURIComponent(pathname)}`)
  } catch {
    return false // malformed escape sequence
  }
  if (!file.startsWith(CLIENT + sep)) return false
  const info = await stat(file).catch(() => undefined)
  if (!info?.isFile()) return false

  res.writeHead(200, {
    "content-type": TYPES[extname(file)] ?? "application/octet-stream",
    "content-length": info.size,
    "x-content-type-options": "nosniff",
    // Vite hashes everything under /assets, so those never change.
    "cache-control": pathname.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=0",
  })
  if (req.method === "HEAD") res.end()
  else createReadStream(file).pipe(res)
  return true
}

function toRequest(req: IncomingMessage, origin: string): Request {
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) for (const v of value) headers.append(name, v)
    else if (value !== undefined) headers.set(name, value)
  }
  const hasBody = req.method !== "GET" && req.method !== "HEAD"
  // Safe: `duplex` is required by undici for streamed bodies but missing from the DOM RequestInit type.
  return new Request(new URL(req.url ?? "/", origin), {
    method: req.method,
    headers,
    body: hasBody ? Readable.toWeb(req) : undefined,
    // Required by undici for streamed request bodies.
    duplex: hasBody ? "half" : undefined,
  } as RequestInit)
}

async function sendResponse(res: ServerResponse, response: Response) {
  const headers: Record<string, string | string[]> = {}
  response.headers.forEach((value, name) => {
    if (name !== "set-cookie") headers[name] = value
  })
  const cookies = response.headers.getSetCookie()
  if (cookies.length > 0) headers["set-cookie"] = cookies
  res.writeHead(response.status, response.statusText || undefined, headers)
  if (!response.body) return res.end()
  // Safe: the web ReadableStream from undici is accepted by Readable.fromWeb at runtime.
  Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]).pipe(res)
}

const handler = await loadHandler()

const server = createServer(async (req, res) => {
  const origin = `http://${req.headers.host ?? `localhost:${PORT}`}`
  const { pathname } = new URL(req.url ?? "/", origin)
  try {
    if (pathname === "/healthz") {
      res.writeHead(200, { "content-type": "text/plain" }).end("ok")
      return
    }
    if (await serveStatic(req, res, pathname)) return
    await sendResponse(res, await handler.fetch(toRequest(req, origin)))
  } catch (error) {
    console.error(error)
    if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain" })
    res.end("Internal Server Error")
  }
})

server.listen(PORT, HOST, () => console.log(`Raven listening on http://${HOST}:${PORT}`))

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 5000).unref()
  })
}
