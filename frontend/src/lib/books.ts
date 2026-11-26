import type { Book, BookGenre } from "@/data/types"

export const yearOf = (b: Book): number | null => (b.dateRead ? Number(b.dateRead.slice(0, 4)) : null)

// Most recently read first; undated books last.
export function sortByDateRead(books: Book[]): Book[] {
  return [...books].sort(
    (a, b) => (b.dateRead ?? "").localeCompare(a.dateRead ?? "") || a.title.localeCompare(b.title),
  )
}

export function booksInYear(books: Book[], year: number): Book[] {
  return sortByDateRead(books.filter((b) => yearOf(b) === year))
}

// The earliest year with a dated book, or `fallback` if that's earlier.
export function firstYear(books: Book[], fallback: number): number {
  let min = fallback
  for (const b of books) {
    const y = yearOf(b)
    if (y !== null && y < min) min = y
  }
  return min
}

// Books per month (index 0 = January) for books that all fall in one year.
export function monthCounts(books: Book[]): number[] {
  const counts = Array<number>(12).fill(0)
  for (const b of books) if (b.dateRead) counts[Number(b.dateRead.slice(5, 7)) - 1] += 1
  return counts
}

export function genreCounts(books: Book[]) {
  const counts = { fiction: 0, nonfiction: 0, untagged: 0 }
  for (const b of books) counts[b.genre ?? "untagged"] += 1
  return counts
}

export const totalPages = (books: Book[]) => books.reduce((sum, b) => sum + b.pages, 0)

// Books per year, oldest first, including years with none.
export function yearCounts(books: Book[], from: number, to: number): { year: number; count: number }[] {
  const counts = new Map<number, number>()
  for (const b of books) {
    const y = yearOf(b)
    if (y !== null) counts.set(y, (counts.get(y) ?? 0) + 1)
  }
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => ({ year: from + i, count: counts.get(from + i) ?? 0 }))
}

// Most-read authors, most books first, ties by name.
export function topAuthors(books: Book[], n: number): { author: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const b of books) if (b.author) counts.set(b.author, (counts.get(b.author) ?? 0) + 1)
  return [...counts]
    .map(([author, count]) => ({ author, count }))
    .sort((a, b) => b.count - a.count || a.author.localeCompare(b.author))
    .slice(0, n)
}

export type GoalPace =
  | { kind: "reached"; extra: number }
  | { kind: "ahead" | "behind"; by: number }
  | { kind: "on-track" }
  | { kind: "missed"; short: number } // a past year that fell short

// Where `count` books stand against the goal on `today`. Like Goodreads, the
// schedule is the goal spread evenly over the year, rounded down.
export function goalPace(count: number, goal: number, year: number, today: Date): GoalPace {
  if (count >= goal) return { kind: "reached", extra: count - goal }
  if (year < today.getFullYear()) return { kind: "missed", short: goal - count }
  const start = new Date(year, 0, 1).getTime()
  const end = new Date(year + 1, 0, 1).getTime()
  const expected = Math.floor((goal * (today.getTime() - start)) / (end - start))
  if (count > expected) return { kind: "ahead", by: count - expected }
  if (count < expected) return { kind: "behind", by: expected - count }
  return { kind: "on-track" }
}

// "The Way of Kings (The Stormlight Archive, #1)" → "The Way of Kings".
// Goodreads adds the series; other catalogues don't, so searches drop it.
export const searchTitle = (title: string) => title.replace(/\s*\([^()]*#[\d.]+\)\s*$/, "").trim()

// "Sapiens: A Brief History of Humankind" → "Sapiens"; "The Hobbit, or There
// and Back Again" → "The Hobbit". Catalogue title searches miss the long forms.
export const mainTitle = (title: string) => searchTitle(title).split(/:|\s\|\s|,\s+or\s/i)[0].trim()

// Same book from a different source (a Goodreads row vs. an Open Library
// pick): main title without subtitle or series, plus the author's surname.
export function matchKey(title: string, author: string): string {
  const t = mainTitle(title).toLowerCase().replace(/[^a-z0-9]/g, "")
  const surname = author.split(",")[0].trim().split(/\s+/).pop() ?? ""
  return `${t}|${surname.toLowerCase().replace(/[^a-z0-9]/g, "")}`
}

const SAYS_NONFICTION = /non-?fiction/
const SAYS_FICTION = /\bfiction\b/ // "Fiction, thrillers", "Science fiction"; not "Non-fiction" (checked first)
const FICTION_HINT = /\bnovels?\b|fantasy|thriller|mystery|romance|horror|sci-?fi|dystopia|short stories/
const NONFICTION_HINT =
  /biograph|memoir|history|self-help|psychology|business|economics|science|philosoph|personal (growth|development)|management|finance|politics|religion|health|productivity/

// Best guess from catalogue subjects or Goodreads shelf names. A subject that
// says "Fiction" or "Non-fiction" outright decides it ("Historical fiction"
// is a novel); otherwise the side with more hints wins. One stray subject
// can't flip a book: Sapiens says "Non-Fiction" and also lists
// "Comics & graphic novels" for its comic edition. A tie or no clue: null.
export function guessGenre(labels: string[]): BookGenre | null {
  const lower = labels.map((l) => l.toLowerCase())
  const saysNon = lower.some((l) => SAYS_NONFICTION.test(l))
  const saysFic = lower.some((l) => !SAYS_NONFICTION.test(l) && SAYS_FICTION.test(l))
  if (saysFic !== saysNon) return saysFic ? "fiction" : "nonfiction"
  const fic = lower.filter((l) => !SAYS_NONFICTION.test(l) && (SAYS_FICTION.test(l) || FICTION_HINT.test(l))).length
  const non = lower.filter((l) => SAYS_NONFICTION.test(l) || NONFICTION_HINT.test(l)).length
  return fic > non ? "fiction" : non > fic ? "nonfiction" : null
}

// For books added by hand, which have no catalogue id.
export const newBookId = () => `m:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
