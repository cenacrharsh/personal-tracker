import { useEffect, useState, type FormEvent } from "react"
import { Check, ChevronLeft, Link2, Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import type { Book } from "@/data/types"
import { searchTitle } from "@/lib/books"
import { coverOptions } from "@/lib/bookSearch"
import { BookCover } from "@/components/pages/books/BookCover"
import { cn } from "@/lib/utils"

type Result = { query: string; status: "done" | "error"; covers: string[] }

// Pick a cover from Open Library's matches, paste a link, or use the drawn one.
export function CoverPicker({
  book,
  onPick,
  onBack,
}: {
  book: Book
  onPick: (coverUrl: string) => void
  onBack: () => void
}) {
  const [query, setQuery] = useState(`${searchTitle(book.title)} ${book.author}`.trim())
  const [submitted, setSubmitted] = useState(query)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const [link, setLink] = useState("")

  useEffect(() => {
    let cancelled = false
    coverOptions(submitted).then(
      (covers) => !cancelled && setResult({ query: submitted, status: "done", covers }),
      () => !cancelled && setResult({ query: submitted, status: "error", covers: [] }),
    )
    return () => {
      cancelled = true
    }
  }, [submitted, attempt])

  const shown = result?.query === submitted ? result : null
  const linkOk = /^https:\/\/\S+$/.test(link.trim())

  const search = (e: FormEvent) => {
    e.preventDefault()
    if (query.trim().length >= 2) setSubmitted(query.trim())
  }

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="flex items-center gap-2 pr-8">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back to book">
          <ChevronLeft className="size-5" />
        </Button>
        <h2 className="text-lg font-medium">Choose a cover</h2>
      </div>

      <form className="relative" onSubmit={search}>
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-11 pl-9 text-base"
          enterKeyHint="search"
          aria-label="Search covers"
        />
      </form>

      <div className="min-h-40">
        {!shown ? (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="aspect-2/3 w-full rounded-md" />
            ))}
          </div>
        ) : shown.status === "error" ? (
          <div className="space-y-2 py-6 text-center">
            <p className="text-sm text-muted-foreground">Couldn't reach Open Library.</p>
            <Button variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </Button>
          </div>
        ) : shown.covers.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No covers found. Try a shorter search, or paste a link below.</p>
        ) : (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {shown.covers.map((url) => {
              const current = url === book.coverUrl
              return (
                <li key={url}>
                  <button
                    type="button"
                    onClick={() => onPick(url)}
                    className={cn(
                      "relative block w-full rounded-md transition active:scale-95",
                      current && "ring-2 ring-indigo-400 ring-offset-2 ring-offset-popover",
                    )}
                    aria-label={current ? "Current cover" : "Use this cover"}
                  >
                    <BookCover book={{ ...book, coverUrl: url }} size="M" className="w-full shadow-md shadow-black/40" />
                    {current ? (
                      <span className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-indigo-500 text-white">
                        <Check className="size-3.5" />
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
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="Or paste an image link (https://…)"
              className="h-11 pl-9 text-base"
              inputMode="url"
              autoComplete="off"
              aria-label="Cover image link"
            />
          </div>
          <Button size="lg" className="h-11" disabled={!linkOk} onClick={() => onPick(link.trim())}>
            Use
          </Button>
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground">Covers © Open Library</p>
          {book.coverUrl ? (
            <Button variant="ghost" size="sm" onClick={() => onPick("")}>
              Use a plain cover
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
