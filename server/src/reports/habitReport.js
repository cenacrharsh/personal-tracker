// Weekly / monthly habit report: pure date math + email rendering, no I/O.
// Date keys are "YYYY-MM-DD" strings in the owner's local (IST) calendar, the
// same keys the frontend writes, so plain string comparison orders them.

// Mirror of the catalog in frontend/src/components/pages/TrackersPage.tsx —
// keep goals and limits in sync when a tracker changes there.
export const HABITS = [
  { key: "gym", label: "Gym", polarity: "good", weekly: 3 },
  { key: "badminton", label: "Badminton", polarity: "good", weekly: 1 },
  { key: "junk", label: "Junk food", polarity: "bad", weekly: 2 },
  { key: "social", label: "Social media", polarity: "bad", weekly: 2 },
]

const DAY_MS = 86_400_000
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

const parse = (key) => new Date(`${key}T00:00:00Z`)
const fmt = (d) => d.toISOString().slice(0, 10)
export const shift = (key, days) => fmt(new Date(parse(key).getTime() + days * DAY_MS))
const daysIn = (start, end) => Math.round((parse(end) - parse(start)) / DAY_MS) + 1
const label = (key) => `${Number(key.slice(8))} ${MONTHS[Number(key.slice(5, 7)) - 1]}`

export function todayIn(timeZone, now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(now) // en-CA → YYYY-MM-DD
}

// Reports fall due at 09:00 IST (Sunday for weekly, the 1st for monthly), so
// periods are picked from `dueDay` — the IST date nine hours ago — which only
// rolls over to a new day at 09:00. `today` is the real IST date.
const SEND_HOUR = 9
export function reportDates(now = new Date()) {
  return {
    today: todayIn("Asia/Kolkata", now),
    dueDay: todayIn("Asia/Kolkata", new Date(now.getTime() - SEND_HOUR * 3_600_000)),
  }
}

// Monday on or before the given day.
function weekStart(key) {
  const dow = parse(key).getUTCDay() // 0 = Sun
  return shift(key, dow === 0 ? -6 : 1 - dow)
}

// The period a report covers, plus the one before it for comparison. Weekly:
// the Mon–Sun week ending on the latest Sunday — on a Sunday that is the
// current week, so a Sunday email still leaves the day to act on. Monthly:
// the last full calendar month.
export function periodFor(kind, today) {
  if (kind === "weekly") {
    const start = parse(today).getUTCDay() === 0 ? weekStart(today) : shift(weekStart(today), -7)
    return { start, end: shift(start, 6), prevStart: shift(start, -7), prevEnd: shift(start, -1) }
  }
  const firstOfThis = `${today.slice(0, 7)}-01`
  const end = shift(firstOfThis, -1)
  const start = `${end.slice(0, 7)}-01`
  const prevEnd = shift(start, -1)
  return { start, end, prevStart: `${prevEnd.slice(0, 7)}-01`, prevEnd }
}

const countIn = (entries, start, end) => entries.filter((d) => d >= start && d <= end).length

// Consecutive Mon–Sun weeks meeting the goal, counting back from the week that
// holds `end`. Weeks before the first entry are untracked and stop the count.
function weekStreak(entries, goal, end) {
  if (entries.length === 0) return 0
  let streak = 0
  for (let ws = weekStart(end); ws >= weekStart(entries[0]); ws = shift(ws, -7)) {
    if (countIn(entries, ws, shift(ws, 6)) < goal) break
    streak++
  }
  return streak
}

// entriesByKey: { gym: ["2026-10-27", ...], ... } (sorted ascending)
export function buildReport(kind, entriesByKey, dueDay, today = dueDay) {
  const p = periodFor(kind, dueDay)
  const scale = daysIn(p.start, p.end) / 7
  const habits = HABITS.map((h) => {
    const entries = entriesByKey[h.key] ?? []
    const count = countIn(entries, p.start, p.end)
    const prev = countIn(entries, p.prevStart, p.prevEnd)
    const target = Math.round(h.weekly * scale) // goal for good habits, limit for bad
    const onTrack = h.polarity === "good" ? count >= target : count <= target
    return {
      ...h, count, prev, target, onTrack,
      streak: h.polarity === "good" ? weekStreak(entries, h.weekly, p.end) : 0,
    }
  })
  return { kind, ...p, habits, onTrack: habits.filter((h) => h.onTrack).length, inProgress: p.end === today }
}

