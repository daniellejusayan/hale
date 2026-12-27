// Creates (or resets) a demo account with 30 days of sample data.
// Usage: npm run seed:demo  →  log in with demo@example.com / demo1234
import "../src/config/load-env.js";
import bcrypt from "bcryptjs";
import { env } from "../src/config/env.js";
import { connectDB, disconnectDB } from "../src/config/db.js";
import { User } from "../src/models/index.js";
import { deleteUserData } from "../src/services/account.js";
import { seedDemoData, DEMO_PROFILE } from "../src/services/demo.js";
import { applyAutoTargets } from "../src/services/nutrition.js";

const EMAIL = "demo@example.com";
const PASSWORD = "demo1234";

await connectDB(env.MONGODB_URI);
const existing = await User.findOne({ email: EMAIL });
if (existing) await deleteUserData(existing._id);

const user = new User({
  name: "Alex",
  email: EMAIL,
  passwordHash: await bcrypt.hash(PASSWORD, 10),
  emailVerified: true,
  onboarded: true,
  profile: DEMO_PROFILE,
});
applyAutoTargets(user);
await user.save();

const today = new Date().toLocaleDateString("en-CA"); // local YYYY-MM-DD
const counts = await seedDemoData(user._id, { today });
console.log(`Demo account ready: ${EMAIL} / ${PASSWORD}`, counts);
await disconnectDB();
