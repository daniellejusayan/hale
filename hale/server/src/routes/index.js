import { Router } from "express";
import { requireAuth, requireVerified } from "../middleware/auth.js";
import metaRoutes from "./meta.routes.js";
import authRoutes from "./auth.routes.js";
import userRoutes from "./users.routes.js";
import workoutRoutes from "./workouts.routes.js";
import foodRoutes from "./foods.routes.js";
import mealRoutes from "./meals.routes.js";
import dailyRoutes from "./daily.routes.js";
import mindRoutes from "./mind.routes.js";
import goalRoutes from "./goals.routes.js";
import reminderRoutes from "./reminders.routes.js";
import notificationRoutes from "./notifications.routes.js";
import statsRoutes from "./stats.routes.js";
import insightRoutes from "./insights.routes.js";

export const apiRouter = Router();

// Public
apiRouter.use("/", metaRoutes); // /health, /meta
apiRouter.use("/auth", authRoutes);

// Everything below needs a logged-in user with a verified email
apiRouter.use("/users", requireAuth, requireVerified, userRoutes);
apiRouter.use("/workouts", requireAuth, requireVerified, workoutRoutes);
apiRouter.use("/foods", requireAuth, requireVerified, foodRoutes);
apiRouter.use("/meals", requireAuth, requireVerified, mealRoutes);
apiRouter.use("/daily", requireAuth, requireVerified, dailyRoutes);
apiRouter.use("/mind", requireAuth, requireVerified, mindRoutes);
apiRouter.use("/goals", requireAuth, requireVerified, goalRoutes);
apiRouter.use("/reminders", requireAuth, requireVerified, reminderRoutes);
apiRouter.use("/notifications", requireAuth, requireVerified, notificationRoutes);
apiRouter.use("/stats", requireAuth, requireVerified, statsRoutes);
apiRouter.use("/insights", requireAuth, requireVerified, insightRoutes);
