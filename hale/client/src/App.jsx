import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "./context/AuthContext.jsx";
import AppShell from "./components/layout/AppShell.jsx";
import Landing from "./pages/Landing.jsx";
import { Login, Register, VerifyEmail } from "./pages/Auth.jsx";
import NotFound from "./pages/NotFound.jsx";

// App pages load on demand, so the landing page stays small and fast.
const Onboarding = lazy(() => import("./pages/Onboarding.jsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const Fitness = lazy(() => import("./pages/Fitness.jsx"));
const Nutrition = lazy(() => import("./pages/Nutrition.jsx"));
const Mind = lazy(() => import("./pages/Mind.jsx"));
const Goals = lazy(() => import("./pages/Goals.jsx"));
const Progress = lazy(() => import("./pages/Progress.jsx"));
const Coach = lazy(() => import("./pages/Coach.jsx"));
const Settings = lazy(() => import("./pages/Settings.jsx"));
const Notifications = lazy(() => import("./pages/Notifications.jsx"));

function FullPageLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center gap-2 text-muted" role="status">
      <LoaderCircle className="size-5 animate-spin" /> Loading…
    </div>
  );
}

/** Logged-in users only. New users finish onboarding first. */
function RequireAuth({ children, onboarding = false }) {
  const { user, ready, exitTo } = useAuth();
  const location = useLocation();
  if (!ready) return <FullPageLoader />;
  if (!user) {
    // After "Log out" go to the landing page; otherwise ask to log in and come back here.
    if (exitTo) return <Navigate to={exitTo} replace />;
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (user.emailVerified === false) return <Navigate to="/verify-email" replace />;
  if (!onboarding && !user.onboarded) return <Navigate to="/welcome" replace />;
  return children;
}

/** The "enter your code" page: only for a logged-in account that isn't verified yet. */
function RequireUnverified({ children }) {
  const { user, ready, exitTo } = useAuth();
  if (!ready) return <FullPageLoader />;
  if (!user) return <Navigate to={exitTo || "/login"} replace />;
  if (user.emailVerified !== false) return <Navigate to={user.onboarded ? "/dashboard" : "/welcome"} replace />;
  return children;
}

/**
 * Login, register and landing pages send logged-in users on: back to the page
 * they originally asked for (saved by RequireAuth), or to their dashboard.
 */
function PublicOnly({ children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <FullPageLoader />;
  if (user) {
    const next = user.emailVerified === false ? "/verify-email" : user.onboarded ? location.state?.from || "/dashboard" : "/welcome";
    return <Navigate to={next} replace />;
  }
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PublicOnly><Landing /></PublicOnly>} />
      <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
      <Route path="/verify-email" element={<RequireUnverified><VerifyEmail /></RequireUnverified>} />
      <Route
        path="/welcome"
        element={
          <RequireAuth onboarding>
            <Suspense fallback={<FullPageLoader />}>
              <Onboarding />
            </Suspense>
          </RequireAuth>
        }
      />
      <Route element={<RequireAuth><AppShell /></RequireAuth>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/fitness" element={<Fitness />} />
        <Route path="/nutrition" element={<Nutrition />} />
        <Route path="/mind" element={<Mind />} />
        <Route path="/goals" element={<Goals />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/coach" element={<Coach />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
