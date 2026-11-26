import { describe, expect, it } from "vitest"

import type { Book } from "@/data/types"
import {
  booksInYear,
  firstYear,
  genreCounts,
  goalPace,
  guessGenre,
  mainTitle,
  matchKey,
  monthCounts,
  totalPages,
  searchTitle,
  topAuthors,
  yearCounts,
} from "./books"

const book = (over: Partial<Book>): Book => ({
  id: "m:1",
  title: "T",
  author: "A",
  isbn13: "",
  pages: 0,
  coverUrl: null,
  dateRead: null,
  rating: 0,
  genre: null,
  ...over,
})

describe("year views", () => {
  const books = [
    book({ id: "a", title: "B", dateRead: "2026-03-01" }),
    book({ id: "b", title: "A", dateRead: "2026-11-20" }),
    book({ id: "c", dateRead: "2024-06-01" }),
    book({ id: "d", dateRead: null }),
  ]

  it("lists a year's books, most recent first", () => {
    expect(booksInYear(books, 2026).map((b) => b.id)).toEqual(["b", "a"])
    expect(booksInYear(books, 2025)).toEqual([])
  })

  it("finds the earliest year, ignoring undated books", () => {
    expect(firstYear(books, 2026)).toBe(2024)
    expect(firstYear([], 2026)).toBe(2026)
  })

  it("counts books per year, keeping empty years", () => {
    expect(yearCounts(books, 2024, 2026)).toEqual([
      { year: 2024, count: 1 },
      { year: 2025, count: 0 },
      { year: 2026, count: 2 },
    ])
  })

  it("ranks authors by books read", () => {
    const shelf = [book({ author: "B" }), book({ author: "A" }), book({ author: "B" }), book({ author: "" })]
    expect(topAuthors(shelf, 5)).toEqual([
      { author: "B", count: 2 },
      { author: "A", count: 1 },
    ])
    expect(topAuthors(shelf, 1)).toHaveLength(1)
  })

  it("counts books per month", () => {
    const counts = monthCounts(booksInYear(books, 2026))
    expect(counts[2]).toBe(1)
    expect(counts[10]).toBe(1)
    expect(counts.reduce((a, b) => a + b)).toBe(2)
  })
})

describe("stats", () => {
  it("counts genres, with untagged books separate", () => {
    expect(genreCounts([book({ genre: "fiction" }), book({ genre: "nonfiction" }), book({})])).toEqual({
      fiction: 1,
      nonfiction: 1,
      untagged: 1,
    })
  })

  it("sums pages, counting unknown as 0", () => {
    expect(totalPages([book({ pages: 300 }), book({ pages: 200 }), book({})])).toBe(500)
  })
})

describe("goalPace", () => {
  const july1 = new Date(2026, 6, 1) // ~49.6% through the year → 5 of 12 expected

  it("reports ahead, behind and on track against an even schedule", () => {
    expect(goalPace(7, 12, 2026, july1)).toEqual({ kind: "ahead", by: 2 })
    expect(goalPace(3, 12, 2026, july1)).toEqual({ kind: "behind", by: 2 })
    expect(goalPace(5, 12, 2026, july1)).toEqual({ kind: "on-track" })
  })

  it("is on track at the very start of the year", () => {
    expect(goalPace(0, 12, 2026, new Date(2026, 0, 1))).toEqual({ kind: "on-track" })
  })

  it("marks a reached goal and how far past it", () => {
    expect(goalPace(14, 12, 2026, july1)).toEqual({ kind: "reached", extra: 2 })
  })

  it("marks a past year that fell short", () => {
    expect(goalPace(9, 12, 2025, july1)).toEqual({ kind: "missed", short: 3 })
  })
})

describe("titles and matching", () => {
  it("drops the Goodreads series suffix", () => {
    expect(searchTitle("The Way of Kings (The Stormlight Archive, #1)")).toBe("The Way of Kings")
    expect(searchTitle("Dune Messiah (Dune #2.5)")).toBe("Dune Messiah")
    expect(searchTitle("Sapiens (illustrated)")).toBe("Sapiens (illustrated)")
  })

  it("cuts a title down to its main part for catalogue searches", () => {
    expect(mainTitle("Sapiens: A Brief History of Humankind")).toBe("Sapiens")
    expect(mainTitle("The Hobbit, or There and Back Again")).toBe("The Hobbit")
    expect(mainTitle("Soft Kill: A Dark Thriller | A Perfect Murder")).toBe("Soft Kill")
    expect(mainTitle("Origin (Robert Langdon, #5)")).toBe("Origin")
    expect(mainTitle("Thinking, Fast and Slow")).toBe("Thinking, Fast and Slow")
  })

  it("matches the same book across sources", () => {
    expect(matchKey("Atomic Habits: An Easy & Proven Way", "James Clear")).toBe(matchKey("Atomic Habits", "James Clear"))
    expect(matchKey("The Way of Kings (The Stormlight Archive, #1)", "Brandon Sanderson")).toBe(
      matchKey("The Way of Kings", "Brandon Sanderson"),
    )
    expect(matchKey("Dune", "Frank Herbert")).not.toBe(matchKey("Dune", "Someone Else"))
  })
})

describe("guessGenre", () => {
  it("reads fiction from subjects and shelves", () => {
    expect(guessGenre(["Fiction, fantasy, epic", "Magic"])).toBe("fiction")
    expect(guessGenre(["sci-fi", "to-reread"])).toBe("fiction")
    expect(guessGenre(["History", "Fiction, historical"])).toBe("fiction")
  })

  it("reads non-fiction, including the word itself", () => {
    expect(guessGenre(["Habit", "Behavior modification", "psychology"])).toBe("nonfiction")
    expect(guessGenre(["non-fiction"])).toBe("nonfiction")
    expect(guessGenre(["Juvenile nonfiction"])).toBe("nonfiction")
  })

  it("trusts an explicit label over a stray hint", () => {
    // Real Open Library subjects for Sapiens, trimmed.
    expect(guessGenre(["History", "Non-Fiction", "Science", "Comics & graphic novels, adaptations"])).toBe("nonfiction")
  })

  it("counts hints when labels say both or neither", () => {
    expect(guessGenre(["Fiction", "Nonfiction", "Fantasy"])).toBe("fiction")
    expect(guessGenre(["Mystery", "History", "Psychology"])).toBe("nonfiction")
    expect(guessGenre(["Mystery", "History"])).toBeNull()
  })

  it("gives no guess when nothing says", () => {
    expect(guessGenre([])).toBeNull()
    expect(guessGenre(["owned", "kindle"])).toBeNull()
  })
})
