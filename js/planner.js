// Meal Mentor: meal planning logic. Pure functions with no page access, so every rule can be tested.
import { INGREDIENTS, RECIPES, FOOD_GROUPS, ALLERGY_WORDS, SECTIONS } from './foods.js';
import { addDays } from './calc.js';

export const SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'];
export const SLOT_LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };
export const SLOT_SHARE = { breakfast: 0.25, lunch: 0.3, dinner: 0.35, snack: 0.1 };
export const MIN_SCALE = 0.5;
export const MAX_SCALE = 2.5;
export const SCALE_STEP = 0.25;
export const DAYS = 7;

const SCALES = [];
for (let s = MIN_SCALE; s <= MAX_SCALE; s += SCALE_STEP) SCALES.push(s);

// Meals saved from the AI chat live beside the built-in recipes, so the week, portions and
// grocery list treat them the same way. Only meals that passed checkReply() get here.
// The user's own recipes also join the meal ideas and "Plan my week".
let savedMeals = [];
export function setSavedMeals(list) {
  savedMeals = (list ?? []).filter((r) => r?.items && Object.keys(r.items).every((id) => Object.hasOwn(INGREDIENTS, id)));
}

export const recipeById = (id) => RECIPES.find((r) => r.id === id) ?? savedMeals.find((r) => r.id === id) ?? null;

// ---------- Nutrition (always worked out from the ingredients) ----------

export function recipeNutrition(recipe, scale = 1) {
  const sum = [0, 0, 0, 0, 0];
  for (const [id, grams] of Object.entries(recipe.items)) {
    INGREDIENTS[id].per100.forEach((v, i) => { sum[i] += (v * grams * scale) / 100; });
  }
  const [kcal, protein, carbs, fat, fiber] = sum;
  return { kcal, protein, carbs, fat, fiber };
}

export function recipeAllergens(recipe) {
  return [...new Set(Object.keys(recipe.items).flatMap((id) => INGREDIENTS[id].allergens ?? []))];
}

// ---------- Understanding typed food words ----------

function singular(w) {
  if (w.length <= 3 || w.endsWith('ss') || w.endsWith('us')) return w;
  if (w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.endsWith('oes')) return w.slice(0, -2);
  return w.endsWith('s') ? w.slice(0, -1) : w;
}

export const tokens = (text) => text.toLowerCase().replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).filter(Boolean).map(singular);
export const within = (a, b) => a.length > 0 && a.every((t) => b.includes(t));
const same = (a, b) => within(a, b) && within(b, a);

const listNames = () => Object.entries(INGREDIENTS).map(([id, ing]) => ({
  id,
  pantry: ing.section === 'pantry',
  names: [ing.name, ...(ing.words ?? [])].map(tokens),
  hidden: (ing.mayContain ?? []).map(tokens),
}));
let NAMES = listNames();

// Ingredients the user added themselves join the same table, so every allergy, diet and
// nutrition rule covers them without any special cases.
export function setOwnIngredients(list) {
  for (const id of Object.keys(INGREDIENTS)) if (INGREDIENTS[id].own) delete INGREDIENTS[id];
  for (const { id, ...ing } of list ?? []) if (/^my-[a-z0-9]+$/.test(id)) INGREDIENTS[id] = { ...ing, own: true };
  NAMES = listNames();
}

export function splitTerms(text) {
  return (text ?? '').split(/[,;\n/&]+|\band\b/i).map((t) => t.trim())
    .filter((t) => t && !/^(none|no|nothing|n\.?a\.?|nil|-+)$/i.test(t));
}

const idsWithAllergens = (allergens) => Object.keys(INGREDIENTS)
  .filter((id) => INGREDIENTS[id].allergens?.some((a) => allergens.includes(a)));

// Which ingredients does a typed allergy cover? Deliberately cautious: it is better to hide a
// safe recipe than to show an unsafe one.
export function matchAllergy(term) {
  const t = tokens(term);
  const ids = new Set();
  for (const n of NAMES) {
    if ([...n.names, ...n.hidden].some((name) => within(t, name) || within(name, t))) ids.add(n.id);
  }
  for (const [word, group] of Object.entries(FOOD_GROUPS)) {
    if (within(tokens(word), t)) [...(group.ids ?? []), ...idsWithAllergens(group.allergens ?? [])].forEach((id) => ids.add(id));
  }
  for (const [word, allergens] of Object.entries(ALLERGY_WORDS)) {
    if (t.includes(word)) idsWithAllergens(allergens).forEach((id) => ids.add(id));
  }
  return [...ids];
}

