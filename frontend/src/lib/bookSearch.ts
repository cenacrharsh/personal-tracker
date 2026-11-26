import type { Book, BookGenre } from "@/data/types"
import { guessGenre, mainTitle } from "@/lib/books"

// Book search and covers from Open Library: free, no key, CORS-enabled.
// Covers are linked by cover id, which isn't rate limited (by-ISBN cover
// links are), so ISBNs are only used to find that id.

const API = "https://openlibrary.org/search.json"
const FIELDS = "key,title,author_name,first_publish_year,cover_i,isbn,number_of_pages_median,subject"

export type OpenLibraryDoc = {
  key: string // "/works/OL17930368W"
  title: string
  author_name?: string[]
  first_publish_year?: number
  cover_i?: number
  isbn?: string[]
  number_of_pages_median?: number
  subject?: string[]
}

export type BookResult = Pick<Book, "id" | "title" | "author" | "isbn13" | "pages" | "genre"> & {
  coverUrl: string // "" = no cover
  year: number | null
}

export const coverUrlFromId = (id: number) => `https://covers.openlibrary.org/b/id/${id}-M.jpg`

// Open Library covers come as S/M/L; any other link is used as it is.
export const coverSrc = (url: string, size: "S" | "M" | "L") =>
  url.replace(/^(https:\/\/covers\.openlibrary\.org\/b\/id\/\d+)-[SML]\.jpg$/, `$1-${size}.jpg`)

export function resultFromDoc(d: OpenLibraryDoc): BookResult {
  return {
    id: `ol:${d.key.replace("/works/", "")}`,
    title: d.title.slice(0, 300),
    author: (d.author_name ?? []).slice(0, 2).join(", "),
    year: d.first_publish_year ?? null,
    isbn13: d.isbn?.find((i) => /^97[89]\d{10}$/.test(i)) ?? "",
    pages: d.number_of_pages_median ?? 0,
    coverUrl: d.cover_i ? coverUrlFromId(d.cover_i) : "",
    genre: guessGenre(d.subject ?? []),
  }
}

const cache = new Map<string, OpenLibraryDoc[]>()

// Open Library allows anonymous clients about one request a second, so
// requests start at least that far apart. They don't wait for each other to
// finish: a slow background lookup shouldn't hold up a search being typed.
const GAP_MS = 1000
let nextStart = 0

async function waitForTurn() {
  const now = Date.now()
  const at = Math.max(now, nextStart)
  nextStart = at + GAP_MS
  if (at > now) await new Promise((r) => setTimeout(r, at - now))
}

async function search(params: Record<string, string>, limit: number): Promise<OpenLibraryDoc[]> {
  const qs = new URLSearchParams({ ...params, fields: FIELDS, limit: String(limit) }).toString()
  const hit = cache.get(qs)
  if (hit) return hit
  await waitForTurn()
  const res = await fetch(`${API}?${qs}`)
  if (!res.ok) throw new Error(`Open Library ${res.status}`)
  const docs = ((await res.json()) as { docs?: OpenLibraryDoc[] }).docs ?? []
  cache.set(qs, docs)
  return docs
}

export async function searchBooks(query: string): Promise<BookResult[]> {
  const results = (await search({ q: query.trim() }, 20)).map(resultFromDoc)
  return results.filter((r, i) => results.findIndex((o) => o.id === r.id) === i)
}

// Cover, genre and page count for a saved book that has no cover yet: by ISBN
// if it has one, else by title and author. Throws only if Open Library can't
// be reached; "" means it has no cover for this book.
export async function lookupBook(
  book: Pick<Book, "title" | "author" | "isbn13">,
): Promise<{ coverUrl: string; genre: BookGenre | null; pages: number }> {
  const byIsbn = book.isbn13 ? await search({ q: `isbn:${book.isbn13}` }, 1) : []
  const byTitle = byIsbn.some((d) => d.cover_i)
    ? []
    : await search({ title: mainTitle(book.title), ...(book.author ? { author: book.author } : {}) }, 5)
  const withCover = [...byIsbn, ...byTitle].find((d) => d.cover_i)
  const best = byIsbn[0] ?? withCover
  return {
    coverUrl: withCover?.cover_i ? coverUrlFromId(withCover.cover_i) : "",
    genre: guessGenre(best?.subject ?? []),
    pages: best?.number_of_pages_median ?? 0,
  }
}

// Covers to choose from: the cover of each book a search matches.
export async function coverOptions(query: string): Promise<string[]> {
  const docs = await search({ q: query.trim() }, 30)
  return [...new Set(docs.flatMap((d) => (d.cover_i ? [coverUrlFromId(d.cover_i)] : [])))]
}
