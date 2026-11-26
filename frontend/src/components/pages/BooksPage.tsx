import { useEffect, useMemo, useState } from "react"
import { BookOpen, CalendarX2, FileUp, Loader2, Pencil, Plus } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/primitives/EmptyState"
import { RingProgress } from "@/components/primitives/RingProgress"
import { YearPicker } from "@/components/primitives/YearPicker"
import { useBooksStore } from "@/store/useBooksStore"
import type { Book, BookGenre } from "@/data/types"
import {
  booksInYear,
  firstYear,
  genreCounts,
  goalPace,
  matchKey,
  monthCounts,
  searchTitle,
  sortByDateRead,
  topAuthors,
  totalPages,
  yearCounts,
  yearOf,
  type GoalPace,
} from "@/lib/books"
import { MONTHS } from "@/lib/dates"
import { BOOK_GENRE_COLORS, BOOK_GENRE_LABELS } from "@/lib/tokens"
import { cn } from "@/lib/utils"
import { BookCover } from "@/components/pages/books/BookCover"
import { BookSheet } from "@/components/pages/books/BookSheet"
import { AddBookDialog } from "@/components/pages/books/AddBookDialog"
import { ImportDialog } from "@/components/pages/books/ImportDialog"
import { GoalDialog } from "@/components/pages/books/GoalDialog"

type Filter = "all" | BookGenre | "untagged"

const bookCount = (n: number) => `${n} ${n === 1 ? "book" : "books"}`

function paceText(pace: GoalPace, count: number, goal: number, year: number): { title: string; sub: string } {
  switch (pace.kind) {
    case "reached":
      return {
        title: pace.extra > 0 ? `Goal beaten by ${bookCount(pace.extra)}` : "Goal reached",
        sub: `${bookCount(count)} finished in ${year}`,
      }
    case "missed":
      return { title: `${bookCount(count)} in ${year}`, sub: `${pace.short} short of the goal of ${goal}` }
    case "ahead":
      return { title: `${bookCount(pace.by)} ahead`, sub: `${goal - count} more to reach ${goal}` }
    case "behind":
      return { title: `${bookCount(pace.by)} behind`, sub: `${goal - count} more to reach ${goal}` }
    case "on-track":
      return { title: "Right on track", sub: `${goal - count} more to reach ${goal}` }
  }
}

const shortDate = (key: string) => `${Number(key.slice(8, 10))} ${MONTHS[Number(key.slice(5, 7)) - 1]}`

function BookGrid({ books, onOpen }: { books: Book[]; onOpen: (id: string) => void }) {
  return (
    <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 sm:gap-x-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
      {books.map((b) => (
        <li key={b.id}>
          <button
            type="button"
            onClick={() => onOpen(b.id)}
            className="group block w-full rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="relative">
              <BookCover
                book={b}
                className="w-full shadow-md shadow-black/40 transition duration-200 group-hover:-translate-y-1 group-hover:shadow-xl group-hover:shadow-black/50 group-active:scale-[0.97]"
              />
              {b.genre ? (
                <span
                  className="absolute top-1.5 right-1.5 size-2.5 rounded-full ring-2 ring-black/50"
                  style={{ background: BOOK_GENRE_COLORS[b.genre] }}
                  title={BOOK_GENRE_LABELS[b.genre]}
                />
              ) : null}
            </div>
            <div className="mt-2 line-clamp-2 text-xs leading-snug font-medium">{searchTitle(b.title)}</div>
            <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{b.author}</div>
            {b.dateRead ? (
              <div className="mt-0.5 text-[10px] text-muted-foreground/70 tabular-nums">{shortDate(b.dateRead)}</div>
            ) : null}
          </button>
        </li>
      ))}
    </ul>
  )
}

type Bar = { key: string | number; label: string; short?: string; count: number; current?: boolean }