// Dislikes are matched more narrowly: disliking olives shouldn't remove everything cooked in olive oil.
export function matchDislike(term) {
  const t = tokens(term);
  const ids = new Set();
  for (const n of NAMES) {
    if (n.names.some((name) => (n.pantry ? same(t, name) : within(t, name) || within(name, t)))) ids.add(n.id);
  }
  for (const [word, group] of Object.entries(FOOD_GROUPS)) {
    if (same(tokens(word), t)) [...(group.ids ?? []), ...idsWithAllergens(group.allergens ?? [])].forEach((id) => ids.add(id));
  }
  return [...ids];
}

// Fridge items: pick the closest ingredient(s), preferring an exact name.
export function matchFridge(term) {
  const t = tokens(term);
  const exact = NAMES.filter((n) => n.names.some((name) => same(t, name)));
  if (exact.length) return exact.map((n) => n.id);
  let best = 0;
  let ids = [];
  for (const n of NAMES) {
    for (const name of n.names) {
      const score = within(name, t) ? name.length : 0;
      if (score > best) { best = score; ids = [n.id]; } else if (score && score === best && !ids.includes(n.id)) ids.push(n.id);
    }
  }
  return ids;
}

export function parseFridge(text) {
  const ids = [];
  const unknown = [];
  for (const term of splitTerms(text)) {
    const found = matchFridge(term);
    if (found.length) ids.push(...found);
    else unknown.push(term);
  }
  return { ids: [...new Set(ids)], unknown };
}

// ---------- Safety filter (S-6) ----------

const DIET_KINDS = {
  vegan: ['plant'],
  vegetarian: ['plant', 'dairy', 'honey'],
  eggetarian: ['plant', 'dairy', 'honey', 'egg'],
  halal: ['plant', 'dairy', 'honey', 'egg', 'meat', 'fish', 'shellfish'], // everything except pork and alcohol
};

// Everything the user's preferences rule out, plus words we could not recognise.
export function buildRules(prefs) {
  const allergyIds = new Set(idsWithAllergens(prefs.allergens ?? []));
  const dislikeIds = new Set();
  const unknownAllergies = [];
  const unknownDislikes = [];
  for (const term of splitTerms(prefs.otherAllergens)) {
    const ids = matchAllergy(term);
    if (ids.length) ids.forEach((id) => allergyIds.add(id));
    else unknownAllergies.push(term);
  }
  for (const term of splitTerms(prefs.dislikes)) {
    const ids = matchDislike(term);
    if (ids.length) ids.forEach((id) => dislikeIds.add(id));
    else unknownDislikes.push(term);
  }
  return { allergyIds, dislikeIds, kinds: DIET_KINDS[prefs.diet] ?? null, unknownAllergies, unknownDislikes };
}

export function isAllowed(recipe, rules) {
  return Object.keys(recipe.items).every((id) => !rules.allergyIds.has(id)
    && !rules.dislikeIds.has(id)
    && (!rules.kinds || rules.kinds.includes(INGREDIENTS[id].kind ?? 'plant')));
}

export const allRecipes = () => [...RECIPES, ...savedMeals.filter((r) => r.source === 'own')];

export const allowedRecipes = (rules, slot = null) => allRecipes()
  .filter((r) => (!slot || r.slots.includes(slot)) && isAllowed(r, rules));

// The most protein for the calories, from lunches and dinners this person can eat.
export function highProteinMeals(rules, count = 3) {
  const density = (r) => { const n = recipeNutrition(r); return n.protein / n.kcal; };
  return allowedRecipes(rules, 'dinner').sort((a, b) => density(b) - density(a)).slice(0, count);
}

// Kidney diets need individual limits on protein, potassium and salt that this app can't judge.
export const mealIdeasBlocked = (conditions = []) => conditions.includes('kidney');

// ---------- Fridge matching ----------

export function fridgeMatch(recipe, fridge) {
  const main = Object.keys(recipe.items).filter((id) => INGREDIENTS[id].section !== 'pantry');
  const have = main.filter((id) => fridge.includes(id));
  return { have, missing: main.filter((id) => !fridge.includes(id)), total: main.length, score: have.length / main.length };
}

export function rankByFridge(recipes, fridge) {
  return recipes
    .map((recipe) => ({ recipe, match: fridgeMatch(recipe, fridge) }))
    .sort((a, b) => b.match.score - a.match.score || b.match.have.length - a.match.have.length);
}

// ---------- The week ----------

const emptyDay = () => ({ breakfast: null, lunch: null, dinner: null, snack: null });

export const createWeek = (start) => ({ start, days: Array.from({ length: DAYS }, emptyDay) });

