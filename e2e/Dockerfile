# Playwright runner for the end-to-end suite. The tag must match @playwright/test in package.json,
# so the browsers baked into the image are the ones the test runner expects.
FROM mcr.microsoft.com/playwright:v1.66.1-noble
ENV HUSKY=0 CI=1
RUN npm install -g pnpm@10.17.0
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm-e2e,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile --ignore-scripts
COPY tsconfig.json playwright.config.ts ./
COPY e2e ./e2e
CMD ["pnpm", "exec", "playwright", "test"]
