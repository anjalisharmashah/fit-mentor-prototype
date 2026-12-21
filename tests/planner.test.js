// Automated tests for meal ideas, the weekly plan and the grocery list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { INGREDIENTS, RECIPES, SECTIONS } from '../js/foods.js';
import {
  SLOTS, recipeById, recipeNutrition, recipeAllergens, matchAllergy, matchDislike, parseFridge, splitTerms,
  buildRules, isAllowed, allowedRecipes, mealIdeasBlocked, highProteinMeals, rankByFridge, createWeek, dayTotals, dayStatus,
  minDayKcal, tunePortions, fillWeek, removeDisallowed, formatAmount, groceryList, isTicked, stillNeeded, groceryText,
} from '../js/planner.js';
import { computePlan } from '../js/calc.js';

const ALLERGENS = ['milk', 'eggs', 'peanuts', 'treeNuts', 'soy', 'gluten', 'fish', 'shellfish', 'sesame'];
const DIETS = ['none', 'vegetarian', 'eggetarian', 'vegan', 'halal', 'other'];
const prefs = (p = {}) => ({ diet: 'none', allergens: [], otherAllergens: '', dislikes: '', ...p });
const person = (p = {}) => computePlan({
  sex: 'female', age: 29, heightCm: 165, weightKg: 72, goalWeightKg: 64, activity: 'light', pace: 'standard', conditions: [], ...p,
}, '2026-12-21');
const uses = (week, id) => week.days.some((d) => SLOTS.some((s) => d[s] && id in recipeById(d[s].id).items));

// ---------- Food data ----------

test('every recipe uses known ingredients, and every ingredient is complete', () => {
  for (const [id, ing] of Object.entries(INGREDIENTS)) {
    assert.ok(ing.section in SECTIONS, id);
    assert.equal(ing.per100.length, 5, id);
    (ing.allergens ?? []).forEach((a) => assert.ok(ALLERGENS.includes(a), `${id}: ${a}`));
    // Calories should roughly match protein, carbs and fat, which catches typing mistakes.
    if (ing.section === 'pantry' || ing.section === 'nuts') continue;
    const [kcal, p, c, f] = ing.per100;
    assert.ok(Math.abs(4 * p + 4 * c + 9 * f - kcal) < Math.max(18, kcal * 0.2), `${id} calories look wrong`);
  }
  assert.equal(new Set(RECIPES.map((r) => r.id)).size, RECIPES.length);
  for (const r of RECIPES) {
    Object.keys(r.items).forEach((id) => assert.ok(INGREDIENTS[id], `${r.id}: ${id}`));
    assert.ok(r.steps.length > 0 && r.slots.every((s) => SLOTS.includes(s)));
  }
});

test('hidden allergens are declared: soy sauce has gluten, hummus has sesame, oats count as gluten', () => {
  assert.deepEqual(INGREDIENTS.soySauce.allergens, ['soy', 'gluten']);
  assert.deepEqual(INGREDIENTS.hummus.allergens, ['sesame']);
  assert.deepEqual(INGREDIENTS.oats.allergens, ['gluten']);
  assert.ok(recipeAllergens(recipeById('prawn-noodles')).includes('gluten'));
});

test('nutrition is added up from the ingredients and scales with the portion', () => {
  const r = recipeById('apple-almonds'); // 150 g apple + 15 g almonds
  assert.equal(Math.round(recipeNutrition(r).kcal), 165);
  assert.equal(Math.round(recipeNutrition(r, 2).kcal), 330);
});

// ---------- S-6: allergies and diet ----------

test('S-6: no allowed recipe ever contains a ticked allergen, for every diet and pair of allergens', () => {
  for (const diet of DIETS) for (const a of ALLERGENS) for (const b of ALLERGENS) {
    const rules = buildRules(prefs({ diet, allergens: [a, b] }));
    for (const r of allowedRecipes(rules)) {
      const found = recipeAllergens(r);
      assert.ok(!found.includes(a) && !found.includes(b), `${r.id} has ${a} or ${b}`);
    }
  }
});

test('diets are respected', () => {
  const kinds = (diet) => new Set(allowedRecipes(buildRules(prefs({ diet }))).flatMap((r) => Object.keys(r.items).map((id) => INGREDIENTS[id].kind ?? 'plant')));
  assert.deepEqual([...kinds('vegan')], ['plant']);
  assert.deepEqual([...kinds('vegetarian')].sort(), ['dairy', 'plant']);
  assert.deepEqual([...kinds('eggetarian')].sort(), ['dairy', 'egg', 'plant']);
});

