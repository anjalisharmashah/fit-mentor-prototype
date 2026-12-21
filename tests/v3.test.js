// Tests for v3: own recipes, calendar export, food log and milestones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { INGREDIENTS } from '../js/foods.js';
import {
  buildRules, setOwnIngredients, setSavedMeals, allowedRecipes, isAllowed, recipeById, recipeNutrition, recipeAllergens,
  createWeek, fillWeek, removeDisallowed, matchAllergy, groceryList, parseFridge,
} from '../js/planner.js';
import { checkOwnIngredient, checkOwnRecipe, whyHidden } from '../js/own-recipes.js';
import { buildCalendar, shoppingReminders, validTime } from '../js/calendar.js';
import { logMeal, removeEntry, entryFromMeal, entryFromText, daySummary, lowIntake, MILESTONES, checkInWeeks, weekStreak, newMilestones, KEEP_DAYS } from '../js/diary.js';
import { buildRequest } from '../js/chat-core.js';
import { addDays } from '../js/calc.js';

const prefs = (p = {}) => ({ diet: 'none', allergens: [], otherAllergens: '', dislikes: '', ...p });
const plan = { targetKcal: 1500, floor: 1400, proteinG: 100 };
const ing = (p = {}) => ({ name: 'Coconut yogurt', section: 'dairy', kind: 'plant', kcal: '120', protein: '1', carbs: '6', fat: '10', fiber: '', allergens: [], labelChecked: true, ...p });
const rec = (p = {}) => ({ name: 'Moong dal khichdi', slots: ['lunch', 'dinner'], servings: '4', minutes: '35', items: [{ id: 'moongDal', grams: '200' }, { id: 'rice', grams: 200 }, { id: 'ghee', grams: 30 }], steps: '1. Rinse the dal and rice.\n2) Cook until soft.\n\n', ...p });
const reset = () => { setOwnIngredients([]); setSavedMeals([]); };

// ---------- Own recipes ----------

test('own recipe: amounts are divided by servings, and nutrition is calculated', () => {
  const { recipe } = checkOwnRecipe(rec(), 'own-1');
  assert.deepEqual(recipe.items, { moongDal: 50, rice: 50, ghee: 7.5 });
  assert.equal(Math.round(recipeNutrition(recipe).kcal), Math.round(173.5 + 180 + 65.7));
  assert.deepEqual(recipe.steps, ['Rinse the dal and rice.', 'Cook until soft.']);
  assert.deepEqual(recipeAllergens(recipe), ['milk']); // from the ghee, without anyone ticking a box
});