// --- rendering ---

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`

function trend(h, period) {
  if (h.count === h.prev) return `Same as last ${period}`
  const better = h.polarity === "good" ? h.count > h.prev : h.count < h.prev
  return `${better ? "Better" : "Worse"} than last ${period} (${h.prev})`
}

function habitLine(h, { kind, inProgress }) {
  const t = trend(h, kind === "weekly" ? "week" : "month")
  if (h.polarity === "good") {
    const head = `${plural(h.count, "session")} · goal ${h.target}`
    if (!h.onTrack) return `${head} — ${h.target - h.count} short${inProgress ? ", and today still counts" : ""}. ${t}.`
    const streak = h.streak > 1 ? ` · ${h.streak}-week streak` : ""
    return `${head}${streak}. ${t}.`
  }
  const head = `${plural(h.count, "lapse")} · limit ${h.target}`
  if (!h.onTrack) return `${head} — ${h.count - h.target} over. ${t}.`
  return `${head}${h.count === 0 ? " — none logged, nice" : ""}. ${t}.`
}

function headline(r) {
  const total = r.habits.length
  if (r.onTrack === total) return "Clean sweep — every habit on track. This is who you are now; keep it rolling."
  if (r.onTrack === 0) return "A rough stretch — nothing hit its mark. One good day breaks the slide; start with the easiest win today."
  if (r.onTrack >= total / 2) return `${r.onTrack} of ${total} habits on track. Solid — tighten up the rest and you'll sweep it next time.`
  return `Only ${r.onTrack} of ${total} habits on track. Not your best — pick one slip below and fix just that this ${r.kind === "weekly" ? "week" : "month"}.`
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export function renderEmail(report, { name, appUrl } = {}) {
  const period = `${label(report.start)} – ${label(report.end)}`
  const kindLabel = report.kind === "weekly" ? "Weekly" : "Monthly"
  const subject = `${kindLabel} habits: ${report.onTrack}/${report.habits.length} on track (${period})`
  const wins = report.habits.filter((h) => h.onTrack)
  const slips = report.habits.filter((h) => !h.onTrack)
  const greeting = `Hi ${name || "there"},`
  const intro = headline(report)

  const textSection = (title, list) =>
    list.length ? `${title}\n${list.map((h) => `- ${h.label}: ${habitLine(h, report)}`).join("\n")}\n\n` : ""
  const text =
    `${greeting}\n\n${intro}\n\n` +
    textSection("WINS", wins) +
    textSection("NEEDS WORK", slips) +
    (appUrl ? `Log or review your days: ${appUrl}/trackers\n` : "")

  const row = (h, color) =>
    `<tr><td style="padding:8px 0;border-top:1px solid #eee;vertical-align:top;width:120px;font-weight:600;color:${color}">${esc(h.label)}</td>` +
    `<td style="padding:8px 0;border-top:1px solid #eee;color:#333">${esc(habitLine(h, report))}</td></tr>`
  const htmlSection = (title, list, color) =>
    list.length
      ? `<h3 style="margin:24px 0 4px;font-size:14px;letter-spacing:.05em;text-transform:uppercase;color:${color}">${title}</h3>` +
        `<table style="width:100%;border-collapse:collapse;font-size:14px">${list.map((h) => row(h, color)).join("")}</table>`
      : ""
  const html =
    `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;padding:16px;color:#111">` +
    `<p style="font-size:12px;color:#888;margin:0">${kindLabel} habit report · ${esc(period)}</p>` +
    `<p>${esc(greeting)}</p><p style="font-size:16px;line-height:1.5">${esc(intro)}</p>` +
    htmlSection("Wins", wins, "#15803d") +
    htmlSection("Needs work", slips, "#c2410c") +
    (appUrl
      ? `<p style="margin-top:28px"><a href="${esc(appUrl)}/trackers" style="background:#111;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-size:14px">Open tracker</a></p>`
      : "") +
    `<p style="font-size:12px;color:#999;margin-top:28px">You're getting this because habit reports are on in Settings.</p></div>`

  return { subject, text, html }
}