// Small bar chart: a month per bar for a year, or a year per bar for all time.
// With `onSelect`, bars are buttons.
function Bars({ bars, label, onSelect }: { bars: Bar[]; label: string; onSelect?: (bar: Bar) => void }) {
  const max = Math.max(1, ...bars.map((b) => b.count))
  return (
    <div
      className="grid h-full gap-1 sm:gap-1.5"
      style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}
      role={onSelect ? "group" : "img"}
      aria-label={label}
    >
      {bars.map((bar) => {
        const body = (
          <>
            <span className={cn("text-[10px] tabular-nums", bar.count ? "text-foreground/80" : "text-transparent")}>{bar.count}</span>
            <span
              className="block w-full max-w-7 rounded-t-[3px] transition-[height] duration-500"
              style={{
                height: bar.count ? `${Math.max(10, (bar.count / max) * 56)}px` : "3px",
                background: bar.count ? (bar.current ? "#818cf8" : "#6366f1") : "rgb(255 255 255 / 0.08)",
              }}
            />
            <span className={cn("text-[10px]", bar.current ? "font-semibold text-indigo-300" : "text-muted-foreground")}>
              {bar.short ? (
                <>
                  <span className="sm:hidden">{bar.short}</span>
                  <span className="hidden sm:inline">{bar.label}</span>
                </>
              ) : (
                bar.label
              )}
            </span>
          </>
        )
        return onSelect ? (
          <button
            key={bar.key}
            type="button"
            onClick={() => onSelect(bar)}
            className="flex min-w-0 flex-col items-center justify-end gap-1 rounded-md transition hover:bg-muted/40"
            aria-label={`${bar.label}: ${bookCount(bar.count)}`}
          >
            {body}
          </button>
        ) : (
          <div key={bar.key} className="flex min-w-0 flex-col items-center justify-end gap-1">
            {body}
          </div>
        )
      })}
    </div>
  )
}

function GenreSplit({ fiction, nonfiction }: { fiction: number; nonfiction: number }) {
  const total = fiction + nonfiction
  if (total === 0) return <div className="mt-2 text-sm text-muted-foreground">Not tagged</div>
  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
        <div style={{ width: `${(fiction / total) * 100}%`, background: BOOK_GENRE_COLORS.fiction }} />
        <div style={{ width: `${(nonfiction / total) * 100}%`, background: BOOK_GENRE_COLORS.nonfiction }} />
      </div>
      <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
        <span>{fiction} fic</span>
        <span>{nonfiction} non</span>
      </div>
    </div>
  )
}

