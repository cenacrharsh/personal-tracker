import { useState } from "react"
import { Minus, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

const PRESETS = [12, 24, 36, 52]
const clamp = (n: number) => Math.min(1000, Math.max(1, Math.round(n)))

export function GoalDialog({
  goal,
  onOpenChange,
  onSave,
}: {
  goal: number
  onOpenChange: (open: boolean) => void
  onSave: (goal: number) => void
}) {
  // Kept as typed, so the field can be cleared and retyped.
  const [text, setText] = useState(String(goal))
  const value = clamp(Number(text) || 1)
  const valid = Number(text) >= 1

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-lg">Yearly reading goal</DialogTitle>
          <DialogDescription>How many books do you want to finish each year?</DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center gap-4 py-2">
          <Button
            variant="outline"
            size="icon"
            className="size-12 rounded-full pointer-coarse:size-12"
            onClick={() => setText(String(clamp(value - 1)))}
            disabled={value <= 1}
            aria-label="One fewer"
          >
            <Minus className="size-5" />
          </Button>
          <div className="w-28 text-center">
            <input
              inputMode="numeric"
              value={text}
              onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 4))}
              className="w-full bg-transparent text-center text-5xl font-semibold tracking-tight tabular-nums outline-none"
              aria-label="Books per year"
            />
            <div className="text-xs text-muted-foreground">books a year</div>
          </div>
          <Button
            variant="outline"
            size="icon"
            className="size-12 rounded-full pointer-coarse:size-12"
            onClick={() => setText(String(clamp(value + 1)))}
            aria-label="One more"
          >
            <Plus className="size-5" />
          </Button>
        </div>

        <div className="flex justify-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setText(String(p))}
              className={cn(
                "relative touch-target rounded-full px-3 py-1 text-sm transition",
                value === p ? "bg-indigo-500/20 text-indigo-200" : "bg-muted/60 text-muted-foreground hover:text-foreground",
              )}
            >
              {p}
            </button>
          ))}
        </div>
        <p className="text-center text-xs text-muted-foreground">
          {value === 52 ? "A book a week" : value >= 12 ? `About ${Math.round((value / 12) * 10) / 10} a month` : `One every ${Math.round(12 / value)} months or so`}
        </p>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!valid}
            onClick={() => {
              onSave(value)
              onOpenChange(false)
            }}
          >
            Save goal
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
