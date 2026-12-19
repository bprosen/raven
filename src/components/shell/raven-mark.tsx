import { cn } from "@/lib/utils"

/** Raven head in profile, in paper on an ink square. */
export const RAVEN_PATH =
  "M7 26.5C6.6 16.4 10.2 9.1 16.2 8.6c2.6-.2 4.4 1 5.5 2.8l6.8 3.4-6.6 1.9c-.6 1.8-1.6 3.1-2.8 4.1l.8 2.1-2.5-.3.6 2.3-2.7-.7.4 2.3z"

export function RavenMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-6", className)} aria-hidden>
      <rect width="32" height="32" rx="4" fill="var(--foreground)" />
      <path d={RAVEN_PATH} fill="var(--background)" />
      <circle cx="17.6" cy="12.7" r="1.15" fill="var(--foreground)" />
    </svg>
  )
}

export const FAVICON = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='4' fill='#141a21'/><path d='${RAVEN_PATH}' fill='#ffffff'/><circle cx='17.6' cy='12.7' r='1.15' fill='#141a21'/></svg>`,
)}`
