#!/usr/bin/env sh
# Runs the Playwright suite in Docker against a fresh copy of the app, then tears it down.
# Uses its own compose project ("raven-e2e") so a running `pnpm docker:up` app and its data
# volume are never touched. Exits with the test runner's status. Report: playwright-report/
set -u
compose="docker compose --project-name raven-e2e --profile e2e"
$compose up --build --abort-on-container-exit --exit-code-from e2e app-e2e e2e "$@"
status=$?
$compose down --remove-orphans
exit $status
