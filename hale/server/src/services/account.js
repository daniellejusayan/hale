import { User, Workout, Food, MealEntry, DailyLog, MoodEntry, MindfulSession, Goal, Reminder, Notification } from "../models/index.js";

const OWNED = [Workout, Food, MealEntry, DailyLog, MoodEntry, MindfulSession, Goal, Reminder, Notification];

/** Permanently deletes a user and everything they own. */
export async function deleteUserData(userId) {
  await Promise.all(OWNED.map((Model) => Model.deleteMany({ user: userId })));
  await User.deleteOne({ _id: userId });
}

/** Everything a user owns, for the "Export my data" button. */
export async function exportUserData(userId) {
  const [user, ...lists] = await Promise.all([User.findById(userId), ...OWNED.map((M) => M.find({ user: userId }).sort({ createdAt: 1 }))]);
  const names = ["workouts", "customFoods", "meals", "dailyLogs", "moodEntries", "mindfulSessions", "goals", "reminders", "notifications"];
  return {
    exportedAt: new Date().toISOString(),
    account: user?.toJSON(),
    ...Object.fromEntries(names.map((n, i) => [n, lists[i].map((d) => d.toJSON())])),
  };
}

/** Removes demo accounts older than `hours` (they are created by "Try the demo"). */
export async function purgeOldDemoUsers(hours = 24) {
  const cutoff = new Date(Date.now() - hours * 3600 * 1000);
  const old = await User.find({ isDemo: true, createdAt: { $lt: cutoff } }).select("_id").limit(50);
  for (const u of old) await deleteUserData(u._id);
  return old.length;
}
