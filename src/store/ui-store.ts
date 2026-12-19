import { create } from "zustand"
import type { Transaction } from "@/domain/types"

export type TransactionDraft = Partial<Omit<Transaction, "id">> & { id?: string }

interface UIState {
  txDialog: { open: boolean; draft: TransactionDraft }
  openTransaction: (draft?: TransactionDraft) => void
  closeTransaction: () => void

  paletteOpen: boolean
  setPaletteOpen: (open: boolean) => void

  /** The account last used for a new transaction, offered as the default next time. */
  lastAccountId?: string
  setLastAccountId: (id: string | undefined) => void

  /** Set to move focus to the quick-add line once it's on screen. */
  quickAddRequested: boolean
  /** Closes the palette and asks the quick-add line to take focus. */
  requestQuickAdd: () => void
  /** The quick-add line has taken focus. */
  quickAddFocused: () => void
}

/** Ephemeral UI state shared across routes (overlays any page can open). */
export const useUI = create<UIState>()((set) => ({
  txDialog: { open: false, draft: {} },
  openTransaction: (draft = {}) => set({ txDialog: { open: true, draft }, paletteOpen: false }),
  closeTransaction: () => set((s) => ({ txDialog: { ...s.txDialog, open: false } })),

  paletteOpen: false,
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),

  lastAccountId: undefined,
  setLastAccountId: (lastAccountId) => set({ lastAccountId }),

  quickAddRequested: false,
  requestQuickAdd: () => set({ quickAddRequested: true, paletteOpen: false }),
  quickAddFocused: () => set({ quickAddRequested: false }),
}))
