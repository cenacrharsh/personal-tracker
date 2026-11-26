import { User } from "../models/User.js"
import { TrackerEntry } from "../models/TrackerEntry.js"
import { buildReport, periodFor, renderEmail, reportDates } from "./habitReport.js"

const REPORT_KINDS = ["weekly", "monthly"]
const TIMER_MS = 5 * 60_000

async function sendEmail(to, { subject, text, html }) {
  const from = process.env.REPORT_FROM_EMAIL || "Habit Tracker <onboarding@resend.dev>"
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, text, html }),
  })
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`)
}

// Sends `kind` to one user unless its current period already went out. The
// timer and the app-open check can race, so the period is claimed atomically
// first — whichever runs second finds it taken. A failed send releases the
// claim so the next check retries. Returns true if an email was sent.
async function sendReportIfDue(user, kind, { today, dueDay }) {
  const { start } = periodFor(kind, dueDay)
  const field = `reportsSent.${kind}`
  if (user.reportsSent?.[kind] === start) return false // cheap pre-check; the claim below decides
  const claim = await User.updateOne(
    { _id: user._id, habitReports: true, [field]: { $ne: start } },
    { $set: { [field]: start } },
  )
  if (claim.modifiedCount === 0) return false

  const entries = await TrackerEntry.find({ userId: user._id }).sort({ date: 1 })
  const byKey = {}
  for (const e of entries) (byKey[e.trackerKey] ??= []).push(e.date)
  const appUrl = process.env.APP_URL?.replace(/\/$/, "")
  const email = renderEmail(buildReport(kind, byKey, dueDay, today), { name: user.name, appUrl })

  try {
    await sendEmail(user.email, email)
  } catch (e) {
    await User.updateOne({ _id: user._id, [field]: start }, { $unset: { [field]: "" } })
    throw e
  }
  return true
}

// Sends every report that's due for one user. Returns the kinds sent.
export async function sendPendingReports(user) {
  const sent = []
  if (!user?.habitReports || !process.env.RESEND_API_KEY) return sent
  const dates = reportDates()
  for (const kind of REPORT_KINDS) {
    try {
      if (await sendReportIfDue(user, kind, dates)) sent.push(kind)
    } catch (e) {
      console.error(`[habit report] ${kind} for ${user.email} failed:`, e.message)
    }
  }
  return sent
}

// Sends on time (09:00 IST) whenever the server is awake then. On Render's
// free tier it sleeps when idle, and the app-open check catches up instead.
export function startReportTimer() {
  if (!process.env.RESEND_API_KEY) return
  setInterval(async () => {
    try {
      for (const user of await User.find({ habitReports: true })) await sendPendingReports(user)
    } catch (e) {
      console.error("[habit report] timer failed:", e.message)
    }
  }, TIMER_MS).unref()
}