export function BooksPage() {
  const books = useBooksStore((s) => s.books)
  const goal = useBooksStore((s) => s.goal)
  const loaded = useBooksStore((s) => s.loaded)
  const lookup = useBooksStore((s) => s.lookup)
  const hydrate = useBooksStore((s) => s.hydrate)
  const saveBook = useBooksStore((s) => s.saveBook)
  const removeBook = useBooksStore((s) => s.removeBook)
  const importBooks = useBooksStore((s) => s.importBooks)
  const setGoal = useBooksStore((s) => s.setGoal)

  const thisYear = new Date().getFullYear()
  const [year, setYear] = useState(thisYear)
  const [view, setView] = useState<"year" | "all">("year")
  const [filter, setFilter] = useState<Filter>("all")
  const [openId, setOpenId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<"add" | "import" | "goal" | null>(null)

  useEffect(() => {
    if (!loaded) hydrate().catch(() => toast.error("Couldn't load your books — reopen the page to retry"))
  }, [hydrate, loaded])

  const yearBooks = useMemo(() => booksInYear(books, year), [books, year])
  const undated = useMemo(
    () => books.filter((b) => !b.dateRead).sort((a, b) => a.title.localeCompare(b.title)),
    [books],
  )
  const have = useMemo(
    () => ({ ids: new Set(books.map((b) => b.id)), keys: new Set(books.map((b) => matchKey(b.title, b.author))) }),
    [books],
  )

  const allTime = view === "all"
  const dated = useMemo(() => sortByDateRead(books.filter((b) => b.dateRead)), [books])
  // What the stats and filter counts cover: one year, or every book.
  const scope = allTime ? books : yearBooks
  const counts = genreCounts(scope)
  const pages = totalPages(scope)
  const since = firstYear(books, thisYear)
  const perYear = Math.round(dated.length / (thisYear - since + 1))
  const authors = topAuthors(books, 3)
  const pace = goalPace(yearBooks.length, goal, year, new Date())
  const { title: paceTitle, sub: paceSub } = paceText(pace, yearBooks.length, goal, year)
  const percent = (yearBooks.length / goal) * 100
  const reached = pace.kind === "reached"
  const matches = (b: Book) => filter === "all" || (b.genre ?? "untagged") === filter
  const shownBooks = (allTime ? dated : yearBooks).filter(matches)
  // All time: one section per year, newest first.
  const groups: { year: number; books: Book[] }[] = []
  if (allTime) {
    for (const b of shownBooks) {
      const y = yearOf(b) as number
      if (groups.at(-1)?.year === y) groups.at(-1)!.books.push(b)
      else groups.push({ year: y, books: [b] })
    }
  }
  const shownUndated = undated.filter(matches)
  const openBook = books.find((b) => b.id === openId) ?? null

  const chips: { value: Filter; label: string; count: number; color?: string }[] = [
    { value: "all", label: "All", count: scope.length },
    { value: "fiction", label: "Fiction", count: counts.fiction, color: BOOK_GENRE_COLORS.fiction },
    { value: "nonfiction", label: "Non-fiction", count: counts.nonfiction, color: BOOK_GENRE_COLORS.nonfiction },
    ...(counts.untagged > 0 || filter === "untagged"
      ? [{ value: "untagged" as const, label: "Untagged", count: counts.untagged }]
      : []),
  ]

  const addBook = (book: Book) => {
    saveBook(book)
    const y = yearOf(book)
    if (y !== null && !allTime) setYear(y)
    setFilter("all")
    toast.success(`Added ${searchTitle(book.title)}`)
  }

  const deleteBook = (book: Book) => {
    setOpenId(null)
    removeBook(book.id)
    toast(`Removed ${searchTitle(book.title)}`, { action: { label: "Undo", onClick: () => saveBook(book) } })
  }

  const runImport = async (incoming: Book[]) => {
    const added = await importBooks(incoming)
    setFilter("all")
    toast.success(`Imported ${bookCount(added)}`, { description: "Finding their covers in the background." })
  }

  if (!loaded) {
    return (
      <div className="space-y-4 md:space-y-6">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Books</h1>
          <p className="text-sm text-muted-foreground">Loading your shelf…</p>
        </header>
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="aspect-2/3 w-full rounded-md" />
          ))}
        </div>
      </div>
    )
  }

  return (
    // Bottom room on phones so the floating add button never covers the last row.
    <div className="space-y-4 pb-20 md:space-y-6 lg:pb-0">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Books</h1>
          <p className="text-sm text-muted-foreground">
            {books.length === 0 ? "Your reading, year by year" : `${bookCount(books.length)} read in all`}
          </p>
        </div>
        <div className="hidden gap-2 lg:flex">
          <Button variant="outline" onClick={() => setDialog("import")}>
            <FileUp className="size-4" />
            Import from Goodreads
          </Button>
          <Button onClick={() => setDialog("add")}>
            <Plus className="size-4" />
            Add book
          </Button>
        </div>
      </header>

      {lookup && lookup.total > 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card/70 px-3 py-2.5 text-xs text-muted-foreground backdrop-blur">
          <Loader2 className="size-4 shrink-0 animate-spin text-indigo-300" />
          <span className="flex-1">
            Finding covers · {lookup.done} of {lookup.total}
          </span>
          <Progress value={(lookup.done / lookup.total) * 100} className="h-1 w-20 sm:w-32" />
        </div>
      ) : null}

      {books.length === 0 ? (
        <EmptyState
          icon={<BookOpen />}
          title="Start your bookshelf"
          hint="Bring in your Goodreads history, then add each book as you finish it. Covers are found for you."
          action={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button size="lg" className="h-11" onClick={() => setDialog("import")}>
                <FileUp className="size-4" />
                Import from Goodreads
              </Button>
              <Button size="lg" variant="outline" className="h-11" onClick={() => setDialog("add")}>
                <Plus className="size-4" />
                Add a book
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 md:gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            {/* Goal: tap the ring or the pencil to change it. */}
            <Card className="gap-0 overflow-hidden rounded-2xl border-border/60 bg-card/85 p-0 shadow-sm backdrop-blur">
              {allTime ? (
                <div className="flex items-center gap-4 p-4 md:gap-6 md:p-5">
                  <div className="flex size-24 shrink-0 flex-col items-center justify-center rounded-full bg-indigo-500/15 ring-8 ring-indigo-500/10 ring-inset">
                    <span className="text-2xl leading-none font-semibold tracking-tight tabular-nums">{books.length}</span>
                    <span className="mt-1 text-[11px] text-muted-foreground">books</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">All time</div>
                    <div className="mt-1 text-lg leading-tight font-semibold tracking-tight md:text-xl">
                      {bookCount(books.length)} since {since}
                    </div>
                    <div className="mt-0.5 text-sm text-muted-foreground">
                      About {perYear} a year · goal is {goal}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-4 p-4 md:gap-6 md:p-5">
                  <button
                    type="button"
                    onClick={() => setDialog("goal")}
                    className="shrink-0 rounded-full transition active:scale-95"
                    aria-label={`${yearBooks.length} of ${goal} books. Change yearly goal`}
                  >
                    <RingProgress percent={percent} size={96} stroke={8} color={reached ? "#10b981" : "#6366f1"}>
                      <span className="text-center leading-none">
                        <span className="block text-2xl font-semibold tracking-tight tabular-nums">{yearBooks.length}</span>
                        <span className="text-[11px] text-muted-foreground">of {goal}</span>
                      </span>
                    </RingProgress>
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{year} reading goal</div>
                    <div
                      className={cn(
                        "mt-1 text-lg leading-tight font-semibold tracking-tight md:text-xl",
                        reached && "text-emerald-300",
                        pace.kind === "behind" && "text-amber-200",
              )}
                  >
                    {paceTitle}
                  </div>
                  <div className="mt-0.5 text-sm text-muted-foreground">{paceSub}</div>
                  <button
                    type="button"
                    onClick={() => setDialog("goal")}
                    className="relative touch-target mt-2 inline-flex items-center gap-1 text-xs text-indigo-300 hover:text-indigo-200"
                  >
                    <Pencil className="size-3" />
                    {goal} books a year
                  </button>
                </div>
              </div>
              )}
              <dl className="mt-auto grid grid-cols-2 divide-x divide-border/60 border-t border-border/60">
                <div className="px-4 py-3 md:px-5">
                  <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Pages</dt>
                  <dd className="mt-1 text-lg font-semibold tracking-tight tabular-nums">
                    {pages ? pages.toLocaleString("en-IN") : "—"}
                  </dd>
                </div>
                <div className="min-w-0 px-4 py-3 md:px-5">
                  <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Type</dt>
                  <dd>
                    <GenreSplit fiction={counts.fiction} nonfiction={counts.nonfiction} />
                  </dd>
                </div>
              </dl>
            </Card>

            <Card className="gap-3 rounded-2xl border-border/60 bg-card/85 p-4 shadow-sm backdrop-blur md:p-5">
              {allTime ? (
                <>
                  <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                    Books by year <span className="normal-case">· tap a year to open it</span>
                  </div>
                  <div className="h-24">
                    <Bars
                      label="Books finished each year"
                      bars={yearCounts(books, since, thisYear).map((y) => ({
                        key: y.year,
                        label: String(y.year),
                        short: `’${String(y.year).slice(2)}`,
                        count: y.count,
                        current: y.year === thisYear,
                      }))}
                      onSelect={(bar) => {
                        setYear(Number(bar.key))
                        setView("year")
                      }}
                    />
                  </div>
                  {authors.length > 0 ? (
                    <div className="space-y-1.5 border-t border-border/60 pt-3">
                      <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Most read</div>
                      <ol className="space-y-1 text-sm">
                        {authors.map((a) => (
                          <li key={a.author} className="flex items-center justify-between gap-3">
                            <span className="truncate">{a.author}</span>
                            <span className="shrink-0 text-muted-foreground tabular-nums">{bookCount(a.count)}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ) : null}
                </>
              ) : (
                <>
                  <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Books by month</div>
                  <div className="h-24 lg:flex-1">
                    <Bars
                      label="Books finished each month"
                      bars={monthCounts(yearBooks).map((count, i) => ({
                        key: i,
                        label: MONTHS[i],
                        short: MONTHS[i][0],
                        count,
                        current: year === thisYear && i === new Date().getMonth(),
                      }))}
                    />
                  </div>
                </>
              )}
            </Card>
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-full border border-border/60 bg-card/70 p-1" role="radiogroup" aria-label="View">
                {(
                  [
                    ["year", "By year"],
                    ["all", "All time"],
                  ] as const
                ).map(([value, text]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={view === value}
                    onClick={() => setView(value)}
                    className={cn(
                      "relative touch-target h-8 rounded-full px-3.5 text-sm font-medium transition pointer-coarse:h-10",
                      view === value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {text}
                  </button>
                ))}
              </div>
              {allTime ? null : (
                <YearPicker
                  year={year}
                  onChange={setYear}
                  onJumpToday={() => setYear(thisYear)}
                  isThisYear={year === thisYear}
                  minYear={since}
                  maxYear={thisYear}
                />
              )}
            </div>
            <div
              className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0"
              role="group"
              aria-label="Filter by type"
            >
              {chips.map((c) => {
                const active = filter === c.value
                return (
                  <button
                    key={c.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(c.value)}
                    className={cn(
                      "flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm transition",
                      active
                        ? "border-transparent bg-foreground text-background"
                        : "border-border/60 bg-card/70 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {c.color ? <span className="size-2 rounded-full" style={{ background: c.color }} /> : null}
                    {c.label}
                    <span className="tabular-nums opacity-60">{c.count}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {shownBooks.length > 0 ? (
            allTime ? (
              <div className="space-y-6">
                {groups.map((g) => (
                  <section key={g.year} className="space-y-3">
                    <h2 className="flex items-baseline gap-2 text-sm font-semibold">
                      {g.year}
                      <span className="font-normal text-muted-foreground tabular-nums">{bookCount(g.books.length)}</span>
                    </h2>
                    <BookGrid books={g.books} onOpen={setOpenId} />
                  </section>
                ))}
              </div>
            ) : (
              <BookGrid books={shownBooks} onOpen={setOpenId} />
            )
          ) : allTime ? (
            shownUndated.length === 0 ? (
              <EmptyState
                icon={<BookOpen />}
                title={filter === "untagged" ? "Everything is tagged" : `No ${filter === "fiction" ? "fiction" : "non-fiction"} yet`}
              />
            ) : null
          ) : (
            <EmptyState
              icon={<BookOpen />}
              title={
                yearBooks.length === 0
                  ? year === thisYear
                    ? "Nothing finished this year yet"
                    : `No books finished in ${year}`
                  : filter === "untagged"
                    ? "Everything is tagged"
                    : `No ${filter === "fiction" ? "fiction" : "non-fiction"} in ${year}`
              }
              hint={year === thisYear && yearBooks.length === 0 ? "Add the next one you finish." : undefined}
              action={
                year === thisYear && yearBooks.length === 0 ? (
                  <Button onClick={() => setDialog("add")}>
                    <Plus className="size-4" />
                    Add book
                  </Button>
                ) : undefined
              }
            />
          )}

          {shownUndated.length > 0 ? (
            <section className="space-y-3 border-t border-border/60 pt-5">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-medium">
                  <CalendarX2 className="size-4 text-muted-foreground" />
                  No finish date
                  <span className="text-muted-foreground tabular-nums">{shownUndated.length}</span>
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Tap one to add the date, so it counts toward its year.</p>
              </div>
              <BookGrid books={shownUndated} onOpen={setOpenId} />
            </section>
          ) : null}

          <div className="flex justify-center pt-2 lg:hidden">
            <Button variant="ghost" className="text-muted-foreground" onClick={() => setDialog("import")}>
              <FileUp className="size-4" />
              Import from Goodreads
            </Button>
          </div>
        </>
      )}

      {/* Phones: the add button sits in thumb reach, just above the bottom nav. */}
      <Button
        size="icon-lg"
        className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 size-14 rounded-full shadow-lg shadow-black/40 lg:hidden"
        data-floating-action
        onClick={() => setDialog("add")}
        aria-label="Add book"
      >
        <Plus className="size-6" />
      </Button>

      <BookSheet
        book={openBook}
        onOpenChange={(open) => !open && setOpenId(null)}
        onSave={saveBook}
        onDelete={deleteBook}
      />

      {dialog === "add" ? (
        <AddBookDialog have={have} onOpenChange={(open) => !open && setDialog(null)} onAdd={addBook} />
      ) : dialog === "import" ? (
        <ImportDialog have={have} onOpenChange={(open) => !open && setDialog(null)} onImport={runImport} />
      ) : dialog === "goal" ? (
        <GoalDialog goal={goal} onOpenChange={(open) => !open && setDialog(null)} onSave={setGoal} />
      ) : null}
    </div>
  )
}
