import { useState, type DragEvent } from "react"
import { ExternalLink, FileUp, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { Book } from "@/data/types"
import { matchKey } from "@/lib/books"
import { booksFromGoodreadsCsv } from "@/lib/goodreadsCsv"
import { cn } from "@/lib/utils"

type Parsed = { fileName: string; read: number; fresh: Book[]; otherShelves: number }

const plural = (n: number, word: string) => `${n.toLocaleString("en-IN")} ${word}${n === 1 ? "" : "s"}`

// Goodreads has no API, so history comes from its library export (a CSV).
// Re-importing a newer export later only adds the books that are new.
export function ImportDialog({
  have,
  onOpenChange,
  onImport,
}: {
  have: { ids: Set<string>; keys: Set<string> }
  onOpenChange: (open: boolean) => void
  onImport: (books: Book[]) => Promise<void>
}) {
  const [parsed, setParsed] = useState<Parsed | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [saving, setSaving] = useState(false)

  const read = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setParsed(null)
    try {
      const { books, otherShelves } = booksFromGoodreadsCsv(await file.text())
      // Skip books already here, whether imported before or added by hand.
      const keys = new Set(have.keys)
      const fresh = books.filter((b) => {
        const key = matchKey(b.title, b.author)
        if (have.ids.has(b.id) || keys.has(key)) return false
        keys.add(key)
        return true
      })
      setParsed({ fileName: file.name, read: books.length, fresh, otherShelves })
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that file")
    }
  }

  const drop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    void read(e.dataTransfer.files[0])
  }

  const runImport = async () => {
    if (!parsed || parsed.fresh.length === 0) return
    setSaving(true)
    try {
      await onImport(parsed.fresh)
      onOpenChange(false)
    } catch {
      setError("Import failed. Check your connection and try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !saving && onOpenChange(open)}>
      <DialogContent className="max-h-[calc(100dvh-1.5rem)] gap-5 overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">Import from Goodreads</DialogTitle>
          <DialogDescription>Bring in every book on your Goodreads “Read” shelf, with the dates you finished them.</DialogDescription>
        </DialogHeader>

        <ol className="space-y-2.5 text-sm">
          {[
            <>
              On Goodreads, open{" "}
              <a
                href="https://www.goodreads.com/review/import"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 font-medium text-indigo-300 underline-offset-4 hover:underline"
              >
                Import and export
                <ExternalLink className="size-3" />
              </a>
            </>,
            <>Tap “Export Library” and download the file when it's ready</>,
            <>Choose that file below</>,
          ].map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                {i + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>

        <label
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={drop}
          className={cn(
            "flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors",
            dragging ? "border-indigo-400 bg-indigo-500/10" : "border-border/70 hover:border-border hover:bg-muted/30",
          )}
        >
          <FileUp className="size-7 text-muted-foreground" />
          <span className="text-sm font-medium">{parsed ? parsed.fileName : "Choose goodreads_library_export.csv"}</span>
          <span className="text-xs text-muted-foreground">{parsed ? "Tap to pick a different file" : "or drop it here"}</span>
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              void read(e.target.files?.[0])
              e.target.value = "" // so picking the same file again still reads it
            }}
          />
        </label>

        {error ? <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}

        {parsed ? (
          <div className="space-y-1 rounded-xl bg-muted/50 px-4 py-3 text-sm">
            <p className="font-medium">{plural(parsed.read, "book")} on your Read shelf</p>
            <p className="text-muted-foreground">
              {parsed.fresh.length === parsed.read
                ? "All of them are new here."
                : `${parsed.fresh.length.toLocaleString("en-IN")} new · ${(parsed.read - parsed.fresh.length).toLocaleString("en-IN")} already in your books`}
            </p>
            {parsed.otherShelves > 0 ? (
              <p className="text-xs text-muted-foreground">
                {plural(parsed.otherShelves, "book")} on other shelves (want to read, reading now, did not finish){" "}
                {parsed.otherShelves === 1 ? "is" : "are"} left out.
              </p>
            ) : null}
          </div>
        ) : null}

        <Button size="lg" className="h-11 w-full" disabled={!parsed || parsed.fresh.length === 0 || saving} onClick={runImport}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : null}
          {parsed && parsed.fresh.length > 0
            ? `Import ${plural(parsed.fresh.length, "book")}`
            : parsed
              ? "Nothing new to import"
              : "Import"}
        </Button>
        <p className="-mt-2 text-center text-xs text-muted-foreground">Covers are found automatically after importing.</p>
      </DialogContent>
    </Dialog>
  )
}
