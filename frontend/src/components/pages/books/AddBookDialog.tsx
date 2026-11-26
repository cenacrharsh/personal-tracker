import { useEffect, useState } from "react"
import { Check, ChevronLeft, PenLine, Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import type { Book } from "@/data/types"
import { matchKey, newBookId } from "@/lib/books"
import { searchBooks, type BookResult } from "@/lib/bookSearch"
import { todayKey } from "@/lib/dates"
import { BookCover } from "@/components/pages/books/BookCover"
import { Field, GenreToggle } from "@/components/pages/books/fields"

type Result = { query: string; status: "done" | "error"; books: BookResult[] }
// The book being confirmed. `manual`: typed in, not picked from a search.
type Draft = { book: Book; manual: boolean; guessed: boolean }

const fromResult = (r: BookResult): Draft => ({
  book: {
    id: r.id,
    title: r.title,
    author: r.author,
    isbn13: r.isbn13,
    pages: r.pages,
    coverUrl: r.coverUrl, // "" when Open Library has none: a lookup wouldn't find one either
    dateRead: todayKey(),
    rating: 0,
    genre: r.genre,
  },
  manual: false,
  guessed: r.genre !== null,
})

export function AddBookDialog({
  have,
  onOpenChange,
  onAdd,
}: {
  have: { ids: Set<string>; keys: Set<string> }
  onOpenChange: (open: boolean) => void
  onAdd: (book: Book) => void
}) {
  const [query, setQuery] = useState("")
  const [submitted, setSubmitted] = useState("")
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)

  // Search as you type, once typing pauses.
  useEffect(() => {
    const t = setTimeout(() => setSubmitted(query.trim()), 400)
    return () => clearTimeout(t)
  }, [query])

  useEffect(() => {
    if (submitted.length < 2) return
    let cancelled = false
    searchBooks(submitted).then(
      (books) => !cancelled && setResult({ query: submitted, status: "done", books }),
      () => !cancelled && setResult({ query: submitted, status: "error", books: [] }),
    )
    return () => {
      cancelled = true
    }
  }, [submitted, attempt])

  const trimmed = query.trim()
  const shown = result?.query === submitted ? result : null
  // Waiting on the pause in typing counts as searching too.
  const searching = trimmed !== submitted || !shown
  const isAdded = (r: BookResult) => have.ids.has(r.id) || have.keys.has(matchKey(r.title, r.author))

  const addManually = () =>
    setDraft({
      book: {
        id: newBookId(),
        title: trimmed,
        author: "",
        isbn13: "",
        pages: 0,
        coverUrl: null, // looked up after saving, by title and author
        dateRead: todayKey(),
        rating: 0,
        genre: null,
      },
      manual: true,
      guessed: false,
    })

  const edit = (patch: Partial<Book>) => setDraft((d) => d && { ...d, book: { ...d.book, ...patch } })

  const add = () => {
    if (!draft || !draft.book.title.trim()) return
    onAdd({ ...draft.book, title: draft.book.title.trim(), author: draft.book.author.trim() })
    onOpenChange(false)
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      {/* Anchored near the top on phones so the keyboard doesn't cover the results. */}
      <DialogContent className="top-[calc(env(safe-area-inset-top)+0.75rem)] flex max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top))] translate-y-0 flex-col gap-4 sm:top-[10vh] sm:max-h-[80vh] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">{draft ? "Add book" : "What did you finish?"}</DialogTitle>
          <DialogDescription className="sr-only">Search for a book to add it to the books you've read.</DialogDescription>
        </DialogHeader>

        {draft ? (
          <div className="-mx-1 min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-1">
            <div className="flex gap-4">
              <BookCover book={draft.book} size="M" under="S" className="w-24 shrink-0 self-start shadow-lg shadow-black/50" />
              <div className="min-w-0 flex-1 space-y-2">
                {draft.manual ? (
                  <>
                    <Input
                      autoFocus
                      value={draft.book.title}
                      onChange={(e) => edit({ title: e.target.value })}
                      placeholder="Title"
                      maxLength={300}
                      className="h-11 text-base"
                      aria-label="Title"
                    />
                    <Input
                      value={draft.book.author}
                      onChange={(e) => edit({ author: e.target.value })}
                      placeholder="Author"
                      maxLength={300}
                      className="h-11 text-base"
                      aria-label="Author"
                    />
                  </>
                ) : (
                  <>
                    <div className="text-lg leading-snug font-semibold">{draft.book.title}</div>
                    <div className="text-sm text-muted-foreground">{draft.book.author || "Unknown author"}</div>
                    {draft.book.pages ? (
                      <div className="text-xs text-muted-foreground">{draft.book.pages.toLocaleString("en-IN")} pages</div>
                    ) : null}
                  </>
                )}
              </div>
            </div>

            <Field label="Finished on">
              <Input
                type="date"
                value={draft.book.dateRead ?? ""}
                max={todayKey()}
                onChange={(e) => edit({ dateRead: e.target.value || null })}
                className="h-11 text-base scheme-dark"
                aria-label="Date finished"
              />
            </Field>

            <Field
              label="Type"
              hint={draft.guessed ? "Guessed from Open Library's subjects. Change it if it's wrong." : undefined}
            >
              <GenreToggle
                value={draft.book.genre}
                onChange={(genre) => setDraft((d) => d && { ...d, guessed: false, book: { ...d.book, genre } })}
              />
            </Field>

            <div className="flex gap-2 pt-1">
              <Button variant="outline" size="lg" className="h-11 flex-1" onClick={() => setDraft(null)}>
                <ChevronLeft className="size-4" />
                Back
              </Button>
              <Button size="lg" className="h-11 flex-2" onClick={add} disabled={!draft.book.title.trim()}>
                Add book
              </Button>
            </div>
          </div>
        ) : (
          <>
            <form
              className="relative"
              onSubmit={(e) => {
                e.preventDefault()
                setSubmitted(trimmed)
              }}
            >
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Title, author or ISBN"
                className="h-11 pl-9 text-base"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="search"
                aria-label="Search books"
              />
            </form>

            <div className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1">
              {trimmed.length < 2 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Start typing to search millions of books</p>
              ) : searching ? (
                <div className="space-y-2" aria-label="Searching">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-3 px-2 py-1.5">
                      <Skeleton className="h-15 w-10 rounded" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : shown?.status === "error" ? (
                <div className="space-y-2 py-6 text-center">
                  <p className="text-sm text-muted-foreground">Couldn't reach Open Library. Check your connection.</p>
                  <Button variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
                    Try again
                  </Button>
                </div>
              ) : shown && shown.books.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No books found for "{trimmed}"</p>
              ) : (
                <ul className="space-y-0.5">
                  {shown?.books.map((r) => {
                    const added = isAdded(r)
                    return (
                      <li key={r.id}>
                        <button
                          type="button"
                          disabled={added}
                          onClick={() => setDraft(fromResult(r))}
                          className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/60 active:bg-muted disabled:opacity-60"
                        >
                          <BookCover book={r} size="S" className="w-10 shrink-0 rounded-sm shadow shadow-black/40" />
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-2 leading-snug font-medium">{r.title}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {[r.author, r.year].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                          {added ? (
                            <span className="flex shrink-0 items-center gap-1 text-xs text-emerald-300">
                              <Check className="size-3.5" /> Added
                            </span>
                          ) : null}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <div className="space-y-2 border-t border-border/60 pt-3">
              <Button variant="outline" size="lg" className="h-11 w-full" onClick={addManually}>
                <PenLine className="size-4" />
                Can't find it? Add it yourself
              </Button>
              <p className="text-[11px] text-muted-foreground">Search and covers © Open Library</p>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
