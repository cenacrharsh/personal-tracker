import { useState } from "react"
import { Eye, EyeOff } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { usePrivacyStore } from "@/store/usePrivacyStore"

// Not a security boundary — it only keeps onlookers from un-hiding amounts.
const PIN = "22101997"

export function PrivacyToggle() {
  const hidden = usePrivacyStore((s) => s.hidden)
  const setHidden = usePrivacyStore((s) => s.setHidden)
  const [askPin, setAskPin] = useState(false)

  if (!hidden) {
    return (
      <Button variant="outline" size="sm" onClick={() => setHidden(true)}>
        <EyeOff />
        Hide amounts
      </Button>
    )
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setAskPin(true)}>
        <Eye />
        Show amounts
      </Button>
      {askPin ? (
        <PinDialog
          onOpenChange={setAskPin}
          onUnlock={() => {
            setAskPin(false)
            setHidden(false)
          }}
        />
      ) : null}
    </>
  )
}

function PinDialog({
  onOpenChange,
  onUnlock,
}: {
  onOpenChange: (open: boolean) => void
  onUnlock: () => void
}) {
  const [pin, setPin] = useState("")
  const [wrong, setWrong] = useState(false)

  const submit = () => {
    if (pin === PIN) onUnlock()
    else {
      setWrong(true)
      setPin("")
    }
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xs">
        <DialogHeader>
          <DialogTitle className="text-lg">Show amounts</DialogTitle>
          <DialogDescription>Enter your PIN to show amounts.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
          className="space-y-2"
        >
          <Input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, ""))
              setWrong(false)
            }}
            aria-label="PIN"
            aria-invalid={wrong}
            className="text-center text-lg tracking-[0.3em]"
          />
          {wrong ? <p className="text-center text-xs text-rose-300">Wrong PIN</p> : null}
        </form>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={pin.length === 0} onClick={submit}>
            Unlock
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
