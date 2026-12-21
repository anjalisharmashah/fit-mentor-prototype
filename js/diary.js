// Meal Mentor: food log and milestones. Pure functions.
//
// SAFETY (S-8): the log never scolds, never praises eating less, and never suggests making up for a
// bigger day. Milestones reward healthy habits only. None of them depends on weight or calories.
import { addDays, daysBetween } from './calc.js';
import { recipeById, recipeNutrition } from './planner.js';
import { clean } from './text.js';

export const KEEP_DAYS = 60;

export function logMeal(log, date, entry) {
  const cutoff = addDays(date, -KEEP_DAYS);
  const kept = Object.fromEntries(Object.entries(log).filter(([d]) => d >= cutoff));
  return { ...kept, [date]: [...(kept[date] ?? []), entry] };
}

export function removeEntry(log, date, id) {
  const list = (log[date] ?? []).filter((e) => e.id !== id);
  const out = { ...log, [date]: list };
  if (!list.length) delete out[date];
  return out;
}

export function entryFromMeal(meal, slot, id) {
  const recipe = recipeById(meal.id);
  if (!recipe) return null;
  const n = recipeNutrition(recipe, meal.scale);
  return { id, name: recipe.name, slot, recipeId: recipe.id, kcal: Math.round(n.kcal), protein: Math.round(n.protein), carbs: Math.round(n.carbs), fat: Math.round(n.fat), fiber: Math.round(n.fiber) };
}

export function entryFromText({ name, kcal, protein }, id) {
  const text = clean(name, 60);
  const k = kcal === '' ? NaN : Number(kcal);
  const p = protein === '' || protein === undefined ? 0 : Number(protein);
  if (!text) return { error: 'Please say what you ate.' };
  if (!(k >= 0 && k <= 5000)) return { error: 'Please enter the calories. A rough guess is fine.' };
  if (!(p >= 0 && p <= 500)) return { error: 'Please check the protein amount.' };
  return { entry: { id, name: text, slot: null, kcal: Math.round(k), protein: Math.round(p), carbs: null, fat: null, fiber: null } };
}

export function dayEaten(log, date) {
  const list = log[date] ?? [];
  return { count: list.length, kcal: list.reduce((n, e) => n + e.kcal, 0), protein: list.reduce((n, e) => n + e.protein, 0) };
}

export function daySummary(log, date, plan) {
  const eaten = dayEaten(log, date);
  const left = plan.targetKcal - eaten.kcal;
  let text;
  if (!eaten.count) text = 'Nothing logged yet today. Logging is optional, and rough guesses are fine.';
  else if (left > 50) text = `You have about ${left.toLocaleString('en')} calories left for today.`;
  else if (left >= -100) text = "You're right around your target for today.";
  else text = "You're past today's target, and that's okay. One day doesn't undo your progress, so there's no need to skip meals tomorrow. If you're still hungry, eat.";
  return { ...eaten, left, text, share: Math.min(1, eaten.kcal / plan.targetKcal) };
}

// A gentle check-in when two of the last three days look very low. A day only counts when at
// least three things were logged, because a half-filled log says nothing about eating.
export function lowIntake(log, today, plan) {
  const min = Math.min(plan.floor, plan.targetKcal);
  let low = 0;
  for (let i = 1; i <= 3; i += 1) {
    const d = dayEaten(log, addDays(today, -i));
    if (d.count >= 3 && d.kcal < min * 0.85) low += 1;
  }
  return low >= 2;
}

// ---------- Milestones ----------

export const MILESTONES = [
  { id: 'firstWeek', emoji: '📅', name: 'First week planned', test: (s) => fullDays(s) >= 7 },
  { id: 'shopped', emoji: '🛒', name: 'Grocery list finished', test: (s) => s.counts.listsDone >= 1 },
  { id: 'ownRecipe', emoji: '👩‍🍳', name: 'First recipe of your own', test: (s) => s.ownRecipes.length >= 1 },
  { id: 'cooked5', emoji: '🍳', name: '5 planned meals eaten', test: (s) => s.counts.plannedEaten >= 5 },
  { id: 'cooked25', emoji: '🌟', name: '25 planned meals eaten', test: (s) => s.counts.plannedEaten >= 25 },
  { id: 'checkins4', emoji: '🌱', name: '4 weekly check-ins', test: (s) => checkInWeeks(s.log).length >= 4 },
  { id: 'checkins12', emoji: '🌳', name: '12 weekly check-ins', test: (s) => checkInWeeks(s.log).length >= 12 },
];

const fullDays = (s) => (s.mealPlan?.days ?? []).filter((d) => d.breakfast && d.lunch && d.dinner).length;

// Weeks are counted from the first weigh-in, so they work the same in every country.
export function checkInWeeks(log) {
  if (!log.length) return [];
  return [...new Set(log.map((e) => Math.floor(daysBetween(log[0].date, e.date) / 7)))].sort((a, b) => a - b);
}

// Weeks in a row. This week isn't "missed" until it is over, and one missed week is forgiven,
// so a holiday or illness doesn't wipe out months of effort.
export function weekStreak(log, today) {
  const weeks = new Set(checkInWeeks(log));
  if (!weeks.size) return 0;
  let w = Math.floor(daysBetween(log[0].date, today) / 7);
  if (!weeks.has(w)) w -= 1;
  let streak = 0;
  let forgiven = false;
  for (; w >= 0; w -= 1) {
    if (weeks.has(w)) streak += 1;
    else if (!forgiven && streak > 0) forgiven = true;
    else if (!forgiven && weeks.has(w - 1)) forgiven = true;
    else break;
  }
  return streak;
}

// Once earned, a milestone is never taken away.
export function newMilestones(state, today) {
  const earned = {};
  for (const m of MILESTONES) if (!state.milestones[m.id] && m.test(state)) earned[m.id] = today;
  return earned;
}
