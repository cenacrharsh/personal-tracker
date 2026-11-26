import { create } from "zustand"

import { repository, type Book } from "@/data"
import { lookupBook } from "@/lib/bookSearch"
import { trackSave } from "@/store/useSyncStore"

type BooksState = {
  books: Book[]
  goal: number // books per year
  loaded: boolean
  // Covers being looked up in the background, for a progress line.
  lookup: { done: number; total: number } | null

  hydrate: () => Promise<void>
  saveBook: (book: Book) => void
  removeBook: (id: string) => void
  // Adds the books not already saved; returns how many that was.
  importBooks: (books: Book[]) => Promise<number>
  setGoal: (goal: number) => void
  findMissingCovers: () => Promise<void>
}

// Open Library is slow and sometimes errors. A failed lookup waits a little
// longer each time before the next try; a book that fails twice is left for the
// next visit, and five failures in a row mean it's down (or we're offline).
const RETRY_PAUSE_MS = 3000
const MAX_FAILS_PER_BOOK = 2
const MAX_FAILS_IN_A_ROW = 5
let lookingUp = false

// Saves are optimistic like the other trackers: the screen updates at once
// and the sync badge reports the request.
export const useBooksStore = create<BooksState>()((set, get) => ({
  books: [],
  goal: 12,
  loaded: false,
  lookup: null,

  hydrate: async () => {
    const data = await repository.getBooks()
    set({ books: data.books, goal: data.goal, loaded: true })
    void get().findMissingCovers()
  },

  saveBook: (book) => {
    // Until the saved data arrives, an edit would be overwritten by it.
    if (!get().loaded) return
    set((s) => ({ books: [...s.books.filter((b) => b.id !== book.id), book] }))
    trackSave(`book:${book.id}`, () => repository.saveBook(book))
    if (book.coverUrl === null) void get().findMissingCovers()
  },

  removeBook: (id) => {
    if (!get().loaded) return
    set((s) => ({ books: s.books.filter((b) => b.id !== id) }))
    trackSave(`book:${id}`, () => repository.deleteBook(id))
  },

  importBooks: async (books) => {
    const { added } = await repository.importBooks(books)
    // The server kept any book it already had, so only add the others here.
    set((s) => {
      const have = new Set(s.books.map((b) => b.id))
      return { books: [...s.books, ...books.filter((b) => !have.has(b.id))] }
    })
    void get().findMissingCovers()
    return added
  },

  setGoal: (goal) => {
    if (!get().loaded) return
    set({ goal })
    trackSave("books:goal", () => repository.setReadingGoal(goal))
  },

  // Fills in covers (and a genre or page count when missing) for books that
  // haven't been looked up yet. Runs once at a time; books it can't reach
  // Open Library for stay unlooked-up and are tried again on the next visit.
  findMissingCovers: async () => {
    if (lookingUp) return
    lookingUp = true
    const tried = new Set<string>()
    const fails = new Map<string, number>()
    let failsInARow = 0
    let done = 0
    try {
      for (;;) {
        const pending = get().books.filter((b) => b.coverUrl === null && !tried.has(b.id))
        if (pending.length === 0) break
        set({ lookup: { done, total: done + pending.length } })
        const book = pending[0]
        let found: Awaited<ReturnType<typeof lookupBook>>
        try {
          found = await lookupBook(book)
        } catch {
          failsInARow += 1
          const n = (fails.get(book.id) ?? 0) + 1
          fails.set(book.id, n)
          if (n >= MAX_FAILS_PER_BOOK) tried.add(book.id)
          if (failsInARow >= MAX_FAILS_IN_A_ROW) break
          await new Promise((r) => setTimeout(r, RETRY_PAUSE_MS * failsInARow))
          continue
        }
        failsInARow = 0
        tried.add(book.id)
        // Re-read: the book may have been edited or removed meanwhile.
        const latest = get().books.find((b) => b.id === book.id)
        if (latest && latest.coverUrl === null) {
          get().saveBook({
            ...latest,
            coverUrl: found.coverUrl,
            genre: latest.genre ?? found.genre,
            pages: latest.pages || found.pages,
          })
        }
        done += 1
      }
    } finally {
      lookingUp = false
      set({ lookup: null })
    }
  },
}))