test('own recipe: mistakes get a clear message', () => {
  for (const bad of [{ name: '' }, { slots: [] }, { servings: '0' }, { servings: '1.5' }, { minutes: '' }, { items: [] }, { items: [{ id: 'unicorn', grams: 5 }] }, { items: [{ id: 'rice', grams: '' }] }, { items: [{ id: 'rice', grams: -4 }] }, { items: [{ id: 'oliveOil', grams: 900 }], servings: 1 }]) {
    assert.ok(checkOwnRecipe(rec(bad), 'x').error, JSON.stringify(bad));
  }
  const { recipe } = checkOwnRecipe(rec({ name: '<b onclick="x">Dal</b>', steps: '<script>x</script>' }), 'x');
  assert.ok(!/[<>"&]/.test(recipe.name + recipe.steps.join('')));
});

test('S-6: own recipes follow the same allergy and diet rules as every other meal', () => {
  const { recipe } = checkOwnRecipe(rec(), 'own-1');
  setSavedMeals([recipe]);
  assert.ok(allowedRecipes(buildRules(prefs()), 'dinner').includes(recipe));
  for (const p of [{ allergens: ['milk'] }, { diet: 'vegan' }, { dislikes: 'ghee' }, { otherAllergens: 'lentils, moong' }]) {
    const rules = buildRules(prefs(p));
    assert.ok(!allowedRecipes(rules).includes(recipe), JSON.stringify(p));
    assert.ok(whyHidden(recipe, rules, prefs(p)).text);
  }
  assert.equal(whyHidden(recipe, buildRules(prefs({ allergens: ['milk'] })), prefs()).type, 'allergy');
  const week = createWeek('2026-12-22');
  week.days[0].dinner = { id: 'own-1', scale: 1 };
  assert.deepEqual(removeDisallowed(week, buildRules(prefs({ allergens: ['milk'] }))).removed, ['Moong dal khichdi']);
  reset();
});

test('halal excludes pork, and vegetarian allows honey but vegan does not', () => {
  const pork = { items: { pork: 100 } };
  const honey = { items: { honey: 10 } };
  assert.equal(isAllowed(pork, buildRules(prefs({ diet: 'halal' }))), false);
  assert.equal(isAllowed(pork, buildRules(prefs())), true);
  assert.equal(isAllowed(honey, buildRules(prefs({ diet: 'vegetarian' }))), true);
  assert.equal(isAllowed(honey, buildRules(prefs({ diet: 'halal' }))), true);
  assert.equal(isAllowed(honey, buildRules(prefs({ diet: 'vegan' }))), false);
});

// ---------- Own ingredients ----------

test('S-6: an own ingredient needs its label checked, and dairy always counts as milk', () => {
  assert.match(checkOwnIngredient(ing({ labelChecked: false }), 'my-1').error, /label/);
  assert.deepEqual(checkOwnIngredient(ing({ name: 'Skyr', kind: 'dairy' }), 'my-1').ingredient.allergens, ['milk']);
  for (const bad of [{ name: '' }, { name: 'spinach' }, { kcal: '' }, { kcal: '1200' }, { protein: '60', carbs: '60' }, { section: 'moon' }, { kind: 'toString' }]) assert.ok(checkOwnIngredient(ing(bad), 'my-1').error, JSON.stringify(bad));
});

test('S-6: allergy, diet and typed words all work on own ingredients', () => {
  const { ingredient } = checkOwnIngredient(ing({ name: 'Cashew cream', allergens: ['treeNuts'] }), 'my-abc');
  setOwnIngredients([ingredient, { id: 'rice', name: 'Fake rice', per100: [0, 0, 0, 0, 0] }]);
  assert.equal(INGREDIENTS.rice.name, 'Basmati rice', 'built-in foods cannot be replaced');
  const { recipe } = checkOwnRecipe(rec({ items: [{ id: 'my-abc', grams: 200 }, { id: 'rice', grams: 200 }] }), 'own-2');
  assert.equal(isAllowed(recipe, buildRules(prefs({ allergens: ['treeNuts'] }))), false);
  assert.equal(isAllowed(recipe, buildRules(prefs({ otherAllergens: 'cashews' }))), false);
  assert.ok(matchAllergy('cashew cream').includes('my-abc'));
  assert.ok(!buildRequest({ message: 'hi', rules: buildRules(prefs()), plan }).allowed.includes('my-abc'), 'own foods are not sent to the AI');
  reset();
  assert.equal(INGREDIENTS['my-abc'], undefined);
});

test('new foods are matched exactly in the fridge', () => {
  assert.deepEqual(parseFridge('cheese, peanuts, moong dal, atta, soy milk').ids, ['cheddar', 'peanuts', 'moongDal', 'flour', 'soyMilk']);
});

// ---------- Calendar ----------

const week = () => {
  const w = createWeek('2026-12-22');
  w.days[0].dinner = { id: 'chicken-curry', scale: 1 };
  w.days[2].lunch = { id: 'salmon-potatoes', scale: 2 };
  return w;
};
const cal = (p = {}) => buildCalendar({ week: week(), today: '2026-12-21', now: '10:00', stampUtc: '20261221T100000Z', ...p });
const unfold = (t) => t.replace(/\r\n /g, '');

test('calendar: a valid file with meals and a reminder the evening before', () => {
  const { text, count } = cal();
  assert.equal(count, 4);
  assert.ok(text.startsWith('BEGIN:VCALENDAR\r\n') && text.endsWith('END:VCALENDAR\r\n'));
  text.split('\r\n').forEach((l) => { assert.ok(Buffer.byteLength(l) <= 75, l); assert.ok(!l.includes('\n')); });
  const t = unfold(text);
  assert.equal((t.match(/BEGIN:VEVENT/g)).length, (t.match(/END:VEVENT/g)).length);
  assert.match(t, /DTSTART:20261222T190000\r\nDTEND:20261222T193000/);
  assert.match(t, /DTSTART:20261221T180000[\s\S]*?SUMMARY:🛒 Buy [^\r]*chicken breast/);
  assert.match(t, /DTSTART:20261223T180000[\s\S]*?SUMMARY:🛒 Buy [^\r]*salmon fillet/);
  const uids = t.match(/UID:.*/g);
  assert.equal(new Set(uids).size, uids.length);
  assert.deepEqual(uids, unfold(cal().text).match(/UID:.*/g), 'the same meal keeps the same id');
});

test('calendar: fresh meat bought early comes with a freezing tip', () => {
  const w = week();
  w.days[5].dinner = { id: 'chicken-curry', scale: 1 };
  assert.match(unfold(cal({ week: w }).text), /Freeze any chicken breast you won't cook within 1 to 2 days/);
  assert.ok(!/Freeze/.test(unfold(cal().text)));
});

test('calendar: private, and never mentions weight, calories or targets', () => {
  const t = unfold(cal().text);
  assert.equal(t.match(/CLASS:PRIVATE/g).length, 4);
  assert.ok(!/kcal|calorie|weight|target|protein|diet/i.test(t));
});

test('calendar: skips past days, bought items and food at home', () => {
  assert.equal(cal({ today: '2026-12-23', shopping: false }).count, 1);
  const w = week();
  const list = groceryList(w);
  const ticks = Object.fromEntries(list.map((i) => [i.id, i.grams]));
  assert.deepEqual(shoppingReminders(w, { ticks, today: '2026-12-21' }), []);
  const first = shoppingReminders(w, { fridge: ['chicken'], today: '2026-12-21' })[0];
  assert.ok(!first.items.some((i) => i.id === 'chicken'));
  // Needed today, and tonight's time has passed: remind in half an hour, or not at all near midnight.
  assert.equal(shoppingReminders(w, { today: '2026-12-22', now: '18:10' })[0].time, '18:40');
  assert.equal(shoppingReminders(w, { today: '2026-12-22', now: '09:00' })[0].time, '09:30', 'food for today cannot wait until the evening');
  assert.ok(shoppingReminders(w, { today: '2026-12-22', now: '23:45' }).every((r) => r.date > '2026-12-22'));
});

test('calendar: names cannot break the file, and bad times fall back', () => {
  setSavedMeals([{ id: 'own-x', name: 'Dal; rice, and\nEND:VCALENDAR', emoji: '🍲', slots: ['lunch'], minutes: 5, items: { rice: 100 }, steps: ['a, b; c\\d'], source: 'own' }]);
  const w = createWeek('2026-12-22');
  w.days[0].lunch = { id: 'own-x', scale: 1 };
  const t = unfold(cal({ week: w, times: { lunch: '99:99', dinner: 'x' } }).text);
  assert.equal(t.match(/^END:VCALENDAR/gm).length, 1);
  assert.match(t, /Dal\\; rice\\, and\\nEND/);
  assert.match(t, /DTSTART:20261222T130000/);
  assert.equal(validTime('24:00'), false);
  assert.match(unfold(cal({ times: { dinner: '23:45' } }).text), /DTEND:20261223T001500/);
  reset();
});

// ---------- Food log ----------

const T = '2026-12-21';
const eat = (n) => ({ id: `${n}-${Math.random()}`, name: 'x', kcal: n, protein: 10 });

test('food log: adds up, removes entries and forgets old days', () => {
  let log = logMeal({}, addDays(T, -KEEP_DAYS - 5), eat(100));
  log = logMeal(log, T, entryFromMeal({ id: 'apple-almonds', scale: 2 }, 'snack', 'a'));
  log = logMeal(log, T, entryFromText({ name: 'Office cake', kcal: '350', protein: '' }, 'b').entry);
  assert.deepEqual(Object.keys(log), [T]);
  assert.equal(daySummary(log, T, plan).kcal, 680);
  assert.equal(daySummary(removeEntry(log, T, 'a'), T, plan).kcal, 350);
  assert.deepEqual(removeEntry(removeEntry(log, T, 'a'), T, 'b'), {});
  for (const bad of [{ name: '', kcal: 100 }, { name: 'x', kcal: '' }, { name: 'x', kcal: -5 }, { name: 'x', kcal: 'lots' }, { name: 'x', kcal: 10, protein: 'a' }]) assert.ok(entryFromText(bad, 'x').error);
});

test('S-8: going over target gets kind words, and no advice to make up for it', () => {
  const over = daySummary({ [T]: [eat(2600)] }, T, plan);
  assert.match(over.text, /that's okay/);
  assert.match(over.text, /no need to skip meals/);
  assert.equal(over.share, 1);
  for (const n of [0, 200, 1480, 2600]) assert.ok(!/bad|cheat|fail|guilt|great job|well done/i.test(daySummary(n ? { [T]: [eat(n)] } : {}, T, plan).text));
});

test('S-1: several very low days start a gentle check-in, but a half-filled log does not', () => {
  const day = (...n) => n.map(eat);
  assert.equal(lowIntake({ '2026-12-20': day(200, 200, 300), '2026-12-19': day(250, 250, 250) }, T, plan), true);
  assert.equal(lowIntake({ '2026-12-20': day(200, 200, 300) }, T, plan), false);
  assert.equal(lowIntake({ '2026-12-20': day(200), '2026-12-19': day(300, 100) }, T, plan), false);
  assert.equal(lowIntake({ '2026-12-20': day(500, 500, 400), '2026-12-19': day(500, 500, 400) }, T, plan), false);
});

// ---------- Milestones ----------

test('S-8: no milestone rewards losing weight or eating less', () => {
  const base = { mealPlan: null, ownRecipes: [], milestones: {}, counts: { listsDone: 0, plannedEaten: 0 }, foodLog: {} };
  const heavy = { ...base, log: [{ date: '2026-12-01', kg: 90 }, { date: '2026-12-21', kg: 60 }] };
  const same = { ...base, log: [{ date: '2026-12-01', kg: 90 }, { date: '2026-12-21', kg: 95 }] };
  assert.deepEqual(newMilestones(heavy, T), newMilestones(same, T));
  assert.deepEqual(newMilestones(heavy, T), {});
  MILESTONES.forEach((m) => assert.ok(!/weight|kg|lost|calorie/i.test(m.name)));
});

test('milestones are earned once and never taken away', () => {
  const s = { mealPlan: null, ownRecipes: [{}], milestones: {}, counts: { listsDone: 1, plannedEaten: 6 }, log: [] };
  assert.deepEqual(Object.keys(newMilestones(s, T)).sort(), ['cooked5', 'ownRecipe', 'shopped']);
  assert.deepEqual(newMilestones({ ...s, milestones: { cooked5: T, ownRecipe: T, shopped: T } }, T), {});
});

test('the weekly streak forgives one missed week and the week in progress', () => {
  const log = (...weeks) => weeks.map((w) => ({ date: addDays('2026-10-01', w * 7), kg: 70 }));
  const at = (w) => addDays('2026-10-01', w * 7 + 2);
  assert.equal(weekStreak([], T), 0);
  assert.equal(weekStreak(log(0), at(0)), 1);
  assert.equal(weekStreak(log(0, 1, 2, 3), at(3)), 4);
  assert.equal(weekStreak(log(0, 1, 2, 3), at(4)), 4, 'this week is not over yet');
  assert.equal(weekStreak(log(0, 1, 3, 4), at(4)), 4, 'one missed week is forgiven');
  assert.equal(weekStreak(log(0, 3, 4), at(4)), 2, 'two missed weeks start a new streak');
  assert.equal(weekStreak(log(0, 1, 2), at(10)), 0);
  assert.deepEqual(checkInWeeks(log(0, 0, 2)), [0, 2]);
});

test('"Plan my week" can use own recipes', () => {
  const { recipe } = checkOwnRecipe(rec(), 'own-9');
  setSavedMeals([recipe]);
  let used = 0;
  for (let seed = 1; seed <= 40; seed += 1) {
    const w = fillWeek(createWeek('2026-12-22'), { plan: { targetKcal: 1500, floor: 1400, proteinG: 80 }, rules: buildRules(prefs({ diet: 'vegetarian' })), fridge: ['moongDal', 'rice', 'ghee'], seed });
    if (w.days.some((d) => ['lunch', 'dinner'].some((s) => d[s].id === 'own-9'))) used += 1;
  }
  assert.ok(used > 5, `${used}`);
  assert.equal(recipeById('own-9'), recipe);
  reset();
});
