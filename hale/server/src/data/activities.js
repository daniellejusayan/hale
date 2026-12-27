// Activity types and their MET values (metabolic equivalents) by intensity.
// Calories burned ≈ MET × body weight (kg) × hours.
// Values are rounded from the Compendium of Physical Activities; they are
// estimates, so the app always lets the user overwrite the result.
export const ACTIVITIES = [
  { key: "running", label: "Running", met: { light: 8.3, moderate: 9.8, vigorous: 11.8 }, distance: true, kind: "cardio" },
  { key: "walking", label: "Walking", met: { light: 3.5, moderate: 4.3, vigorous: 5.0 }, distance: true, kind: "cardio" },
  { key: "cycling", label: "Cycling", met: { light: 6.8, moderate: 8.0, vigorous: 10.0 }, distance: true, kind: "cardio" },
  { key: "swimming", label: "Swimming", met: { light: 6.0, moderate: 8.3, vigorous: 9.8 }, distance: true, kind: "cardio" },
  { key: "strength", label: "Strength training", met: { light: 3.5, moderate: 5.0, vigorous: 6.0 }, distance: false, kind: "strength" },
  { key: "hiit", label: "HIIT / circuit", met: { light: 5.0, moderate: 7.0, vigorous: 8.0 }, distance: false, kind: "cardio" },
  { key: "yoga", label: "Yoga", met: { light: 2.5, moderate: 3.0, vigorous: 4.0 }, distance: false, kind: "flexibility" },
  { key: "pilates", label: "Pilates", met: { light: 2.8, moderate: 3.0, vigorous: 3.8 }, distance: false, kind: "flexibility" },
  { key: "rowing", label: "Rowing", met: { light: 4.8, moderate: 7.0, vigorous: 8.5 }, distance: true, kind: "cardio" },
  { key: "hiking", label: "Hiking", met: { light: 5.3, moderate: 6.0, vigorous: 7.8 }, distance: true, kind: "cardio" },
  { key: "dance", label: "Dance", met: { light: 4.5, moderate: 5.5, vigorous: 7.3 }, distance: false, kind: "cardio" },
  { key: "sports", label: "Sports", met: { light: 4.5, moderate: 6.5, vigorous: 8.0 }, distance: false, kind: "cardio" },
  { key: "other", label: "Other", met: { light: 3.0, moderate: 4.5, vigorous: 6.0 }, distance: false, kind: "other" },
];

export const ACTIVITY_TYPES = ACTIVITIES.map((a) => a.key);
export const INTENSITIES = ["light", "moderate", "vigorous"];
export const activityByKey = Object.fromEntries(ACTIVITIES.map((a) => [a.key, a]));
