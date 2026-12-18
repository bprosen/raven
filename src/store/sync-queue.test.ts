import { describe, expect, it, vi } from "vitest"
import { createSyncQueue } from "./sync-queue"

const deferred = () => {
  let resolve!: () => void
  let reject!: (e: unknown) => void
  const promise = new Promise<void>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe("sync queue", () => {
  it("runs tasks one at a time, in enqueue order, even when an earlier task is slower", async () => {
    const q = createSyncQueue()
    const order: string[] = []
    const slow = deferred()
    q.enqueue("create", async () => {
      order.push("create:start")
      await slow.promise
      order.push("create:end")
    })
    q.enqueue("update", async () => {
      order.push("update")
    })
    await Promise.resolve()
    expect(order).toEqual(["create:start"])
    slow.resolve()
    await q.flush()
    expect(order).toEqual(["create:start", "create:end", "update"])
  })

  it("reports saving while busy and idle with a timestamp once drained", async () => {
    const changes = vi.fn()
    const q = createSyncQueue({ onChange: changes, now: () => 42 })
    q.enqueue("a", async () => {})
    q.enqueue("b", async () => {})
    expect(q.snapshot()).toMatchObject({ status: "saving", pending: 2 })
    await q.flush()
    expect(q.snapshot()).toEqual({ status: "idle", pending: 0, savedAt: 42 })
    expect(changes).toHaveBeenCalled()
  })

  it("drops queued work after a failure and reports the error once", async () => {
    const onError = vi.fn()
    const q = createSyncQueue({ onError })
    const ran: string[] = []
    q.enqueue("first", async () => {
      throw new Error("boom")
    })
    q.enqueue("second", async () => {
      ran.push("second")
    })
    await q.flush()
    expect(ran).toEqual([])
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledWith("first", expect.any(Error))
    expect(q.snapshot()).toMatchObject({ status: "error", pending: 0 })
  })

  it("recovers: work enqueued after a failure runs and clears the error", async () => {
    const q = createSyncQueue()
    q.enqueue("bad", async () => {
      throw new Error("boom")
    })
    await q.flush()
    const task = vi.fn(async () => {})
    q.enqueue("good", task)
    await q.flush()
    expect(task).toHaveBeenCalledOnce()
    expect(q.snapshot().status).toBe("idle")
  })
})