export function dayTotals(day) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, filled: 0 };
  for (const slot of SLOTS) {
    const recipe = day[slot] && recipeById(day[slot].id);
    if (!recipe) continue;
    const n = recipeNutrition(recipe, day[slot].scale);
    for (const k of Object.keys(n)) t[k] += n[k];
    t.filled += 1;
  }
  return t;
}

// S-1 for food, not just targets: a fully planned day must not fall under the safe minimum.
export const minDayKcal = (plan) => Math.min(plan.floor, plan.targetKcal);

export function dayStatus(day, plan) {
  const t = dayTotals(day);
  if (t.filled === 0) return 'empty';
  if (!(day.breakfast && day.lunch && day.dinner)) return 'partial';
  if (t.kcal < minDayKcal(plan)) return 'tooLow';
  if (t.kcal > plan.targetKcal * 1.1) return 'over';
  if (t.kcal < plan.targetKcal * 0.9) return 'under';
  return 'onTrack';
}

// "On target" must mean protein too, not only calories: a day under 90% of the protein target says so.
export const PROTEIN_OK = 0.9;
export const proteinShort = (day, plan) => dayTotals(day).protein < plan.proteinG * PROTEIN_OK;

export function bestScale(recipe, slot, targetKcal) {
  const want = targetKcal * SLOT_SHARE[slot];
  const base = recipeNutrition(recipe).kcal;
  return SCALES.reduce((best, s) => (Math.abs(base * s - want) < Math.abs(base * best - want) ? s : best), 1);
}

// Try portion sizes until the day lands on target, never settling below the safe minimum if it
// can be reached. Only the slots listed in `adjustable` change.
export function tunePortions(day, plan, adjustable = SLOTS) {
  const slots = SLOTS.filter((s) => day[s] && recipeById(day[s].id));
  const base = slots.map((s) => recipeNutrition(recipeById(day[s].id)));
  const options = slots.map((s) => (adjustable.includes(s) ? SCALES : [day[s].scale]));
  const share = slots.reduce((sum, s) => sum + SLOT_SHARE[s], 0);
  const target = plan.targetKcal * share;
  const min = minDayKcal(plan) * share;
  let best = null;

  const walk = (i, scales, kcal, protein, balance) => {
    if (i === slots.length) {
      const off = Math.abs(kcal - target) / target;
      const cost = off * 2 + (off > 0.07 ? 10 * off : 0)
        + Math.max(0, plan.proteinG * share - protein) / plan.proteinG
        + balance * 0.15
        + (kcal < min ? 100 + (min - kcal) : 0);
      if (!best || cost < best.cost) best = { cost, scales: [...scales] };
      return;
    }
    for (const s of options[i]) {
      const k = base[i].kcal * s;
      const want = plan.targetKcal * SLOT_SHARE[slots[i]];
      scales.push(s);
      walk(i + 1, scales, kcal + k, protein + base[i].protein * s, balance + Math.abs(k - want) / want);
      scales.pop();
    }
  };
  if (slots.length) walk(0, [], 0, 0, 0);

  const out = { ...day };
  slots.forEach((s, i) => { out[s] = { ...day[s], scale: best.scales[i] }; });
  return out;
}

