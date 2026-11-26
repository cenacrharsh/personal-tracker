import { Router } from "express"

import { Book } from "../models/Book.js"
import { User } from "../models/User.js"
import { bookIdPattern, bookImportSchema, bookPutSchema, readingGoalSchema, validate } from "../validation.js"

const router = Router()

// Keeps a runaway client from filling the database.
const MAX_BOOKS = 5000

function checkId(req, res, next) {
  if (!bookIdPattern.test(req.params.id)) return res.status(400).json({ error: "invalid book id" })
  next()
}

const toClient = (b) => ({
  id: b.bookId,
  title: b.title,
  author: b.author,
  isbn13: b.isbn13,
  pages: b.pages,
  coverUrl: b.coverUrl,
  dateRead: b.dateRead,
  rating: b.rating,
  genre: b.genre,
})

// GET returns every book (newest read first) and the yearly goal.
router.get("/", async (req, res) => {
  const [books, user] = await Promise.all([
    Book.find({ userId: req.userId }).sort({ dateRead: -1, title: 1 }),
    User.findById(req.userId, "readingGoal"),
  ])
  res.json({ books: books.map(toClient), goal: user?.readingGoal ?? 12 })
})

// PUT sets the yearly reading goal. Before `/:id`, which "goal" isn't.
router.put("/goal", validate(readingGoalSchema), async (req, res) => {
  await User.updateOne({ _id: req.userId }, { $set: { readingGoal: req.body.goal } })
  res.json({ ok: true })
})

// POST adds books from a Goodreads export. Books already here are left as
// they are, so re-importing a newer export only adds what's new.
router.post("/import", validate(bookImportSchema), async (req, res) => {
  const ids = [...new Set(req.body.books.map((b) => b.id))]
  const [count, have] = await Promise.all([
    Book.countDocuments({ userId: req.userId }),
    Book.distinct("bookId", { userId: req.userId, bookId: { $in: ids } }),
  ])
  if (count + ids.length - have.length > MAX_BOOKS) {
    return res.status(400).json({ error: `at most ${MAX_BOOKS} books` })
  }
  const result = await Book.bulkWrite(
    req.body.books.map(({ id, ...fields }) => ({
      updateOne: {
        filter: { userId: req.userId, bookId: id },
        update: { $setOnInsert: { userId: req.userId, bookId: id, ...fields } },
        upsert: true,
      },
    })),
  )
  res.json({ ok: true, added: result.upsertedCount })
})

// PUT adds a book or replaces its details.
router.put("/:id", checkId, validate(bookPutSchema), async (req, res) => {
  const filter = { userId: req.userId, bookId: req.params.id }
  const exists = await Book.exists(filter)
  if (!exists && (await Book.countDocuments({ userId: req.userId })) >= MAX_BOOKS) {
    return res.status(400).json({ error: `at most ${MAX_BOOKS} books` })
  }
  await Book.updateOne(filter, { $set: req.body }, { upsert: true })
  res.json({ ok: true })
})

// DELETE removes a book. Idempotent.
router.delete("/:id", checkId, async (req, res) => {
  await Book.deleteOne({ userId: req.userId, bookId: req.params.id })
  res.json({ ok: true })
})

export default router
