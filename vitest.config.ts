import path from "node:path"
import react from "@vitejs/plugin-react"
import { configDefaults, defineConfig } from "vitest/config"

// Kept separate from vite.config.ts so tests don't boot the TanStack Start plugin.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts", "./src/test/mock-server.ts"],
    css: false,
    // Playwright specs run with `pnpm e2e`, not Vitest.
    exclude: [...configDefaults.exclude, "e2e/**"],
    // `pnpm test:coverage` (or `vitest --coverage`). Reports land in ./coverage (gitignored).
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/test/**",
        "src/server/test-db.ts",
        "src/routeTree.gen.ts",
        "src/components/ui/**", // generated shadcn primitives
        "src/start.ts",
        "src/router.tsx",
      ],
      reporter: ["text-summary", "text", "html", "lcov"],
    },
  },
})
