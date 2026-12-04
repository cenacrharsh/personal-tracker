import { create } from "zustand"
import { persist } from "zustand/middleware"

import { formatCompactINR, formatINR } from "@/lib/money"

type PrivacyState = {
  hidden: boolean
  setHidden: (hidden: boolean) => void
}

// Hides rupee amounts on the wealth pages (Overview, Holdings), for showing the
// app to someone. Kept per device, so it stays on across reloads until switched off.
export const usePrivacyStore = create<PrivacyState>()(
  persist(
    (set) => ({
      hidden: false,
      setHidden: (hidden) => set({ hidden }),
    }),
    { name: "privacy" },
  ),
)

export const MASKED_AMOUNT = "₹ •••••"
const masked = () => MASKED_AMOUNT

// The money formatters, masked while amounts are hidden.
export function useMoney() {
  const hidden = usePrivacyStore((s) => s.hidden)
  return hidden
    ? { formatINR: masked, formatCompactINR: masked }
    : { formatINR, formatCompactINR }
}
