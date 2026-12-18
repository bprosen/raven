import { createCsrfMiddleware, createStart } from "@tanstack/react-start"

/**
 * Server functions are same-origin RPC endpoints; the CSRF middleware rejects
 * cross-site requests to them.
 *
 * Routes render on the client: the store hydrates once from the database in
 * the root loader and stays the source of truth afterwards.
 */
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
})

export const startInstance = createStart(() => ({
  defaultSsr: false,
  requestMiddleware: [csrfMiddleware],
}))
