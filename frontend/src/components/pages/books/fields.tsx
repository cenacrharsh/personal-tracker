import type { ReactNode } from "react"
import { Feather, Lightbulb } from "lucide-react"

import type { BookGenre } from "@/data/types"
import { BOOK_GENRE_LABELS } from "@/lib/tokens"
import { cn } from "@/lib/utils"

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      {children}
      {hint ? <div className="text-xs text-muted-foreground">{hint}</div> : null}
    </div>
  )
}

const GENRES: { value: BookGenre; icon: typeof Feather; active: string }[] = [
  { value: "fiction", icon: Feather, active: "bg-purple-500/20 text-purple-200 ring-purple-400/40" },
  { value: "nonfiction", icon: Lightbulb, active: "bg-amber-500/20 text-amber-200 ring-amber-400/40" },
]

// Tap the chosen one again to clear it.
export function GenreToggle({ value, onChange }: { value: BookGenre | null; onChange: (g: BookGenre | null) => void }) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted/50 p-1" role="radiogroup" aria-label="Fiction or non-fiction">
      {GENRES.map(({ value: g, icon: Icon, active }) => (
        <button
          key={g}
          type="button"
          role="radio"
          aria-checked={value === g}
          onClick={() => onChange(value === g ? null : g)}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium transition",
            value === g ? `ring-1 ${active}` : "text-muted-foreground hover:bg-background/40 hover:text-foreground",
          )}
        >
          <Icon className="size-4" />
          {BOOK_GENRE_LABELS[g]}
        </button>
      ))}
    </div>
  )
}
