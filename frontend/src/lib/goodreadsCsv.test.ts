import { describe, expect, it } from "vitest"

import { booksFromGoodreadsCsv, isbn10to13, parseCsv } from "./goodreadsCsv"

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, commas and line breaks in fields", () => {
    expect(parseCsv('a,"b, c","say ""hi""","line\nbreak"\r\n1,2,3,4\n')).toEqual([
      ["a", "b, c", 'say "hi"', "line\nbreak"],
      ["1", "2", "3", "4"],
    ])
  })

  it("keeps empty fields and skips blank lines", () => {
    expect(parseCsv("a,,c\n\n")).toEqual([["a", "", "c"]])
  })
})

// Columns and quirks as in a real Goodreads export (trimmed to what matters).
const HEADER =
  "Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies"

const row = (cells: string[]) => cells.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")

const csv = [
  `\uFEFF${HEADER}`,
  row([
    "7235533", "The Way of Kings (The Stormlight Archive, #1)", "Brandon Sanderson", "Sanderson, Brandon", "",
    '="0765326353"', '="9780765326355"', "5", "4.65", "Tor Books", "Hardcover", "1007", "2010", "2010",
    "2024/03/15", "2024/01/02", "fantasy, favourites", "fantasy (#3)", "read", "Loved it, truly.", "", "", "1", "0",
  ]),
  row([
    "40121378", "Atomic Habits", "James    Clear", "Clear, James", "", '="0735211299"', '=""', "0", "4.37", "Avery", "Kindle Edition",
    "", "2018", "2018", "", "2025/07/01", "", "", "read", "", "", "", "1", "0",
  ]),
  row([
    "1", "Want To Read Book", "Someone", "", "", '=""', '=""', "0", "4", "", "", "200", "", "", "", "2025/01/01",
    "to-read", "to-read (#1)", "to-read", "", "", "", "0", "0",
  ]),
].join("\n")

describe("booksFromGoodreadsCsv", () => {
  const { books, otherShelves } = booksFromGoodreadsCsv(csv)

  it("imports only the read shelf and counts the rest", () => {
    expect(books.map((b) => b.id)).toEqual(["gr:7235533", "gr:40121378"])
    expect(otherShelves).toBe(1)
  })

  it("maps a full row", () => {
    expect(books[0]).toEqual({
      id: "gr:7235533",
      title: "The Way of Kings (The Stormlight Archive, #1)",
      author: "Brandon Sanderson",
      isbn13: "9780765326355",
      pages: 1007,
      coverUrl: null,
      dateRead: "2024-03-15",
      rating: 5,
      genre: "fiction",
    })
  })

  it("leaves missing details empty: pages, rating or genre", () => {
    expect(books[1]).toMatchObject({ pages: 0, rating: 0, genre: null })
  })

  it("uses the date added when there's no read date", () => {
    expect(books[1].dateRead).toBe("2025-07-01")
    expect(booksFromGoodreadsCsv(csv.replace("2025/07/01", "")).books[1].dateRead).toBeNull()
  })

  it("tidies runs of spaces and converts a lone ISBN-10", () => {
    expect(books[1]).toMatchObject({ author: "James Clear", isbn13: "9780735211292" })
  })

  it("reads ratings written as decimals", () => {
    const text = csv.replace(",0,4.37,", ",4.0,4.37,")
    expect(booksFromGoodreadsCsv(text).books[1].rating).toBe(4)
  })

  it("rejects a file that isn't a Goodreads export", () => {
    expect(() => booksFromGoodreadsCsv("name,email\nx,y")).toThrow(/Goodreads/)
  })
})

describe("isbn10to13", () => {
  it("matches the ISBN-13 Goodreads gives for the same book", () => {
    expect(isbn10to13("0312375069")).toBe("9780312375065")
    expect(isbn10to13("9386224585")).toBe("9789386224583")
    expect(isbn10to13("043965548X")).toBe("9780439655484")
  })
})
