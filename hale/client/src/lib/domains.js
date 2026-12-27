import {
  Footprints, Bike, Waves, Dumbbell, Zap, Flower2, PersonStanding, Sailboat, Mountain, Music, Trophy, Activity,
  Droplet, Moon, Brain, Utensils, Scale, Timer, Flame, Route, Beef, Smile, Wind,
} from "lucide-react";

// Each area of the app keeps one colour everywhere (tokens defined in index.css).
export const DOMAIN = {
  fitness: { label: "Fitness", text: "text-beet-text", bg: "bg-beet", soft: "bg-beet-soft", cssVar: "--c-beet" },
  nutrition: { label: "Nutrition", text: "text-turmeric-text", bg: "bg-turmeric", soft: "bg-turmeric-soft", cssVar: "--c-turmeric" },
  mind: { label: "Mind", text: "text-pea-text", bg: "bg-pea", soft: "bg-pea-soft", cssVar: "--c-pea" },
  water: { label: "Water", text: "text-water-text", bg: "bg-water", soft: "bg-water-soft", cssVar: "--c-water" },
  body: { label: "Body", text: "text-pandan-text", bg: "bg-pandan", soft: "bg-pandan-soft", cssVar: "--c-pandan" },
};

export const ACTIVITY_ICONS = {
  running: Footprints,
  walking: PersonStanding,
  cycling: Bike,
  swimming: Waves,
  strength: Dumbbell,
  hiit: Zap,
  yoga: Flower2,
  pilates: Flower2,
  rowing: Sailboat,
  hiking: Mountain,
  dance: Music,
  sports: Trophy,
  other: Activity,
};

export const GOAL_DOMAIN = {
  steps: "fitness",
  workouts: "fitness",
  activeMinutes: "fitness",
  distance: "fitness",
  caloriesBurned: "fitness",
  caloriesIn: "nutrition",
  protein: "nutrition",
  water: "water",
  sleep: "mind",
  mindfulMinutes: "mind",
  checkIns: "mind",
  weight: "body",
};

export const GOAL_ICONS = {
  steps: Footprints,
  workouts: Dumbbell,
  activeMinutes: Timer,
  distance: Route,
  caloriesBurned: Flame,
  caloriesIn: Utensils,
  protein: Beef,
  water: Droplet,
  sleep: Moon,
  mindfulMinutes: Wind,
  checkIns: Smile,
  weight: Scale,
};

export const INSIGHT_DOMAIN = { fitness: "fitness", nutrition: "nutrition", mind: "mind", sleep: "mind", hydration: "water", general: "body" };
export { Brain };
