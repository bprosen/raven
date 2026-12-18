import { useId } from "react"
import { cn } from "@/lib/utils"

/** Raven head in profile, cut from the accent gradient. */
export const RAVEN_PATH =
  "M7 26.5C6.6 16.4 10.2 9.1 16.2 8.6c2.6-.2 4.4 1 5.5 2.8l6.8 3.4-6.6 1.9c-.6 1.8-1.6 3.1-2.8 4.1l.8 2.1-2.5-.3.6 2.3-2.7-.7.4 2.3z"

export function RavenMark({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg viewBox="0 0 32 32" className={cn("size-6", className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--sheen-1)" />
          <stop offset="50%" stopColor="var(--sheen-2)" />
          <stop offset="100%" stopColor="var(--sheen-3)" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${id})`} />
      <path d={RAVEN_PATH} fill="oklch(0.15 0.02 275)" />
      <circle cx="17.6" cy="12.7" r="1.15" fill="white" />
    </svg>
  )
}

export const FAVICON = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#2dd4bf'/><stop offset='.5' stop-color='#6366f1'/><stop offset='1' stop-color='#a78bfa'/></linearGradient></defs><rect width='32' height='32' rx='8' fill='url(#g)'/><path d='${RAVEN_PATH}' fill='#14121f'/><circle cx='17.6' cy='12.7' r='1.15' fill='white'/></svg>`,
)}`
