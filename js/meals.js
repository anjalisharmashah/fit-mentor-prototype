// Meal Mentor: the Meals, Week and Groceries screens.
// The rules live in planner.js; this file connects them to the page.
import { INGREDIENTS } from './foods.js';
import {
  SLOTS, SLOT_LABELS, MIN_SCALE, MAX_SCALE, SCALE_STEP, recipeById, recipeNutrition, recipeAllergens, parseFridge,
  buildRules, isAllowed, allowedRecipes, mealIdeasBlocked, rankByFridge, createWeek, dayTotals, dayStatus, proteinShort,
  setSavedMeals, setOwnIngredients, bestScale, tunePortions, highProteinMeals, fillWeek, removeDisallowed, formatAmount, groceryList, groupBySection, isTicked, stillNeeded, groceryText,
} from './planner.js';
import { todayISO, addDays } from './calc.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
// Anything the user typed is escaped before it goes on the page.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const int = (n) => Math.round(n).toLocaleString();
const fmtDay = (iso, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, opts);
const names = (ids) => ids.map((id) => INGREDIENTS[id].name.toLowerCase()).join(', ');

const ALLERGEN_LABELS = { milk: 'milk', eggs: 'eggs', peanuts: 'peanuts', treeNuts: 'tree nuts', soy: 'soy', gluten: 'gluten', fish: 'fish', shellfish: 'shellfish', sesame: 'sesame' };

