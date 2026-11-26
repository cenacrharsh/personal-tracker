import { describe, expect, it } from "vitest"

import { coverSrc, resultFromDoc } from "./bookSearch"

describe("resultFromDoc", () => {
  it("maps an Open Library work", () => {
    expect(
      resultFromDoc({
        key: "/works/OL17930368W",
        title: "Atomic Habits",
        author_name: ["James Clear"],
        first_publish_year: 2016,
        cover_i: 12539702,
        isbn: ["1473537800", "9780735211292"],
        number_of_pages_median: 322,
        subject: ["Habit", "psychology"],
      }),
    ).toEqual({
      id: "ol:OL17930368W",
      title: "Atomic Habits",
      author: "James Clear",
      year: 2016,
      isbn13: "9780735211292",
      pages: 322,
      coverUrl: "https://covers.openlibrary.org/b/id/12539702-M.jpg",
      genre: "nonfiction",
    })
  })

  it("copes with a bare result", () => {
    expect(resultFromDoc({ key: "/works/OL1W", title: "X" })).toMatchObject({
      author: "",
      year: null,
      isbn13: "",
      pages: 0,
      coverUrl: "",
      genre: null,
    })
  })
})

describe("coverSrc", () => {
  it("switches Open Library cover sizes and leaves other links alone", () => {
    expect(coverSrc("https://covers.openlibrary.org/b/id/1-M.jpg", "L")).toBe("https://covers.openlibrary.org/b/id/1-L.jpg")
    expect(coverSrc("https://example.com/cover-M.jpg", "L")).toBe("https://example.com/cover-M.jpg")
  })
})
