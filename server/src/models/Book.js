import mongoose from "mongoose"

// One document per finished book.
const bookSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    bookId: { type: String, required: true }, // "gr:<goodreads id>" | "ol:<work id>" | "m:<random>"
    title: { type: String, required: true },
    author: { type: String, default: "" },
    isbn13: { type: String, default: "" },
    pages: { type: Number, default: 0 }, // 0 = unknown
    coverUrl: { type: String, default: null }, // null = not looked up yet, "" = none found
    dateRead: { type: String, default: null }, // "YYYY-MM-DD"; null = read, date unknown
    rating: { type: Number, default: 0 }, // 1-5, 0 = unrated
    genre: { type: String, default: null }, // "fiction" | "nonfiction" | null = not tagged
  },
  { timestamps: true },
)

bookSchema.index({ userId: 1, bookId: 1 }, { unique: true })

export const Book = mongoose.model("Book", bookSchema)