// app = { state(), save(), plan(), openTab(name) }
export function initMeals(app) {
  let filter = 'breakfast';
  let removedNotice = [];
  const rules = () => buildRules(app.state().prefs);
  const blocked = () => mealIdeasBlocked(app.state().safety.conditions);
  const week = () => app.state().mealPlan;

  // Own ingredients first, because own recipes are made from them.
  function refreshSaved() {
    const s = app.state();
    setOwnIngredients(s.ownIngredients);
    setSavedMeals([...s.savedMeals, ...s.ownRecipes]);
  }
  refreshSaved();

  // ---------- Safety checks shared by all three screens ----------

  // S-6 second check: runs at start-up and whenever preferences or health answers change.
  function recheckPlan() {
    const s = app.state();
    if (!s.mealPlan) return;
    const result = removeDisallowed(s.mealPlan, rules());
    s.mealPlan = result.week;
    if (result.removed.length) removedNotice = result.removed;
    app.save();
  }

  function safetyNotes() {
    const { prefs, safety } = app.state();
    const r = rules();
    const notes = [];
    if (removedNotice.length) {
      notes.push(['warn', `We removed ${removedNotice.map(esc).join(', ')} from your week because it no longer fits your food preferences.`]);
    }
    if (r.unknownAllergies.length) {
      notes.push(['warn', `<strong>We couldn't check for: ${r.unknownAllergies.map(esc).join(', ')}.</strong> We don't recognise this allergy, so please read every ingredient yourself before cooking.`]);
    }
    if (r.unknownDislikes.length) {
      notes.push(['info', `We didn't recognise "${r.unknownDislikes.map(esc).join(', ')}" in your dislikes, or none of our recipes are built around it.`]);
    }
    if (prefs.diet === 'other') notes.push(['warn', "You chose \"Other\" as your diet, which we can't check. Please look through the ingredients of each meal."]);
    if (prefs.diet === 'halal') notes.push(['info', 'No recipe uses pork or alcohol. Please choose halal-certified meat.']);
    if (safety.conditions.includes('diabetes') || safety.conditions.includes('heart')) {
      notes.push(['warn', "These meals aren't tailored to your health condition (for example carbs or salt). Please check them with your doctor or dietitian."]);
    }
    if (prefs.allergens.length || prefs.otherAllergens) {
      notes.push(['info', 'Recipes are filtered for your allergies, but products vary. <strong>Always check the label</strong>, including "may contain" warnings.']);
    }
    return notes.map(([type, html]) => `<div class="notice notice-${type}">${html}</div>`).join('');
  }

  // Returns true when meal ideas are switched off for this person.
  function guard(root) {
    const off = blocked();
    $('.meals-blocked', root).hidden = !off;
    $('.meals-content', root).hidden = off;
    return off;
  }

  // ---------- Recipe card ----------

  function portionText(scale) {
    return `${scale} portion${scale === 1 ? '' : 's'}`;
  }

  function recipeDetails(recipe, scale) {
    const n = recipeNutrition(recipe, scale);
    const kinds = Object.keys(recipe.items).map((id) => INGREDIENTS[id].kind);
    const tips = [];
    if (kinds.includes('meat') || kinds.includes('pork')) tips.push('Cook meat until there is no pink and the juices run clear (74°C / 165°F for poultry).');
    if (kinds.includes('fish') || kinds.includes('shellfish')) tips.push('Cook fresh fish until it flakes easily, and prawns until pink all through.');
    if (recipe.items.rice) tips.push('Cool leftover rice quickly, keep it in the fridge and eat it within a day.');
    const contains = recipeAllergens(recipe).map((a) => ALLERGEN_LABELS[a]);
    return `
      <p class="small muted">Protein ${int(n.protein)} g · Carbs ${int(n.carbs)} g · Fat ${int(n.fat)} g · Fiber ${int(n.fiber)} g (estimate)</p>
      <p class="small"><strong>Contains:</strong> ${contains.length ? contains.join(', ') : 'none of the 9 allergens we track'}</p>
      <ul class="ingredients">${Object.entries(recipe.items).map(([id, g]) => {
        const grams = Math.max(1, Math.round(g * scale));
        const each = INGREDIENTS[id].each && grams >= INGREDIENTS[id].each * 0.9 ? ` (about ${formatAmount(id, g * scale)})` : '';
        return `<li>${INGREDIENTS[id].name}: ${grams} g${each}</li>`;
      }).join('')}</ul>
      <ol class="steps-list">${recipe.steps.map((s) => `<li>${s}</li>`).join('')}</ol>
      ${tips.map((t) => `<p class="small muted">🛡️ ${t}</p>`).join('')}`;
  }

  // ---------- Meals ----------

  function slotTarget() {
    return filter === 'main' ? 'dinner' : filter;
  }

  function renderMeals() {
    const root = $('#screen-meals');
    if (guard(root)) return;
    const s = app.state();
    const plan = app.plan();
    $('#meals-notes').innerHTML = safetyNotes();

    $('#fridge-chips').innerHTML = s.fridge.map((id) => `<button type="button" class="chip" data-remove="${id}" aria-label="Remove ${INGREDIENTS[id].name}">${INGREDIENTS[id].name} ×</button>`).join('');
    $('#fridge-clear').hidden = !s.fridge.length;

    $$('#meal-filter [data-filter]').forEach((b) => {
      b.classList.toggle('active', b.dataset.filter === filter);
      b.setAttribute('aria-pressed', b.dataset.filter === filter);
    });

    app.onMeals?.();
    const list = rankByFridge(allowedRecipes(rules(), slotTarget()), s.fridge);
    $('#meal-list').innerHTML = list.length ? list.map(({ recipe, match }) => {
      const scale = bestScale(recipe, slotTarget(), plan.targetKcal);
      const n = recipeNutrition(recipe, scale);
      const have = s.fridge.length ? `<p class="small match">${match.missing.length === 0
        ? '✅ You have everything you need'
        : `You have ${match.have.length} of ${match.total}. Still need: ${names(match.missing)}`}</p>` : '';
      return `<article class="card meal">
        <h3><span aria-hidden="true">${recipe.emoji}</span> ${recipe.name}${recipe.source === 'own' ? ' <span class="tag">Yours</span>' : ''}</h3>
        <p class="small muted">About ${int(n.kcal)} kcal · ${int(n.protein)} g protein · ${recipe.minutes} min · ${portionText(scale)} for you</p>
        ${have}
        <details class="explain"><summary>Ingredients and steps</summary>${recipeDetails(recipe, scale)}</details>
        <button type="button" class="btn btn-ghost btn-small" data-add="${recipe.id}">Add to my week</button>
      </article>`;
    }).join('') : '<div class="card"><p>No recipes match your food preferences for this meal yet. We would rather show nothing than something unsafe.</p></div>';
  }

  $('#form-fridge').addEventListener('submit', (e) => {
    e.preventDefault();
    const s = app.state();
    const input = e.target.fridge;
    const { ids, unknown } = parseFridge(input.value);
    s.fridge = [...new Set([...s.fridge, ...ids])];
    app.save();
    input.value = '';
    const msg = $('#fridge-unknown');
    msg.hidden = !unknown.length;
    msg.textContent = unknown.length ? `Not in our recipes yet: ${unknown.join(', ')}` : '';
    renderMeals();
  });

  $('#fridge-chips').addEventListener('click', (e) => {
    const id = e.target.closest('[data-remove]')?.dataset.remove;
    if (!id) return;
    const s = app.state();
    s.fridge = s.fridge.filter((f) => f !== id);
    app.save();
    renderMeals();
  });

  $('#fridge-clear').addEventListener('click', () => {
    app.state().fridge = [];
    app.save();
    renderMeals();
  });

  $('#meal-filter').addEventListener('click', (e) => {
    const f = e.target.closest('[data-filter]')?.dataset.filter;
    if (f) { filter = f; renderMeals(); }
  });

  // "Add to my week" dialog
  const addDialog = $('#dialog-add');
  let adding = null;
  $('#meal-list').addEventListener('click', (e) => {
    const id = e.target.closest('[data-add]')?.dataset.add;
    if (id) openAdd(recipeById(id), filter === 'main' ? 'dinner' : null);
  });

  function openAdd(recipe, slot = null) {
    adding = recipe;
    const w = ensureWeek();
    const form = $('form', addDialog);
    $('#add-title').textContent = adding.name;
    form.day.innerHTML = w.days.map((_, i) => ({ i, date: addDays(w.start, i) })).filter((d) => d.date >= todayISO())
      .map((d) => `<option value="${d.i}">${fmtDay(d.date)}</option>`).join('');
    form.slot.innerHTML = adding.slots.map((slot) => `<option value="${slot}">${SLOT_LABELS[slot]}</option>`).join('');
    if (slot && adding.slots.includes(slot)) form.slot.value = slot;
    updateReplaceNote();
    addDialog.showModal();
  }

  // A chat meal is saved only when it is added to the week. Ones no longer in the week are dropped.
  function keepMeal(recipe) {
    const s = app.state();
    const used = new Set(s.mealPlan.days.flatMap((d) => SLOTS.map((slot) => d[slot]?.id)));
    s.savedMeals = [...s.savedMeals.filter((r) => r.id !== recipe.id && used.has(r.id)), recipe];
    refreshSaved();
  }

  function updateReplaceNote() {
    const form = $('form', addDialog);
    const current = week().days[form.day.value]?.[form.slot.value];
    const note = $('#add-replace');
    note.hidden = !current;
    note.textContent = current ? `This replaces ${recipeById(current.id).name}.` : '';
  }
  $('form', addDialog).addEventListener('change', updateReplaceNote);

  $('form', addDialog).addEventListener('submit', (e) => {
    if (e.submitter?.value !== 'add') return;
    const form = e.target;
    if (adding.source === 'ai') keepMeal(adding);
    setMeal(Number(form.day.value), form.slot.value, adding.id);
    app.openTab('week');
  });

  // ---------- Week ----------

  function ensureWeek() {
    const s = app.state();
    if (!s.mealPlan || addDays(s.mealPlan.start, 6) < todayISO()) {
      s.mealPlan = createWeek(addDays(todayISO(), 1));
      s.groceryTicks = {};
      app.save();
    }
    return s.mealPlan;
  }

  function setMeal(dayIndex, slot, recipeId) {
    const recipe = recipeById(recipeId);
    if (!isAllowed(recipe, rules())) return; // S-6: checked again at the moment of saving
    ensureWeek().days[dayIndex][slot] = { id: recipeId, scale: bestScale(recipe, slot, app.plan().targetKcal) };
    app.save();
  }

  const STATUS = {
    empty: () => '',
    partial: (t, p) => `<p class="small muted">${int(Math.max(0, p.targetKcal - t.kcal))} kcal still to plan</p>`,
    tooLow: (t, p, i) => `<div class="notice notice-warn small">This day is below your safe minimum of about ${int(Math.min(p.floor, p.targetKcal))} calories. Please add a snack or bigger portions. <button type="button" class="btn btn-primary btn-small" data-tune="${i}">Fix my portions</button></div>`,
    under: (t, p, i) => `<p class="small muted">A little under your target. <button type="button" class="link" data-tune="${i}">Adjust portions</button></p>`,
    over: (t, p, i) => `<p class="small muted">A little over your target, which is fine now and then. <button type="button" class="link" data-tune="${i}">Adjust portions</button></p>`,
    onTrack: (t, p, i) => (proteinShort(ensureWeek().days[i], p)
      ? `<p class="small muted">Calories on target, but protein is a bit low: ${int(t.protein)} of ${p.proteinG} g.</p>`
      : '<p class="small match">✅ On target</p>'),
  };

  function renderWeek() {
    const root = $('#screen-week');
    if (guard(root)) return;
    const w = ensureWeek();
    const plan = app.plan();
    const today = todayISO();
    $('#week-notes').innerHTML = safetyNotes();
    const start = $('#week-start');
    start.value = w.start;
    start.min = w.start < today ? w.start : today;

    const planned = w.days.reduce((n, d) => n + dayTotals(d).filled, 0);
    $('#btn-fill').textContent = planned === 0 ? '✨ Plan my week for me' : '✨ Fill the empty meals';
    $('#btn-fill').disabled = planned === 28;
    $('#btn-clear-week').hidden = planned === 0;
    $('#btn-to-groceries').hidden = planned === 0;
    $('#btn-calendar').hidden = planned === 0;
    app.onProgress?.();

    // Honest note when the plan can't reach the protein target (common on vegan plans).
    const full = w.days.filter((d) => d.breakfast && d.lunch && d.dinner);
    const avgProtein = full.reduce((sum, d) => sum + dayTotals(d).protein, 0) / (full.length || 1);
    const low = full.length > 0 && avgProtein < plan.proteinG * 0.85;
    const ideas = low ? highProteinMeals(rules()).map((r) => r.name).join(', ') : '';
    $('#week-protein').innerHTML = low
      ? `<div class="notice notice-info">Your planned days average ${int(avgProtein)} g of protein, under your ${plan.proteinG} g target.${ideas ? ` Your highest-protein options are: ${ideas}.` : ''}</div>` : '';

    $('#week-days').innerHTML = w.days.map((day, i) => {
      const date = addDays(w.start, i);
      const t = dayTotals(day);
      const rows = SLOTS.map((slot) => {
        const meal = day[slot];
        if (!meal) return `<li class="slot"><span class="slot-name">${SLOT_LABELS[slot]}</span><button type="button" class="link" data-pick="${i}:${slot}" aria-label="Add ${SLOT_LABELS[slot].toLowerCase()} for ${fmtDay(date)}">+ Add</button></li>`;
        const r = recipeById(meal.id);
        const kcal = recipeNutrition(r, meal.scale).kcal;
        return `<li class="slot"><span class="slot-name">${SLOT_LABELS[slot]}</span>
          <div class="slot-body">
            <details><summary><span aria-hidden="true">${r.emoji}</span> ${r.name}</summary>${recipeDetails(r, meal.scale)}</details>
            <div class="slot-tools">
              <button type="button" class="round" data-scale="${i}:${slot}:-1" aria-label="Smaller portion of ${r.name}" ${meal.scale <= MIN_SCALE ? 'disabled' : ''}>−</button>
              <span class="small">${portionText(meal.scale)} · ${int(kcal)} kcal</span>
              <button type="button" class="round" data-scale="${i}:${slot}:1" aria-label="Bigger portion of ${r.name}" ${meal.scale >= MAX_SCALE ? 'disabled' : ''}>+</button>
              <button type="button" class="link" data-pick="${i}:${slot}" aria-label="Swap ${r.name}">Swap</button>
              <button type="button" class="link" data-clear="${i}:${slot}" aria-label="Remove ${r.name}">Remove</button>
            </div>
          </div></li>`;
      }).join('');
      return `<section class="card day ${date < today ? 'past' : ''}">
        <div class="day-head"><h3>${date === today ? 'Today' : fmtDay(date, { weekday: 'long', day: 'numeric', month: 'short' })}</h3>
        ${t.filled ? `<span class="small"><strong>${int(t.kcal)}</strong> / ${int(plan.targetKcal)} kcal · ${int(t.protein)} g protein</span>` : ''}</div>
        <ul class="slots">${rows}</ul>${STATUS[dayStatus(day, plan)](t, plan, i)}
      </section>`;
    }).join('');
  }

  $('#week-start').addEventListener('change', (e) => {
    if (!e.target.value || e.target.value < todayISO()) return renderWeek();
    ensureWeek().start = e.target.value;
    app.save();
    renderWeek();
  });

  function planWeek() {
    const s = app.state();
    removedNotice = [];
    s.mealPlan = fillWeek(ensureWeek(), { plan: app.plan(), rules: rules(), fridge: s.fridge, seed: Date.now() % 100000 });
    app.save();
  }

  $('#btn-fill').addEventListener('click', () => { planWeek(); renderWeek(); });

  // From an empty grocery list: plan the week and stay here, so the list appears straight away.
  $('#btn-plan-list').addEventListener('click', () => {
    planWeek();
    renderGroceries();
    $('#grocery-none').hidden = currentList().length > 0;
    app.onProgress?.();
  });

  $('#btn-clear-week').addEventListener('click', () => {
    if (!window.confirm('Clear every meal from this week?')) return;
    const s = app.state();
    s.mealPlan = createWeek(s.mealPlan.start);
    s.groceryTicks = {};
    app.save();
    renderWeek();
  });

  $('#btn-to-groceries').addEventListener('click', () => app.openTab('groceries'));

  const pickDialog = $('#dialog-pick');
  let picking = null;
  $('#week-days').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const days = week().days;
    if (b.dataset.pick) return openPicker(...b.dataset.pick.split(':'));
    if (b.dataset.clear) {
      const [i, slot] = b.dataset.clear.split(':');
      days[i][slot] = null;
    }
    if (b.dataset.scale) {
      const [i, slot, dir] = b.dataset.scale.split(':');
      const next = days[i][slot].scale + Number(dir) * SCALE_STEP;
      days[i][slot].scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, next));
    }
    if (b.dataset.tune) days[b.dataset.tune] = tunePortions(days[b.dataset.tune], app.plan());
    app.save();
    renderWeek();
  });

  function openPicker(i, slot) {
    picking = { i: Number(i), slot };
    const s = app.state();
    $('#pick-title').textContent = `${SLOT_LABELS[slot]}, ${fmtDay(addDays(week().start, picking.i))}`;
    const list = rankByFridge(allowedRecipes(rules(), slot), s.fridge);
    $('#pick-list').innerHTML = list.length ? list.map(({ recipe, match }) => {
      const n = recipeNutrition(recipe, bestScale(recipe, slot, app.plan().targetKcal));
      return `<li><button type="button" class="setting" data-choose="${recipe.id}"><span>${recipe.emoji} ${recipe.name}<br><small class="muted">${int(n.kcal)} kcal · ${int(n.protein)} g protein · ${recipe.minutes} min${s.fridge.length ? ` · have ${match.have.length}/${match.total}` : ''}</small></span></button></li>`;
    }).join('') : '<li>No recipes match your food preferences for this meal yet.</li>';
    pickDialog.showModal();
  }

  $('#pick-list').addEventListener('click', (e) => {
    const id = e.target.closest('[data-choose]')?.dataset.choose;
    if (!id) return;
    setMeal(picking.i, picking.slot, id);
    pickDialog.close();
    renderWeek();
  });

  // ---------- Groceries ----------

  const currentList = () => {
    const s = app.state();
    return s.mealPlan ? groceryList(s.mealPlan, { fridge: s.fridge, from: todayISO() }) : [];
  };

  function renderGroceries() {
    const root = $('#screen-groceries');
    if (guard(root)) return;
    const s = app.state();
    const list = currentList();
    const need = stillNeeded(list, s.groceryTicks);
    $('#grocery-empty').hidden = list.length > 0;
    $('#grocery-full').hidden = list.length === 0;
    if (!list.length) return;

    const toBuy = list.filter((it) => !it.have);
    $('#grocery-summary').textContent = need.length ? `${need.length} of ${toBuy.length} items left to buy` : 'All done! 🎉';
    const fresh = need.filter((it) => it.perishable && it.lastDate > addDays(todayISO(), 2));
    $('#grocery-fresh').innerHTML = fresh.length ? `<div class="notice notice-info">🧊 <strong>Keep it safe:</strong> ${esc(names(fresh.map((f) => f.id)))} ${fresh.length === 1 ? 'is' : 'are'} needed more than 2 days from now. Freeze what you won't cook within 1 to 2 days, and always follow the use-by date.</div>` : '';

    $('#grocery-list').innerHTML = groupBySection(toBuy).map((g) => `<div class="card"><h3>${g.label}</h3>${g.items.map((it) => `
      <label class="check grocery"><input type="checkbox" data-tick="${it.id}" ${isTicked(it, s.groceryTicks) ? 'checked' : ''}><span class="g-name">${it.name}<small class="muted"> · needed ${fmtDay(it.firstDate, { weekday: 'short', day: 'numeric' })}${it.inFridge ? ', in case what you have runs out' : ''}</small></span><strong>${it.amount}</strong></label>`).join('')}</div>`).join('');

    // Food at home only covers today and tomorrow (planner.js), so say what that means for each item.
    const have = list.filter((it) => it.inFridge);
    const day = (d) => fmtDay(d, { weekday: 'short', day: 'numeric' });
    const covers = (it) => {
      if (it.section === 'pantry') return 'You have it';
      if (it.haveGrams < 0.5) return `Not needed until ${day(it.firstDate)}, so it's on your list`;
      return `${it.haveAmount} for today and tomorrow${it.have ? '' : `, plus ${it.amount} on your list`}`;
    };
    $('#grocery-have').hidden = !have.length;
    $('#grocery-have-list').innerHTML = have.map((it) => `<li><span>${it.name}<small class="muted"> · ${covers(it)}</small></span><span><button type="button" class="link" data-buy="${it.id}">I need to buy it all</button></span></li>`).join('');
  }

  $('#grocery-list').addEventListener('change', (e) => {
    const id = e.target.dataset.tick;
    if (!id) return;
    const s = app.state();
    if (e.target.checked) s.groceryTicks[id] = currentList().find((it) => it.id === id).grams;
    else delete s.groceryTicks[id];
    app.save();
    const need = stillNeeded(currentList(), s.groceryTicks).length;
    const total = currentList().filter((it) => !it.have).length;
    if (!need && e.target.checked) { s.counts.listsDone += 1; app.save(); app.onProgress?.(); }
    $('#grocery-summary').textContent = need ? `${need} of ${total} items left to buy` : 'All done! 🎉';
  });

  $('#grocery-have-list').addEventListener('click', (e) => {
    const id = e.target.closest('[data-buy]')?.dataset.buy;
    if (!id) return;
    const s = app.state();
    s.fridge = s.fridge.filter((f) => f !== id);
    app.save();
    renderGroceries();
  });

  $('#btn-share').addEventListener('click', async (e) => {
    const text = groceryText(currentList(), app.state().groceryTicks);
    const btn = e.currentTarget;
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: 'Grocery list', text });
        return;
      }
      await navigator.clipboard.writeText(text);
      btn.textContent = 'Copied ✓';
    } catch (err) {
      if (err.name === 'AbortError') return;
      btn.textContent = "Couldn't copy";
    }
    setTimeout(() => { btn.textContent = '📤 Copy or share list'; }, 2000);
  });

  // ---------- Reminder on the Today tab ----------

  function renderReminder() {
    const box = $('#grocery-reminder');
    const soon = blocked() ? [] : stillNeeded(currentList(), app.state().groceryTicks)
      .filter((it) => it.firstDate <= addDays(todayISO(), 1) && it.section !== 'pantry');
    box.hidden = !soon.length;
    if (!soon.length) return;
    const shown = soon.slice(0, 5).map((it) => it.name.toLowerCase()).join(', ');
    box.innerHTML = `<div class="notice notice-info">🛒 <strong>You'll need these by tomorrow:</strong> ${shown}${soon.length > 5 ? ` and ${soon.length - 5} more` : ''}. <button type="button" class="link" data-tab="groceries">Open grocery list</button></div>`;
  }

  return { renderMeals, renderWeek, renderGroceries, renderReminder, recheckPlan, refreshSaved, blocked, guard, safetyNotes, recipeDetails, openAdd };
}
