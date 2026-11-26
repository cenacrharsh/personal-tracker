import type { Book } from "@/data/types"
import { guessGenre } from "@/lib/books"

// RFC 4180: quoted fields may hold commas, line breaks and "" for a quote.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') field += c
      else if (text[i + 1] === '"') {
        field += '"'
        i++
      } else quoted = false
    } else if (c === '"') quoted = true
    else if (c === ",") {
      row.push(field)
      field = ""
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++
      row.push(field)
      rows.push(row)
      row = []
      field = ""
    } else field += c
  }
  if (field !== "" || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((f) => f !== ""))
}

export type GoodreadsImport = {
  books: Book[] // the "read" shelf
  otherShelves: number // rows on to-read / currently-reading / did-not-finish, not imported
}

const REQUIRED = ["Book Id", "Title", "Author", "Exclusive Shelf"]

// "2024/3/5" → "2024-03-05"; null if empty or not a date.
function toDateKey(value: string): string | null {
  const m = value.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/)
  return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : null
}

// "0312375069" → "9780312375065": prefix 978, drop the old check digit, add the new one.
export function isbn10to13(isbn10: string): string {
  const core = `978${isbn10.slice(0, 9)}`
  const sum = [...core].reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0)
  return `${core}${(10 - (sum % 10)) % 10}`
}

// Goodreads → My Books → Import and export → Export library.
export function booksFromGoodreadsCsv(text: string): GoodreadsImport {
  const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ""))
  const col = new Map((header ?? []).map((h, i) => [h.trim(), i]))
  if (!REQUIRED.every((h) => col.has(h))) throw new Error("This doesn't look like a Goodreads library export")
  // Goodreads names sometimes carry runs of spaces ("Dan    Brown").
  const get = (row: string[], name: string) => (row[col.get(name) ?? -1] ?? "").replace(/\s+/g, " ").trim()

  const books: Book[] = []
  let otherShelves = 0
  for (const row of rows) {
    if (get(row, "Exclusive Shelf") !== "read") {
      otherShelves += 1
      continue
    }
    const id = get(row, "Book Id")
    const title = get(row, "Title").slice(0, 300)
    if (!/^\d+$/.test(id) || !title) continue
    // ISBNs come wrapped as ="9780735211292" so spreadsheets keep them as text.
    // Some books only have the 10-digit one, which converts.
    const isbn13 = get(row, "ISBN13").replace(/\D/g, "")
    const isbn10 = get(row, "ISBN").replace(/[^\dX]/gi, "").toUpperCase()
    const isbn = isbn13.length === 13 ? isbn13 : /^\d{9}[\dX]$/.test(isbn10) ? isbn10to13(isbn10) : ""
    const pages = Number.parseInt(get(row, "Number of Pages"), 10)
    const rating = Number.parseInt(get(row, "My Rating"), 10)
    const shelves = get(row, "Bookshelves").split(",").map((s) => s.trim()).filter(Boolean)
    books.push({
      id: `gr:${id}`,
      title,
      author: get(row, "Author").slice(0, 300),
      isbn13: isbn,
      pages: pages > 0 ? pages : 0,
      coverUrl: null,
      // Many books on the Read shelf have no read date; the day they were
      // added to Goodreads stands in for it.
      dateRead: toDateKey(get(row, "Date Read")) ?? toDateKey(get(row, "Date Added")),
      rating: rating >= 1 && rating <= 5 ? rating : 0,
      genre: guessGenre(shelves),
    })
  }
  return { books, otherShelves }
}
