import mongoose from "mongoose"

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    habitReports: { type: Boolean, default: false }, // opt-in weekly/monthly habit emails
    // Period start ("YYYY-MM-DD") of the last report sent, so each goes out once.
    reportsSent: { weekly: String, monthly: String },
    readingGoal: { type: Number, default: 12 }, // books per year, every year
  },
  { timestamps: true },
)

export const User = mongoose.model("User", userSchema)
