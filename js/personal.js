// Meal Mentor: the user's own recipes, calendar export, food log and milestones (screens only).
// The rules live in own-recipes.js, calendar.js and diary.js.
import { INGREDIENTS, SECTIONS } from './foods.js';
import { SLOTS, SLOT_LABELS, buildRules, allowedRecipes, recipeById, recipeNutrition, bestScale } from './planner.js';
import { KINDS, ALLERGEN_LABELS, checkOwnIngredient, checkOwnRecipe, whyHidden } from './own-recipes.js';
import { DEFAULT_TIMES, validTime, buildCalendar } from './calendar.js';
import { logMeal, removeEntry, entryFromMeal, entryFromText, daySummary, lowIntake, MILESTONES, checkInWeeks, weekStreak, newMilestones } from './diary.js';
import { todayISO, daysBetween } from './calc.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const fmtDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
const setError = (el, text) => { el.textContent = text ?? ''; el.hidden = !text; };

// app = { state(), save(), plan(), show(screenId), openTab(name) }, meals = what initMeals() returns
export function initPersonal(app, meals) {
  // ---------- My recipes (on the Meals tab) ----------

  function renderMyRecipes() {
    const { ownRecipes, prefs } = app.state();
    const rules = buildRules(prefs);
    $('#my-recipes').hidden = !ownRecipes.length;
    $('#my-recipes-list').innerHTML = ownRecipes.map((r) => {
      const n = recipeNutrition(r);
      const hidden = whyHidden(r, rules, prefs);
      return `<li><div><strong>${esc(r.name)}</strong><br><small class="muted">${Math.round(n.kcal)} kcal · ${Math.round(n.protein)} g protein per serving (estimate)</small>
        ${hidden ? `<br><small class="${hidden.type === 'allergy' ? 'warn-text' : 'muted'}">${hidden.type === 'allergy' ? '⚠️ ' : ''}${esc(hidden.text)} Not used in your plan.</small>` : ''}</div>
        <span><button type="button" class="link" data-edit-recipe="${r.id}" aria-label="Edit ${esc(r.name)}">Edit</button><button type="button" class="link" data-delete-recipe="${r.id}" aria-label="Delete ${esc(r.name)}">Delete</button></span></li>`;
    }).join('');
  }

  $('#my-recipes-list').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const s = app.state();
    if (b.dataset.editRecipe) return openRecipe(s.ownRecipes.find((r) => r.id === b.dataset.editRecipe));
    const recipe = s.ownRecipes.find((r) => r.id === b.dataset.deleteRecipe);
    if (!recipe || !window.confirm(`Delete "${recipe.name}"? It will also be removed from your week.`)) return;
    s.ownRecipes = s.ownRecipes.filter((r) => r !== recipe);
    s.mealPlan?.days.forEach((d) => SLOTS.forEach((slot) => { if (d[slot]?.id === recipe.id) d[slot] = null; }));
    // Forget own ingredients that no recipe uses any more.
    s.ownIngredients = s.ownIngredients.filter((i) => s.ownRecipes.some((r) => Object.hasOwn(r.items, i.id)));
    s.fridge = s.fridge.filter((id) => Object.hasOwn(INGREDIENTS, id) && (!INGREDIENTS[id].own || s.ownIngredients.some((i) => i.id === id)));
    meals.refreshSaved();
    app.save();
    meals.renderMeals();
  });

  $('#btn-new-recipe').addEventListener('click', () => openRecipe(null));

  // ---------- Recipe form ----------

  const form = $('#form-recipe');
  let editingRecipe = null;

  function ingredientOptions(selected) {
    return `<option value="">Choose an ingredient</option>${Object.entries(SECTIONS).map(([key, label]) => {
      const items = Object.entries(INGREDIENTS).filter(([, i]) => i.section === key).sort(([, a], [, b]) => a.name.localeCompare(b.name));
      return `<optgroup label="${label}">${items.map(([id, i]) => `<option value="${id}" ${id === selected ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</optgroup>`;
    }).join('')}`;
  }

  function addRow(id = '', grams = '') {
    const row = document.createElement('div');
    row.className = 'ing-row';
    row.innerHTML = `<select aria-label="Ingredient">${ingredientOptions(id)}</select>
      <label class="suffix"><input type="number" min="0" step="any" inputmode="decimal" aria-label="Amount in grams" value="${grams}"><span>g</span></label>
      <button type="button" class="round" aria-label="Remove this ingredient">×</button><small class="muted"></small>`;
    $('#recipe-rows').append(row);
    updateRow(row);
    return row;
  }

  function updateRow(row) {
    const ing = INGREDIENTS[$('select', row).value];
    $('small', row).textContent = ing?.each ? `1 ${ing.eachName ?? 'whole'} is about ${ing.each} g` : '';
  }

  const readItems = () => $$('.ing-row', form).map((r) => ({ id: $('select', r).value, grams: $('input', r).value })).filter((i) => i.id || i.grams !== '');

  const readForm = () => ({
    name: form.name.value, slots: $$('[name=slots]:checked', form).map((c) => c.value), servings: form.servings.value,
    minutes: form.minutes.value, items: readItems(), steps: form.steps.value,
  });

  function preview() {
    const { recipe } = checkOwnRecipe({ ...readForm(), name: 'xx', slots: ['lunch'], minutes: 1, items: readItems().filter((i) => i.id && Number(i.grams) > 0) }, 'preview');
    const box = $('#recipe-preview');
    box.hidden = !recipe;
    if (!recipe) return;
    const n = recipeNutrition(recipe);
    const contains = [...new Set(Object.keys(recipe.items).flatMap((id) => INGREDIENTS[id].allergens ?? []))].map((a) => ALLERGEN_LABELS[a].toLowerCase());
    box.innerHTML = `<strong>One serving: about ${Math.round(n.kcal)} calories</strong><br>Protein ${Math.round(n.protein)} g · Carbs ${Math.round(n.carbs)} g · Fat ${Math.round(n.fat)} g · Fiber ${Math.round(n.fiber)} g<br>Contains: ${contains.join(', ') || 'none of the 9 allergens we track'}`;
  }

  function openRecipe(recipe) {
    editingRecipe = recipe;
    form.reset();
    $('#recipe-title').textContent = recipe ? 'Edit your recipe' : 'Add your own recipe';
    $('#recipe-rows').innerHTML = '';
    if (recipe) {
      form.name.value = recipe.name;
      form.servings.value = recipe.servings;
      form.minutes.value = recipe.minutes;
      form.steps.value = recipe.steps.join('\n');
      $$('[name=slots]', form).forEach((c) => { c.checked = recipe.slots.includes(c.value); });
      for (const [id, g] of Object.entries(recipe.items)) addRow(id, Math.round(g * recipe.servings));
    } else for (let i = 0; i < 3; i += 1) addRow();
    setError($('#recipe-error'));
    preview();
    app.show('screen-recipe');
  }

  form.addEventListener('input', (e) => {
    const row = e.target.closest('.ing-row');
    if (row) updateRow(row);
    preview();
  });
  $('#recipe-rows').addEventListener('click', (e) => {
    if (!e.target.closest('button')) return;
    e.target.closest('.ing-row').remove();
    preview();
  });
  $('#btn-add-row').addEventListener('click', () => $('select', addRow()).focus());
  $('#btn-recipe-cancel').addEventListener('click', () => app.openTab('meals'));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const s = app.state();
    const { recipe, error } = checkOwnRecipe(readForm(), editingRecipe?.id ?? `own-${newId()}`);
    if (error) return setError($('#recipe-error'), error);
    s.ownRecipes = editingRecipe ? s.ownRecipes.map((r) => (r.id === recipe.id ? recipe : r)) : [...s.ownRecipes, recipe];
    meals.refreshSaved();
    meals.recheckPlan(); // S-6: an edited recipe may now contain something unsafe
    app.save();
    app.openTab('meals');
    checkMilestones();
    $('#my-recipes').scrollIntoView({ block: 'center' });
  });

  // ---------- Own ingredient ----------

  const ingDialog = $('#dialog-ingredient');
  const ingForm = $('form', ingDialog);
  ingForm.section.innerHTML = Object.entries(SECTIONS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  ingForm.kind.innerHTML = Object.entries(KINDS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  $('#ing-allergens').innerHTML = Object.entries(ALLERGEN_LABELS).map(([k, l]) => `<label><input type="checkbox" name="allergens" value="${k}"><span>${l}</span></label>`).join('');

  $('#btn-new-ingredient').addEventListener('click', () => {
    ingForm.reset();
    setError($('#ing-error'));
    ingDialog.showModal();
  });
  $('#btn-ing-cancel').addEventListener('click', () => ingDialog.close());

  ingForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = ingForm;
    const { ingredient, error } = checkOwnIngredient({
      name: f.name.value, kcal: f.kcal.value, protein: f.protein.value, carbs: f.carbs.value, fat: f.fat.value, fiber: f.fiber.value,
      section: f.section.value, kind: f.kind.value, allergens: $$('[name=allergens]:checked', f).map((c) => c.value), labelChecked: f.labelChecked.checked,
    }, `my-${newId()}`);
    if (error) return setError($('#ing-error'), error);
    app.state().ownIngredients.push(ingredient);
    meals.refreshSaved();
    app.save();
    ingDialog.close();
    // Refresh every list, and choose the new food in the first empty row.
    $$('.ing-row select', form).forEach((sel) => { sel.innerHTML = ingredientOptions(sel.value); });
    const empty = $$('.ing-row', form).find((r) => !$('select', r).value) ?? addRow();
    $('select', empty).value = ingredient.id;
    $('input', empty).focus();
    preview();
  });

  // ---------- Calendar ----------

  const calDialog = $('#dialog-calendar');
  const calForm = $('form', calDialog);

  $('#btn-calendar').addEventListener('click', () => {
    const times = { ...DEFAULT_TIMES, ...app.state().mealTimes };
    for (const k of Object.keys(DEFAULT_TIMES)) calForm[k].value = times[k];
    setError($('#cal-error'));
    calDialog.showModal();
  });
  $('#btn-cal-cancel').addEventListener('click', () => calDialog.close());

  calForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const s = app.state();
    const times = Object.fromEntries(Object.keys(DEFAULT_TIMES).map((k) => [k, calForm[k].value]));
    if (Object.values(times).some((t) => !validTime(t))) return setError($('#cal-error'), 'Please enter every time, for example 19:00.');
    const now = new Date();
    const { text, count } = buildCalendar({
      week: s.mealPlan, times, meals: calForm.meals.checked, shopping: calForm.reminders.checked, fridge: s.fridge, ticks: s.groceryTicks,
      today: todayISO(), now: now.toTimeString().slice(0, 5), stampUtc: `${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, fmtDay,
    });
    if (!count) return setError($('#cal-error'), 'There is nothing to add. Tick at least one box, and check that your week has meals from today onwards.');
    s.mealTimes = times;
    app.save();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
    a.download = `meal-mentor-${s.mealPlan.start}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    calDialog.close();
    toast(`📅 ${count} events are in the downloaded file. Open it to add them to your calendar.`);
  });

  // ---------- Food log (on the Today tab) ----------

  const logForm = $('#form-eat');

  function renderLog() {
    const s = app.state();
    const plan = app.plan();
    const today = todayISO();
    const sum = daySummary(s.foodLog, today, plan);
    $('#eaten-total').textContent = `${sum.kcal.toLocaleString()} of ${plan.targetKcal.toLocaleString()} kcal · ${sum.protein} g protein`;
    $('#eaten-bar').style.width = `${sum.share * 100}%`;
    $('#eaten-text').textContent = sum.text;
    $('#eaten-low').hidden = !lowIntake(s.foodLog, today, plan);

    // Today's planned meals can be logged with one tap.
    const logged = new Set((s.foodLog[today] ?? []).filter((e) => e.slot).map((e) => e.slot));
    const i = s.mealPlan ? daysBetween(s.mealPlan.start, today) : -1;
    const day = i >= 0 && i < 7 && !meals.blocked() ? s.mealPlan.days[i] : null;
    $('#eat-planned').innerHTML = day ? SLOTS.filter((slot) => day[slot] && !logged.has(slot) && recipeById(day[slot].id))
      .map((slot) => `<button type="button" class="chip" data-ate="${slot}">✓ I ate: ${esc(recipeById(day[slot].id).name)} (${SLOT_LABELS[slot].toLowerCase()})</button>`).join('') : '';

    $('#eaten-list').innerHTML = (s.foodLog[today] ?? []).map((e) => `<li><span>${esc(e.name)}</span><span><strong>${e.kcal.toLocaleString()} kcal</strong> <button type="button" class="del" data-uneat="${e.id}" aria-label="Remove ${esc(e.name)}">Remove</button></span></li>`).join('');
    logForm.pick.innerHTML = `<option value="">Pick a meal, or type below</option>${meals.blocked() ? '' : allowedRecipes(buildRules(s.prefs)).map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}`;
    renderMilestones();
  }

  $('#eat-planned').addEventListener('click', (e) => {
    const slot = e.target.closest('[data-ate]')?.dataset.ate;
    if (!slot) return;
    const s = app.state();
    const today = todayISO();
    const entry = entryFromMeal(s.mealPlan.days[daysBetween(s.mealPlan.start, today)][slot], slot, newId());
    s.foodLog = logMeal(s.foodLog, today, entry);
    s.counts.plannedEaten += 1;
    app.save();
    renderLog();
    checkMilestones();
  });

  $('#eaten-list').addEventListener('click', (e) => {
    const id = e.target.closest('[data-uneat]')?.dataset.uneat;
    if (!id) return;
    const s = app.state();
    const entry = s.foodLog[todayISO()].find((x) => x.id === id);
    if (entry?.slot) s.counts.plannedEaten = Math.max(0, s.counts.plannedEaten - 1);
    s.foodLog = removeEntry(s.foodLog, todayISO(), id);
    app.save();
    renderLog();
  });

  logForm.pick.addEventListener('change', () => {
    const r = recipeById(logForm.pick.value);
    if (!r) return;
    const n = recipeNutrition(r, bestScale(r, r.slots[0], app.plan().targetKcal));
    logForm.food.value = r.name;
    logForm.kcal.value = Math.round(n.kcal);
    logForm.protein.value = Math.round(n.protein);
  });

  logForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const { entry, error } = entryFromText({ name: logForm.food.value, kcal: logForm.kcal.value, protein: logForm.protein.value }, newId());
    setError($('#eat-error'), error);
    if (error) return;
    const s = app.state();
    s.foodLog = logMeal(s.foodLog, todayISO(), entry);
    app.save();
    logForm.reset();
    renderLog();
  });

  // ---------- Milestones ----------

  function renderMilestones() {
    const s = app.state();
    const streak = weekStreak(s.log, todayISO());
    const total = checkInWeeks(s.log).length;
    $('#streak').textContent = streak > 1 ? `🌱 ${streak} weekly check-ins in a row` : `🌱 ${total} weekly check-in${total === 1 ? '' : 's'} so far`;
    $('#milestones').innerHTML = MILESTONES.map((m) => `<li class="${s.milestones[m.id] ? 'earned' : ''}"><span aria-hidden="true">${s.milestones[m.id] ? m.emoji : '○'}</span> ${m.name}${s.milestones[m.id] ? '<span class="sr-only"> (reached)</span>' : ''}</li>`).join('');
  }

  function checkMilestones() {
    const s = app.state();
    const earned = newMilestones(s, todayISO());
    const ids = Object.keys(earned);
    if (!ids.length) return;
    s.milestones = { ...s.milestones, ...earned };
    app.save();
    renderMilestones();
    toast(`🎉 ${MILESTONES.filter((m) => ids.includes(m.id)).map((m) => m.name).join(' · ')}`);
  }

  let toastTimer;
  function toast(text) {
    const el = $('#toast');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 5000);
  }

  return { renderMyRecipes, renderLog, checkMilestones };
}
