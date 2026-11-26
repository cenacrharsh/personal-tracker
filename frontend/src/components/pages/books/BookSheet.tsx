import { useState } from "react"
import { ImageIcon, Trash2, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import type { Book } from "@/data/types"
import { todayKey } from "@/lib/dates"
import { BookCover } from "@/components/pages/books/BookCover"
import { CoverPicker } from "@/components/pages/books/CoverPicker"
import { Field, GenreToggle } from "@/components/pages/books/fields"

// One book's details, edited in place. A bottom sheet on phones, a centred
// dialog above. Every change saves straight away.
export function BookSheet({
  book,
  onOpenChange,
  onSave,
  onDelete,
}: {
  book: Book | null
  onOpenChange: (open: boolean) => void
  onSave: (book: Book) => void
  onDelete: (book: Book) => void
}) {
  // Keep showing the last book while the sheet animates closed.
  const [shown, setShown] = useState(book)
  if (book && book !== shown) setShown(book)
  const [pickingFor, setPickingFor] = useState<string | null>(null)
  const picking = !!shown && pickingFor === shown.id

  const update = (patch: Partial<Book>) => shown && onSave({ ...shown, ...patch })

  return (
    <Dialog open={!!book} onOpenChange={onOpenChange}>
      <DialogContent className="top-auto bottom-0 max-h-[92dvh] max-w-full translate-y-0 gap-5 overflow-y-auto overscroll-contain rounded-b-none pb-[calc(1rem+env(safe-area-inset-bottom))] data-open:slide-in-from-bottom-4 sm:top-1/2 sm:bottom-auto sm:max-w-md sm:-translate-y-1/2 sm:rounded-b-xl sm:pb-4">
        {!shown ? null : picking ? (
          <>
            <DialogTitle className="sr-only">Choose a cover</DialogTitle>
            <DialogDescription className="sr-only">Pick a cover for {shown.title}.</DialogDescription>
            <CoverPicker
              book={shown}
              onBack={() => setPickingFor(null)}
              onPick={(coverUrl) => {
                update({ coverUrl })
                setPickingFor(null)
              }}
            />
          </>
        ) : (
          <>
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => setPickingFor(shown.id)}
                className="group relative w-28 shrink-0 self-start rounded-md sm:w-32"
                aria-label="Change cover"
              >
                <BookCover book={shown} size="L" under="M" className="w-full shadow-xl shadow-black/50" />
                <span className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-center gap-1 rounded-md bg-black/65 py-1.5 text-[11px] font-medium text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100">
                  <ImageIcon className="size-3.5" />
                  Change
                </span>
              </button>
              <DialogHeader className="min-w-0 flex-1 gap-1.5 pt-1 text-left">
                <DialogTitle className="pr-8 text-lg leading-snug font-semibold">{shown.title}</DialogTitle>
                <DialogDescription>{shown.author || "Unknown author"}</DialogDescription>
                {shown.pages ? <p className="text-xs text-muted-foreground">{shown.pages.toLocaleString("en-IN")} pages</p> : null}
              </DialogHeader>
            </div>

            <Field
              label="Finished on"
              hint={shown.dateRead ? undefined : "No date yet, so this book doesn't count toward any year."}
            >
              <div className="flex gap-2">
                <Input
                  type="date"
                  value={shown.dateRead ?? ""}
                  max={todayKey()}
                  onChange={(e) => update({ dateRead: e.target.value || null })}
                  className="h-11 flex-1 text-base scheme-dark"
                  aria-label="Date finished"
                />
                {shown.dateRead ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11 pointer-coarse:size-11"
                    onClick={() => update({ dateRead: null })}
                    aria-label="Clear date"
                  >
                    <X className="size-4" />
                  </Button>
                ) : (
                  <Button variant="outline" size="lg" className="h-11" onClick={() => update({ dateRead: todayKey() })}>
                    Today
                  </Button>
                )}
              </div>
            </Field>

            <Field label="Type">
              <GenreToggle value={shown.genre} onChange={(genre) => update({ genre })} />
            </Field>

            <Button
              variant="ghost"
              className="h-11 w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => onDelete(shown)}
            >
              <Trash2 className="size-4" />
              Remove from my books
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
