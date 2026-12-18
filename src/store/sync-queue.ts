/**
 * Serial write queue for optimistic persistence.
 *
 * The store applies every change locally first and hands the matching backend
 * call to this queue. Tasks run strictly one at a time, in the order they were
 * enqueued, so a quick "create then edit" can never reach the server as
 * "edit then create".
 *
 * Failure model (fail-stop, then resync): when a task fails, every task still
 * waiting behind it is dropped, because each was computed from optimistic state
 * the server never accepted. `onError` fires once for that batch so the caller
 * can reload authoritative data.
 */

export type SyncStatus = "idle" | "saving" | "error"

export interface SyncSnapshot {
  status: SyncStatus
  /** Tasks enqueued and not yet settled (including the running one). */
  pending: number
  /** When the queue last drained successfully (ms since epoch), null before the first save. */
  savedAt: number | null
}

export interface SyncQueueOptions {
  onError?: (label: string, error: unknown) => void
  onChange?: (snapshot: SyncSnapshot) => void
  now?: () => number
}

export interface SyncQueue {
  enqueue: (label: string, task: () => Promise<unknown>) => void
  /** Resolves once everything enqueued so far has settled. */
  flush: () => Promise<void>
  snapshot: () => SyncSnapshot
}

export function createSyncQueue({ onError, onChange, now = Date.now }: SyncQueueOptions = {}): SyncQueue {
  let tail: Promise<void> = Promise.resolve()
  let generation = 0
  let state: SyncSnapshot = { status: "idle", pending: 0, savedAt: null }

  const update = (patch: Partial<SyncSnapshot>) => {
    state = { ...state, ...patch }
    onChange?.(state)
  }

  const enqueue: SyncQueue["enqueue"] = (label, task) => {
    const gen = generation
    update({ pending: state.pending + 1, status: "saving" })
    tail = tail.then(async () => {
      // Skip work queued before a failure: its optimistic premise was rejected.
      const skipped = gen !== generation
      let failed = false
      if (!skipped) {
        try {
          await task()
        } catch (error) {
          failed = true
          generation += 1
          onError?.(label, error)
        }
      }
      const pending = state.pending - 1
      if (failed) update({ pending, status: "error" })
      else if (skipped || pending > 0) update({ pending })
      else update({ pending, status: "idle", savedAt: now() })
    })
  }

  return {
    enqueue,
    flush: () => tail,
    snapshot: () => state,
  }
}