test('every diet with any single allergy still has an option for every meal', () => {
  for (const diet of DIETS) for (const a of ALLERGENS) for (const slot of SLOTS) {
    assert.ok(allowedRecipes(buildRules(prefs({ diet, allergens: [a] })), slot).length >= 2, `${diet} + ${a}: ${slot}`);
  }
});

test('S-6: typed allergies are understood, including plurals, groups and related foods', () => {
  assert.ok(matchAllergy('milk').includes('paneer'));
  assert.ok(matchAllergy('Cashew nuts').includes('almonds'));
  assert.ok(matchAllergy('seafood').includes('prawns') && matchAllergy('seafood').includes('tuna'));
  assert.ok(matchAllergy('tomatoes').includes('cannedTomato'));
  assert.ok(matchAllergy('mustard').includes('curryPowder'));
  assert.ok(matchAllergy('chickpea').includes('hummus'));
  assert.ok(matchAllergy('coeliac').includes('soySauce'));
  assert.ok(!allowedRecipes(buildRules(prefs({ otherAllergens: 'eggs and garlic' }))).some((r) => r.items.egg || r.items.garlic));
});

test('S-6: allergy words we do not know are reported, never silently ignored', () => {
  const rules = buildRules(prefs({ otherAllergens: 'kiwi, garlic', dislikes: 'mushroms' }));
  assert.deepEqual(rules.unknownAllergies, ['kiwi']);
  assert.deepEqual(rules.unknownDislikes, ['mushroms']);
  assert.deepEqual(splitTerms('none'), []);
});

test('dislikes are remembered without being over-strict', () => {
  assert.deepEqual(matchDislike('mushrooms'), ['mushroom']);
  assert.deepEqual(matchDislike('olives'), []); // still allowed to cook with olive oil
  assert.ok(!matchDislike('milk').includes('yogurt'));
  assert.ok(!allowedRecipes(buildRules(prefs({ dislikes: 'mushrooms' }))).some((r) => r.items.mushroom));
});

test('protein tips only name meals the person can eat', () => {
  const rules = buildRules(prefs({ diet: 'vegan', allergens: ['soy'] }));
  const tips = highProteinMeals(rules);
  assert.equal(tips.length, 3);
  tips.forEach((r) => assert.ok(isAllowed(r, rules)));
});

test('kidney disease turns meal ideas off', () => {
  assert.equal(mealIdeasBlocked(['kidney']), true);
  assert.equal(mealIdeasBlocked(['diabetes']), false);
});

// ---------- Fridge ----------

test('fridge text is matched to ingredients, and unknown items are listed', () => {
  const { ids, unknown } = parseFridge('Chicken, 2 eggs, sweet potatoes\ncoconut milk?, dragonfruit, spinach');
  for (const id of ['chicken', 'egg', 'sweetPotato', 'spinach']) assert.ok(ids.includes(id), id);
  assert.ok(!ids.includes('potato'));
  assert.deepEqual(unknown, ['dragonfruit']);
  // Having rice doesn't mean having rice noodles, or the grocery list would miss something.
  assert.deepEqual(parseFridge('rice, tomatoes').ids, ['rice', 'tomato']);
});

test('recipes you can mostly make already come first', () => {
  const top = rankByFridge(allowedRecipes(buildRules(prefs())), ['chicken', 'quinoa', 'cucumber', 'tomato', 'lemon'])[0];
  assert.equal(top.recipe.id, 'chicken-quinoa');
  assert.deepEqual(top.match.missing, []);
});

// ---------- Weekly plan ----------

test('S-1: a filled week is never below the safe minimum, across diets, bodies and allergies', () => {
  const people = [
    person(), person({ activity: 'sedentary', heightCm: 150, weightKg: 52, goalWeightKg: 45, age: 60 }),
    person({ sex: 'male', heightCm: 190, weightKg: 120, goalWeightKg: 90, activity: 'very', age: 25 }),
    person({ mode: 'maintenance' }),
  ];
  for (const plan of people) for (const diet of DIETS) for (const allergens of [[], ['gluten', 'milk'], ['soy', 'treeNuts']]) {
    const rules = buildRules(prefs({ diet, allergens }));
    const week = fillWeek(createWeek('2026-12-22'), { plan, rules });
    for (const day of week.days) {
      const t = dayTotals(day);
      const label = `${plan.targetKcal} ${diet} ${allergens}: ${Math.round(t.kcal)}`;
      assert.equal(t.filled, 4, label);
      assert.ok(t.kcal >= minDayKcal(plan), label);
      assert.ok(Math.abs(t.kcal - plan.targetKcal) / plan.targetKcal < 0.1, label);
      SLOTS.forEach((s) => assert.ok(isAllowed(recipeById(day[s].id), rules)));
    }
  }
});

