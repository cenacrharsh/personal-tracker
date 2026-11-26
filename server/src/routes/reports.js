import { Router } from "express"

import { User } from "../models/User.js"
import { sendPendingReports } from "../reports/send.js"

const router = Router()

// Called by the app whenever it opens: sends any report that fell due while
// the server was asleep. Returns { sent: ["weekly", ...] }.
router.post("/catch-up", async (req, res) => {
  const user = await User.findById(req.userId)
  res.json({ sent: await sendPendingReports(user) })
})

export default router
