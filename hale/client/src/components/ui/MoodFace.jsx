// Simple drawn faces for the 1–5 mood scale (no emoji, so they look the same everywhere).
export const MOOD_LABELS = { 1: "Awful", 2: "Low", 3: "Okay", 4: "Good", 5: "Great" };

const MOUTHS = {
  1: "M8.5 16.5c1.8-2 5.2-2 7 0",
  2: "M9 16c1.6-1 4.4-1 6 0",
  3: "M9 15.5h6",
  4: "M9 14.8c1.6 1.3 4.4 1.3 6 0",
  5: "M8.3 14c1.9 2.6 5.5 2.6 7.4 0",
};

export function MoodFace({ mood, className = "size-8", title }) {
  const m = Math.min(5, Math.max(1, Math.round(mood || 3)));
  return (
    <svg viewBox="0 0 24 24" className={className} role="img" aria-label={title ?? `Mood: ${MOOD_LABELS[m]}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="9" cy="10" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="15" cy="10" r="0.9" fill="currentColor" stroke="none" />
      <path d={MOUTHS[m]} />
    </svg>
  );
}