// Small repeatable "shuffle", so "Try other meals" gives variety and tests stay predictable.
function noise(seed, text) {
  let h = 2166136261 ^ seed;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

// Fill the empty slots of a week. Meals the user picked are kept exactly as they are.
export function fillWeek(week, { plan, rules, fridge = [], seed = 1 }) {
  const uses = {};
  week.days.forEach((d) => SLOTS.forEach((s) => { if (d[s]) uses[d[s].id] = (uses[d[s].id] || 0) + 1; }));
  // Ingredients already at home or on the list. Reusing them keeps the shopping short.
  const basket = new Set(fridge);
  const addToBasket = (id) => Object.keys(recipeById(id)?.items ?? {}).forEach((x) => basket.add(x));
  week.days.forEach((d) => SLOTS.forEach((s) => { if (d[s]) addToBasket(d[s].id); }));
  const days = [];

  week.days.forEach((original, i) => {
    let day = { ...original };
    const added = [];
    for (const slot of SLOTS) {
      if (day[slot]) continue;
      const nearby = [day, days[i - 1], week.days[i + 1]].filter(Boolean).flatMap((d) => SLOTS.map((s) => d[s]?.id));
      let pick = null;
      for (const recipe of allowedRecipes(rules, slot)) {
        const n = recipeNutrition(recipe);
        const proteinGap = Math.max(0, plan.proteinG / plan.targetKcal - n.protein / n.kcal) * 10;
        const toBuy = Object.keys(recipe.items).filter((id) => !basket.has(id) && INGREDIENTS[id].section !== 'pantry').length;
        const cost = proteinGap
          + toBuy * 0.45
          + (uses[recipe.id] || 0) ** 2 * 0.2 // cooking once for two days is handy, four times is dull
          + (nearby.includes(recipe.id) ? 1.5 : 0)
          - (i < 3 ? fridgeMatch(recipe, fridge).score * 0.8 : 0) // use up fresh food first
          + noise(seed, `${i}${slot}${recipe.id}`) * 0.5;
        if (!pick || cost < pick.cost) pick = { cost, recipe };
      }
      if (!pick) continue;
      day[slot] = { id: pick.recipe.id, scale: bestScale(pick.recipe, slot, plan.targetKcal) };
      uses[pick.recipe.id] = (uses[pick.recipe.id] || 0) + 1;
      addToBasket(pick.recipe.id);
      added.push(slot);
    }
    if (added.length) day = tunePortions(day, plan, added);
    days.push(day);
  });
  return { ...week, days };
}

// Run whenever preferences change and at start-up: a meal planned last week may now be unsafe.
export function removeDisallowed(week, rules) {
  const removed = new Set();
  const days = week.days.map((day) => {
    const out = { ...day };
    for (const slot of SLOTS) {
      if (!out[slot]) continue;
      const recipe = recipeById(out[slot].id);
      if (!recipe || !isAllowed(recipe, rules)) {
        if (recipe) removed.add(recipe.name);
        out[slot] = null;
      }
    }
    return out;
  });
  return { week: { ...week, days }, removed: [...removed] };
}

// ---------- Grocery list ----------

export function formatAmount(id, grams) {
  const ing = INGREDIENTS[id];
  if (ing.each) {
    const n = Math.max(1, Math.ceil(grams / ing.each - 0.1));
    return ing.eachName ? `${n} ${ing.eachName}${n > 1 ? 's' : ''}` : `${n}`;
  }
  const g = Math.ceil(grams / 10 - 1e-9) * 10;
  return g >= 1000 ? `${Math.ceil(g / 100) / 10} kg` : `${g} g`;
}

// `from` skips days that have already passed.
// The fridge list has no amounts, so food you have is counted for meals up to the end of tomorrow.
// Anything needed later goes on the list too, in case you run out. Pantry basics count as covered.
export const FRIDGE_DAYS = 2;

export function groceryList(week, { fridge = [], from = week.start } = {}) {
  const items = {};
  const coverUntil = addDays(from, FRIDGE_DAYS - 1);
  week.days.forEach((day, i) => {
    const date = addDays(week.start, i);
    if (date < from) return;
    for (const slot of SLOTS) {
      const recipe = day[slot] && recipeById(day[slot].id);
      if (!recipe) continue;
      for (const [id, grams] of Object.entries(recipe.items)) {
        const ing = INGREDIENTS[id];
        const inFridge = fridge.includes(id);
        const it = items[id] ??= { id, name: ing.name, section: ing.section, grams: 0, haveGrams: 0, firstDate: null, lastDate: null, perishable: !!ing.perishable, inFridge };
        const g = grams * day[slot].scale;
        if (inFridge && (date <= coverUntil || ing.section === 'pantry')) it.haveGrams += g;
        else {
          it.grams += g;
          it.firstDate ??= date;
          it.lastDate = date;
        }
      }
    }
  });
  return Object.values(items)
    .map((it) => ({
      ...it,
      have: it.grams < 0.5,
      amount: it.section === 'pantry' ? 'a little' : formatAmount(it.id, it.grams),
      haveAmount: it.section === 'pantry' ? 'a little' : formatAmount(it.id, it.haveGrams),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function groupBySection(list) {
  return Object.entries(SECTIONS)
    .map(([key, label]) => ({ key, label, items: list.filter((it) => it.section === key) }))
    .filter((g) => g.items.length);
}

// A tick only counts while it covers the amount needed, so adding meals un-ticks an item.
export const isTicked = (item, ticks) => (ticks[item.id] ?? 0) >= item.grams - 0.5;

export const stillNeeded = (list, ticks) => list.filter((it) => !it.have && !isTicked(it, ticks));

export function groceryText(list, ticks) {
  const need = stillNeeded(list, ticks);
  return ['Meal Mentor grocery list', ...groupBySection(need)
    .map((g) => `\n${g.label}\n${g.items.map((it) => `- ${it.name}: ${it.amount}`).join('\n')}`)].join('\n');
}