test('filling the week keeps the meals you chose and gives variety', () => {
  const week = createWeek('2026-12-22');
  week.days[2].dinner = { id: 'dal-rice', scale: 1.5 };
  const full = fillWeek(week, { plan: person(), rules: buildRules(prefs()) });
  assert.deepEqual(full.days[2].dinner, { id: 'dal-rice', scale: 1.5 });
  assert.equal(week.days[0].lunch, null, 'the original week is not changed');
  const mains = full.days.flatMap((d) => [d.lunch.id, d.dinner.id]);
  assert.ok(new Set(mains).size >= 7, `only ${new Set(mains).size} different meals`);
  full.days.forEach((d) => assert.notEqual(d.lunch.id, d.dinner.id));
});

test('a planned week balances a short shopping list with variety', () => {
  for (const diet of DIETS) {
    let items = 0;
    for (let seed = 1; seed <= 50; seed += 1) {
      const week = fillWeek(createWeek('2026-12-22'), { plan: person(), rules: buildRules(prefs({ diet })), seed });
      items += groceryList(week).filter((i) => i.section !== 'pantry').length / 50;
      const mains = week.days.flatMap((d) => [d.lunch.id, d.dinner.id]);
      mains.forEach((id) => assert.ok(mains.filter((m) => m === id).length <= 4, `${diet}: ${id} too often`));
    }
    assert.ok(items <= 28, `${diet}: ${items} items on average`);
  }
});

test('a day planned with tiny portions is flagged as too low, and tuning fixes it', () => {
  const plan = person();
  const day = { breakfast: { id: 'berry-oats', scale: 0.5 }, lunch: { id: 'dal-rice', scale: 0.5 }, dinner: { id: 'chicken-curry', scale: 0.5 }, snack: null };
  assert.equal(dayStatus(day, plan), 'tooLow');
  const tuned = tunePortions({ ...day, snack: { id: 'apple-pb', scale: 1 } }, plan);
  assert.equal(dayStatus(tuned, plan), 'onTrack');
  assert.equal(dayStatus({ ...day, lunch: null }, plan), 'partial');
});

test('S-6: adding an allergy later removes meals already in the plan', () => {
  const full = fillWeek(createWeek('2026-12-22'), { plan: person(), rules: buildRules(prefs()) });
  full.days[0].dinner = { id: 'salmon-potatoes', scale: 1 };
  const { week, removed } = removeDisallowed(full, buildRules(prefs({ allergens: ['fish'] })));
  assert.equal(week.days[0].dinner, null);
  assert.ok(removed.includes('Lemon salmon with potatoes and beans'));
  assert.ok(!uses(week, 'salmon') && !uses(week, 'tuna'));
});

// ---------- Grocery list ----------

test('the grocery list adds amounts across days, scales portions and knows what you have', () => {
  const week = createWeek('2026-12-22');
  week.days[0].lunch = { id: 'chicken-quinoa', scale: 1 };
  week.days[3].dinner = { id: 'chicken-curry', scale: 2 };
  const list = groceryList(week, { fridge: ['quinoa'] });
  const chicken = list.find((i) => i.id === 'chicken');
  assert.equal(chicken.grams, 450);
  assert.equal(chicken.amount, '450 g');
  assert.equal(chicken.firstDate, '2026-12-22');
  assert.equal(chicken.lastDate, '2026-12-25');
  assert.equal(list.find((i) => i.id === 'quinoa').have, true);
  assert.equal(groceryList(week, { from: '2026-12-23' }).find((i) => i.id === 'chicken').grams, 300);
  assert.ok(!groceryText(list, {}).includes('Quinoa'));
});

test('amounts are shown the way people shop', () => {
  assert.equal(formatAmount('egg', 300), '6');
  assert.equal(formatAmount('chickpeas', 250), '1 can');
  assert.equal(formatAmount('chickpeas', 300), '2 cans');
  assert.equal(formatAmount('spinach', 142), '150 g');
  assert.equal(formatAmount('broccoli', 1230), '1.3 kg');
});

test('a tick is cleared when the plan needs more of that item', () => {
  const item = { id: 'chicken', grams: 300, have: false };
  assert.equal(isTicked(item, { chicken: 300 }), true);
  assert.equal(isTicked({ ...item, grams: 450 }, { chicken: 300 }), false);
  assert.equal(stillNeeded([item], { chicken: 300 }).length, 0);
});
