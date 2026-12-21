// Meal Mentor: checks for recipes and ingredients the user adds. Pure functions.
import { INGREDIENTS, SECTIONS } from './foods.js';
import { SLOTS, recipeNutrition, isAllowed } from './planner.js';
import { clean } from './text.js';

export const KINDS = {
  plant: 'Plant-based', dairy: 'Dairy', egg: 'Contains egg', honey: 'Contains honey', meat: 'Meat or poultry', pork: 'Pork', fish: 'Fish', shellfish: 'Shellfish',
};
export const ALLERGEN_LABELS = {
  milk: 'Milk', eggs: 'Eggs', peanuts: 'Peanuts', treeNuts: 'Tree nuts', soy: 'Soy', gluten: 'Wheat / gluten', fish: 'Fish', shellfish: 'Shellfish', sesame: 'Sesame',
};
const KIND_ALLERGEN = { dairy: 'milk', egg: 'eggs', fish: 'fish', shellfish: 'shellfish' };

const number = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));

// Returns { ingredient } or { error }. The label check is required: a food nobody has checked
// must never slip past the allergy filter (S-6).
export function checkOwnIngredient(input, newId) {
  const name = clean(input.name, 40);
  if (name.length < 2) return { error: 'Please enter the name of the ingredient.' };
  if (Object.values(INGREDIENTS).some((i) => i.name.toLowerCase() === name.toLowerCase())) return { error: `"${name}" is already in the list.` };
  const kcal = number(input.kcal);
  const macros = ['protein', 'carbs', 'fat', 'fiber'].map((k) => (input[k] === '' || input[k] === undefined ? 0 : number(input[k])));
  if (!(kcal >= 0 && kcal <= 900)) return { error: 'Calories per 100 g must be between 0 and 900.' };
  if (macros.some((m) => !(m >= 0 && m <= 100)) || macros[0] + macros[1] + macros[2] > 105) return { error: 'Protein, carbs and fat are amounts per 100 g, so together they can\'t be more than 100 g.' };
  if (!Object.hasOwn(SECTIONS, input.section)) return { error: 'Please choose a store section.' };
  if (!Object.hasOwn(KINDS, input.kind)) return { error: 'Please choose the type of food.' };
  if (!input.labelChecked) return { error: 'Please check the label for allergens, then tick the box to confirm.' };
  const allergens = (input.allergens ?? []).filter((a) => Object.hasOwn(ALLERGEN_LABELS, a));
  const implied = KIND_ALLERGEN[input.kind]; // dairy always counts as milk, even if the box was missed
  if (implied && !allergens.includes(implied)) allergens.push(implied);
  return { ingredient: { id: newId, name, section: input.section, per100: [kcal, ...macros], kind: input.kind, allergens } };
}

// input.items: [{ id, grams }] for the WHOLE recipe; saved amounts are for one serving.
export function checkOwnRecipe(input, id) {
  const name = clean(input.name, 60);
  if (name.length < 2) return { error: 'Please give your recipe a name.' };
  const slots = SLOTS.filter((s) => (input.slots ?? []).includes(s));
  if (!slots.length) return { error: 'Please choose at least one meal, such as lunch or dinner.' };
  const servings = number(input.servings);
  if (!(Number.isInteger(servings) && servings >= 1 && servings <= 20)) return { error: 'Servings must be a whole number from 1 to 20.' };
  const minutes = number(input.minutes);
  if (!(minutes >= 1 && minutes <= 600)) return { error: 'Please enter the cooking time in minutes.' };
  const items = {};
  for (const { id: ing, grams } of input.items ?? []) {
    if (!Object.hasOwn(INGREDIENTS, ing)) return { error: 'Please choose every ingredient from the list.' };
    const g = number(grams);
    if (!(g > 0 && g <= 10000)) return { error: `Please enter an amount for ${INGREDIENTS[ing].name.toLowerCase()}.` };
    items[ing] = (items[ing] ?? 0) + g / servings;
  }
  if (!Object.keys(items).length) return { error: 'Please add at least one ingredient.' };
  for (const k of Object.keys(items)) items[k] = Math.round(items[k] * 10) / 10;
  const recipe = {
    id, name, emoji: '👩‍🍳', slots, servings, minutes: Math.round(minutes), items, source: 'own',
    steps: (input.steps ?? '').split('\n').map((s) => clean(s.replace(/^\s*\d+[.)]\s*/, ''), 300)).filter(Boolean).slice(0, 15),
  };
  const { kcal } = recipeNutrition(recipe);
  if (kcal < 20 || kcal > 2000) return { error: `This works out at ${Math.round(kcal)} calories per serving, which looks wrong. Please check the amounts and the number of servings.` };
  return { recipe };
}

// Why an own recipe isn't used in this person's plan. Null means it is.
export function whyHidden(recipe, rules, prefs) {
  if (isAllowed(recipe, rules)) return null;
  const ids = Object.keys(recipe.items);
  const list = (set) => ids.filter((i) => set.has(i)).map((i) => INGREDIENTS[i].name.toLowerCase()).join(', ');
  if (ids.some((i) => rules.allergyIds.has(i))) return { type: 'allergy', text: `Contains ${list(rules.allergyIds)}, which doesn't fit your allergies.` };
  if (ids.some((i) => rules.dislikeIds.has(i))) return { type: 'dislike', text: `Contains ${list(rules.dislikeIds)}, which you don't like.` };
  return { type: 'diet', text: `Doesn't fit your diet (${prefs.diet}).` };
}
