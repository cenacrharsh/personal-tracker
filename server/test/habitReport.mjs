import { buildReport, periodFor, renderEmail, reportDates, todayIn } from "../src/reports/habitReport.js"

function assert(cond, msg) {
  if (!cond) { console.error("FAIL:", msg); process.exit(1) }
  console.log("ok:", msg)
}

// periods: last completed Mon–Sun week / calendar month
let p = periodFor("weekly", "2026-11-02") // a Monday
assert(p.start === "2026-10-26" && p.end === "2026-11-01", "weekly report on a Monday covers the previous Mon–Sun")
assert(p.prevStart === "2026-10-19" && p.prevEnd === "2026-10-25", "weekly comparison is the week before")
p = periodFor("weekly", "2026-11-01") // a Sunday: covers the current week
assert(p.start === "2026-10-26" && p.end === "2026-11-01", "weekly report on a Sunday covers the current Mon–Sun week")
p = periodFor("weekly", "2026-11-05") // opened on a Thursday
assert(p.start === "2026-10-26" && p.end === "2026-11-01", "opening the app midweek reports the week that ended last Sunday")
p = periodFor("monthly", "2026-03-01")
assert(p.start === "2026-02-01" && p.end === "2026-02-28" && p.prevStart === "2026-01-01" && p.prevEnd === "2026-01-31", "monthly report covers the previous calendar month")
p = periodFor("monthly", "2026-01-01")
assert(p.start === "2025-12-01" && p.prevStart === "2025-11-01" && p.prevEnd === "2025-11-30", "monthly report crosses the year boundary")

// due at 09:00 IST: 03:30 UTC
let d = reportDates(new Date("2026-11-01T03:29:00Z")) // Sun 08:59 IST
assert(d.today === "2026-11-01" && periodFor("weekly", d.dueDay).start === "2026-10-19", "before 09:00 on Sunday the new weekly report isn't due yet")
d = reportDates(new Date("2026-11-01T03:30:00Z")) // Sun 09:00 IST
assert(periodFor("weekly", d.dueDay).start === "2026-10-26", "from 09:00 on Sunday this week's report is due")
d = reportDates(new Date("2026-12-01T03:29:00Z")) // 1 Dec 08:59 IST
assert(periodFor("monthly", d.dueDay).start === "2026-10-01", "before 09:00 on the 1st the new monthly report isn't due yet")
d = reportDates(new Date("2026-12-01T03:30:00Z")) // 1 Dec 09:00 IST
assert(periodFor("monthly", d.dueDay).start === "2026-11-01", "from 09:00 on the 1st last month's report is due")
d = reportDates(new Date("2026-11-02T00:00:00Z")) // Mon 05:30 IST: dueDay is still Sunday
const early = buildReport("weekly", {}, d.dueDay, d.today)
assert(early.start === "2026-10-26" && !early.inProgress, "a report sent early Monday covers the week just ended, without the 'today' nudge")

assert(todayIn("Asia/Kolkata", new Date("2026-11-01T20:00:00Z")) === "2026-11-02", "today is taken in IST, not UTC")

// weekly scoring
const entries = {
  gym: ["2026-10-13", "2026-10-14", "2026-10-15", "2026-10-20", "2026-10-21", "2026-10-22", "2026-10-27", "2026-10-28", "2026-10-30"],
  badminton: ["2026-10-18"],
  junk: ["2026-10-20", "2026-10-26", "2026-10-27", "2026-10-31"],
}
let r = buildReport("weekly", entries, "2026-11-02")
const by = Object.fromEntries(r.habits.map((h) => [h.key, h]))
assert(by.gym.count === 3 && by.gym.target === 3 && by.gym.onTrack, "gym 3/3 meets the goal")
assert(by.gym.streak === 3, "gym streak counts consecutive weeks back to the first entry")
assert(by.badminton.count === 0 && !by.badminton.onTrack && by.badminton.prev === 0, "badminton missed this week")
assert(by.junk.count === 3 && by.junk.target === 2 && !by.junk.onTrack && by.junk.prev === 1, "junk 3 lapses is over the limit of 2")
assert(by.social.count === 0 && by.social.onTrack, "untouched bad habit is within limit")
assert(r.onTrack === 2, "2 of 4 on track")

const email = renderEmail(r, { name: "<Harsh>", appUrl: "https://x.example" })
assert(email.subject === "Weekly habits: 2/4 on track (26 Oct – 1 Nov)", "subject summarises the week")
assert(email.text.includes("Gym: 3 sessions · goal 3 · 3-week streak. Same as last week."), "gym line shows streak and trend")
assert(email.text.includes("Junk food: 3 lapses · limit 2 — 1 over. Worse than last week (1)."), "junk line shows overage and trend")
assert(email.html.includes("&#60;Harsh&#62;") && !email.html.includes("<Harsh>"), "name is HTML-escaped")
assert(email.text.indexOf("WINS") < email.text.indexOf("NEEDS WORK"), "wins come before slips")

r = buildReport("weekly", { gym: ["2026-10-27"] }, "2026-11-01")
assert(r.inProgress && renderEmail(r).text.includes("2 short, and today still counts"), "Sunday report nudges that today still counts")

// monthly targets scale with the month's length
r = buildReport("monthly", entries, "2026-11-01")
const gymM = r.habits.find((h) => h.key === "gym")
const junkM = r.habits.find((h) => h.key === "junk")
assert(gymM.count === 9 && gymM.target === 13 && !gymM.onTrack, "October gym target is ~3×31/7 = 13")
assert(junkM.count === 4 && junkM.target === 9 && junkM.onTrack, "October junk limit is ~2×31/7 = 9")

console.log("\nALL HABIT REPORT TESTS PASSED")
