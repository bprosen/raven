import { useRouterState } from "@tanstack/react-router"
import { navFor } from "@/lib/nav"

/**
 * A slow, low-contrast glow behind the top of the page. It drifts over ~40s
 * and picks up the current section's tone, so pages feel distinct without
 * the decoration competing with content. Frozen for reduced motion.
 */
export function Backdrop() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const tone = navFor(pathname).tone
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[70vh] overflow-hidden">
      <div
        className={`absolute -top-40 left-[10%] size-[42rem] rounded-full blur-[120px] transition-[background] duration-1000 tone-${tone}`}
        style={{
          background: "radial-gradient(circle, var(--tone), transparent 70%)",
          opacity: "var(--glow-opacity)",
          animation: "drift 38s ease-in-out infinite alternate",
        }}
      />
      <div
        className="absolute -top-56 right-[5%] size-[36rem] rounded-full blur-[120px]"
        style={{
          background: "radial-gradient(circle, var(--sheen-2), transparent 70%)",
          opacity: "calc(var(--glow-opacity) * 0.8)",
          animation: "drift 46s ease-in-out -12s infinite alternate",
        }}
      />
    </div>
  )
}
