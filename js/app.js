// Fit Mentor: screens and user interaction.
// The math and safety rules live in calc.js; this file connects them to the page.
import {
  ACTIVITY_LEVELS, PACES, CALORIE_FLOOR, MAINTENANCE_RANGE_KG,
  toKg, fromKg, round1, formatWeight, ftInToCm, cmToFtIn, minHealthyWeightKg,
  todayISO, daysBetween, checkEligibility, validateGoal, computePlan,
  upsertEntry, sevenDayAverage, weeklyTrend, trendSeries, evaluateProgress,
} from './calc.js';
import { initMeals } from './meals.js';
import { initChat } from './chat.js';
import { initPersonal } from './personal.js';

// ---------- Saved data (stays in this browser only) ----------

const STORAGE_KEY = 'mealmentor.v1'; // old name on purpose: changing it would wipe everyone's saved data

const defaultState = () => ({
  version: 1,
  acceptedDisclaimer: false,
  onboarded: false,
  safety: null, // { age, pregnant, conditions }
  profile: null, // { sex, heightCm, goalWeightKg, activity, pace }
  units: { weight: 'kg', height: 'cm' },
  prefs: { diet: 'none', allergens: [], otherAllergens: '', dislikes: '' },
  log: [], // [{ date: 'YYYY-MM-DD', kg }]
  plan: null, // { mode, basisWeightKg, maintenanceStart, rampFromKcal, adjustKcal, rangeStatus }
  messages: [], // notices waiting on the dashboard
  fridge: [], // ingredient ids the user has at home
  mealPlan: null, // { start, days: [{ breakfast: { id, scale } | null, ... } x 7] }
  groceryTicks: {}, // { ingredientId: grams already bought }
  savedMeals: [], // meals from the AI chat that were added to the week
  ownRecipes: [], // the user's recipes, with amounts for one serving
  ownIngredients: [], // foods the user added from a label
  foodLog: {}, // { 'YYYY-MM-DD': [{ id, name, kcal, protein, ... }] }, the last 60 days
  mealTimes: null, // calendar times, such as { dinner: '19:00' }
  milestones: {}, // { milestoneId: date reached }
  counts: { listsDone: 0, plannedEaten: 0 },
  chatConsent: false, // true once the user agrees to send chat messages to the AI
});

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved ? { ...defaultState(), ...saved } : defaultState();
  } catch {
    return defaultState();
  }
}

let state = loadState();
const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

// ---------- Small helpers ----------

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const num = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));
const fmtInt = (n) => Math.round(n).toLocaleString();

function fmtDate(iso, opts = { day: 'numeric', month: 'short' }) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, opts);
}

function showError(id, message) {
  const el = $(id);
  el.textContent = message || '';
  el.hidden = !message;
}

const TABS = { today: 'screen-dashboard', meals: 'screen-meals', chat: 'screen-chat', week: 'screen-week', groceries: 'screen-groceries' };

let editing = false; // true when a form was opened from the dashboard

function show(screenId) {
  $$('.screen').forEach((s) => { s.hidden = s.id !== screenId; });
  $('#topbar-units').hidden = screenId !== 'screen-dashboard';
  const tab = Object.keys(TABS).find((t) => TABS[t] === screenId);
  $('#tabs').hidden = !tab;
  $$('#tabs [data-tab]').forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
}

const latestWeightKg = () => state.log.at(-1)?.kg ?? null;

function addMessage(type) {
  state.messages = state.messages.filter((m) => m !== type);
  state.messages.unshift(type);
}

// ---------- 1. Welcome ----------

$('#accept-disclaimer').addEventListener('change', (e) => {
  $('#btn-start').disabled = !e.target.checked;
});

$('#btn-start').addEventListener('click', () => {
  state.acceptedDisclaimer = true;
  save();
  openSafety();
});

// ---------- 2. Safety check ----------

const BLOCKER_TEXT = {
  under18: {
    title: 'Fit Mentor is designed for adults',
    body: "<p>Growing bodies have different nutritional needs, so we don't create weight-loss plans for anyone under 18.</p><p>A doctor, school nurse or parent/guardian can help you with healthy eating that's right for your age.</p>",
  },
  pregnant: {
    title: 'Congratulations, and take care',
    body: "<p>During pregnancy and breastfeeding your body needs extra energy and nutrients, so we don't create calorie-deficit plans.</p><p>Your doctor or midwife is the best person to guide your eating right now.</p>",
  },
  eatingDisorder: {
    title: 'Thank you for telling us',
    body: "<p>Calorie targets and weight tracking can be harmful for people with a current or past eating disorder, so Fit Mentor won't create a weight-loss plan for you.</p><p>You deserve support from someone who can be there for you. Please reach out to your doctor or a local eating disorder support service.</p>",
  },
  underweight: {
    title: "A weight-loss plan wouldn't be safe for you",
    body: "<p>Your weight is already at the lower end of the healthy range for your height (a BMI under 18.5), so losing more weight could harm your health.</p><p>If you're worried about your weight or eating, please speak to a doctor.</p>",
  },
};

let blockedReturnTo = 'safety';

function showBlocked(blockers) {
  const first = BLOCKER_TEXT[blockers[0]];
  $('#blocked-title').textContent = first.title;
  $('#blocked-body').innerHTML = blockers.map((b) => BLOCKER_TEXT[b].body).join('');
  blockedReturnTo = blockers.includes('underweight') && blockers.length === 1 ? 'profile' : 'safety';
  show('screen-blocked');
}

$('#btn-blocked-edit').addEventListener('click', () => {
  if (blockedReturnTo === 'profile') openProfile();
  else openSafety();
});

function openSafety() {
  const form = $('#form-safety');
  const s = state.safety;
  form.age.value = s?.age ?? '';
  form.querySelector(`[name=pregnant][value=${s?.pregnant ? 'yes' : 'no'}]`).checked = true;
  $$('[name=conditions]', form).forEach((c) => { c.checked = s?.conditions?.includes(c.value) ?? false; });
  showError('#safety-error', '');
  show('screen-safety');
}

$('#form-safety').addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  const age = num(form.age.value);
  if (!Number.isInteger(age) || age < 1 || age > 120) {
    showError('#safety-error', 'Please enter your age in whole years.');
    return;
  }
  state.safety = {
    age,
    pregnant: form.pregnant.value === 'yes',
    conditions: $$('[name=conditions]:checked', form).map((c) => c.value),
  };
  save();

  const body = state.profile && latestWeightKg() ? { weightKg: latestWeightKg(), heightCm: state.profile.heightCm } : null;
  const result = checkEligibility(state.safety, body);
  if (!result.eligible) return showBlocked(result.blockers);
  if (editing) return openDashboard();
  openProfile();
});

// ---------- 3. Profile ----------

const profileForm = $('#form-profile');

function setWeightLabels(unit) {
  $$('.unit-label').forEach((el) => { el.textContent = unit; });
}

function readHeightCm() {
  if (profileForm.heightUnit.value === 'cm') return num(profileForm.heightCm.value);
  const ft = num(profileForm.heightFt.value);
  const inch = num(profileForm.heightIn.value || 0);
  return Number.isNaN(ft) ? NaN : ftInToCm(ft, inch);
}

function writeHeight(cm) {
  if (Number.isNaN(cm) || !cm) return;
  profileForm.heightCm.value = round1(cm);
  const { ft, inch } = cmToFtIn(cm);
  profileForm.heightFt.value = ft;
  profileForm.heightIn.value = inch;
}

function updateHealthyHint() {
  const cm = readHeightCm();
  const hint = $('#healthy-hint');
  if (Number.isNaN(cm) || cm < 120 || cm > 230) {
    hint.hidden = true;
    return;
  }
  hint.textContent = `For your height, the lowest healthy goal weight is ${formatWeight(minHealthyWeightKg(cm), profileForm.weightUnit.value)} (a BMI of 18.5).`;
  hint.hidden = false;
}

// When the user switches units, convert what they already typed instead of clearing it.
let lastWeightUnit = 'kg';
$$('[name=weightUnit]', profileForm).forEach((r) => r.addEventListener('change', () => {
  const unit = profileForm.weightUnit.value;
  for (const name of ['weight', 'goalWeight']) {
    const v = num(profileForm[name].value);
    if (!Number.isNaN(v)) profileForm[name].value = round1(fromKg(toKg(v, lastWeightUnit), unit));
  }
  lastWeightUnit = unit;
  setWeightLabels(unit);
  updateHealthyHint();
}));

$$('[name=heightUnit]', profileForm).forEach((r) => r.addEventListener('change', () => {
  const metric = profileForm.heightUnit.value === 'cm';
  // Read the height from the box that was visible, then fill both.
  const cm = metric
    ? ftInToCm(num(profileForm.heightFt.value), num(profileForm.heightIn.value || 0))
    : num(profileForm.heightCm.value);
  writeHeight(cm);
  $('#height-cm-field').hidden = !metric;
  $('#height-ftin-field').hidden = metric;
}));

['heightCm', 'heightFt', 'heightIn'].forEach((n) => profileForm[n].addEventListener('input', updateHealthyHint));

function openProfile() {
  const p = state.profile;
  const { weight: wu, height: hu } = state.units;
  profileForm.querySelector(`[name=weightUnit][value=${wu}]`).checked = true;
  profileForm.querySelector(`[name=heightUnit][value=${hu}]`).checked = true;
  lastWeightUnit = wu;
  setWeightLabels(wu);
  $('#height-cm-field').hidden = hu !== 'cm';
  $('#height-ftin-field').hidden = hu === 'cm';

  profileForm.querySelector(`[name=sex][value=${p?.sex ?? 'female'}]`).checked = true;
  profileForm.heightCm.value = '';
  profileForm.heightFt.value = '';
  profileForm.heightIn.value = '';
  if (p) writeHeight(p.heightCm);
  const w = latestWeightKg();
  profileForm.weight.value = w ? round1(fromKg(w, wu)) : '';
  profileForm.goalWeight.value = p?.goalWeightKg ? round1(fromKg(p.goalWeightKg, wu)) : '';
  profileForm.activity.value = p?.activity ?? 'sedentary';
  profileForm.querySelector(`[name=pace][value=${p?.pace ?? 'gentle'}]`).checked = true;

  $('#profile-title').textContent = editing ? 'Edit your profile' : 'About you';
  showError('#profile-error', '');
  updateHealthyHint();
  show('screen-profile');
}

profileForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = profileForm;
  const weightUnit = f.weightUnit.value;
  const heightCm = readHeightCm();
  const weightKg = toKg(num(f.weight.value), weightUnit);
  const goalWeightKg = toKg(num(f.goalWeight.value), weightUnit);

  if (Number.isNaN(heightCm) || heightCm < 120 || heightCm > 230) {
    return showError('#profile-error', 'Please enter a height between 120 and 230 cm (3 ft 11 in to 7 ft 6 in).');
  }
  if (Number.isNaN(weightKg) || weightKg < 35 || weightKg > 300) {
    return showError('#profile-error', `Please enter a current weight between ${formatWeight(35, weightUnit)} and ${formatWeight(300, weightUnit)}.`);
  }
  if (Number.isNaN(goalWeightKg)) return showError('#profile-error', 'Please enter a goal weight.');

  // S-3: no plan if the person is already underweight.
  const eligibility = checkEligibility(state.safety, { weightKg, heightCm });
  if (!eligibility.eligible) {
    state.profile = { ...(state.profile || {}), heightCm };
    save();
    return showBlocked(eligibility.blockers);
  }

  const inMaintenance = state.plan?.mode === 'maintenance';
  const goalChanged = !state.profile || Math.abs(goalWeightKg - state.profile.goalWeightKg) > 0.05;
  const goalError = validateGoal({ weightKg, goalWeightKg, heightCm });
  if (goalError === 'goalBelowHealthy') {
    return showError('#profile-error', `That goal is below a healthy weight for your height. Please choose ${formatWeight(minHealthyWeightKg(heightCm), weightUnit)} or more.`);
  }
  // In maintenance mode, the goal may be at or above the current weight (that's the point).
  if (goalError === 'goalNotBelowCurrent' && !(inMaintenance && (!goalChanged || goalWeightKg > state.profile.goalWeightKg))) {
    return showError('#profile-error', 'Your goal weight needs to be lower than your current weight. Happy where you are? Use "switch to maintenance" in settings instead.');
  }

  state.units = { weight: weightUnit, height: f.heightUnit.value };
  state.profile = {
    sex: f.sex.value,
    heightCm: round1(heightCm),
    goalWeightKg: round1(goalWeightKg),
    activity: f.activity.value,
    pace: f.pace.value,
  };

  const previous = latestWeightKg();
  if (previous === null || Math.abs(previous - weightKg) > 0.05) {
    state.log = upsertEntry(state.log, todayISO(), round1(weightKg));
  }

  // A new or lower goal starts (or restarts) the weight-loss plan from today's weight.
  const keepMaintenance = inMaintenance && !(goalChanged && goalWeightKg < weightKg);
  if (!keepMaintenance) {
    state.plan = { mode: 'loss', basisWeightKg: round1(weightKg), rangeStatus: 'in', adjustKcal: 0 };
    if (inMaintenance) addMessage('backToLoss');
  }
  save();

  if (editing) return openDashboard();
  openPrefs();
});

// ---------- 4. Food preferences ----------

const prefsForm = $('#form-prefs');

function openPrefs() {
  const p = state.prefs;
  prefsForm.diet.value = p.diet;
  $$('[name=allergens]', prefsForm).forEach((c) => { c.checked = p.allergens.includes(c.value); });
  prefsForm.otherAllergens.value = p.otherAllergens;
  prefsForm.dislikes.value = p.dislikes;
  show('screen-prefs');
}

prefsForm.addEventListener('submit', (e) => {
  e.preventDefault();
  state.prefs = {
    diet: prefsForm.diet.value,
    allergens: $$('[name=allergens]:checked', prefsForm).map((c) => c.value),
    otherAllergens: prefsForm.otherAllergens.value.trim(),
    dislikes: prefsForm.dislikes.value.trim(),
  };
  if (!state.onboarded) {
    state.onboarded = true;
    addMessage('welcome');
  }
  save();
  openDashboard();
});

// Back buttons step back through onboarding, or return to the dashboard when editing.
$$('[data-back]').forEach((btn) => btn.addEventListener('click', () => {
  if (editing) return openDashboard();
  const current = $$('.screen').find((s) => !s.hidden)?.id;
  if (current === 'screen-safety') show('screen-welcome');
  if (current === 'screen-profile') openSafety();
  if (current === 'screen-prefs') openProfile();
}));

// ---------- 5. Dashboard ----------

function currentPlan(today = todayISO()) {
  const { profile, safety, plan } = state;
  const weightKg = plan.mode === 'loss'
    ? plan.basisWeightKg
    : sevenDayAverage(state.log) ?? profile.goalWeightKg;
  return computePlan({
    ...profile,
    age: safety.age,
    conditions: safety.conditions,
    weightKg,
    mode: plan.mode,
    maintenanceStart: plan.maintenanceStart,
    rampFromKcal: plan.rampFromKcal,
    adjustKcal: plan.adjustKcal,
  }, today);
}

const WARNING_TEXT = {
  diabetes: 'You mentioned <strong>diabetes</strong>. Changing how much you eat can affect blood sugar and medication, so please check this plan with your doctor before starting.',
  heart: 'You mentioned <strong>heart disease or high blood pressure</strong>. Please check this plan with your doctor before starting.',
  kidney: 'You mentioned <strong>kidney disease</strong>, so we use a standard protein target (0.8 g per kg) instead of a high-protein one. Please check this plan with your doctor or dietitian.',
};

function planNotes(p) {
  const unit = state.units.weight;
  const notes = [];
  const eligibility = checkEligibility(state.safety);
  eligibility.warnings.forEach((w) => notes.push(['warn', WARNING_TEXT[w]]));

  if (p.flags.includes('noSafeDeficit')) {
    notes.push(['warn', `Your body's daily energy needs are close to the safe minimum of ${fmtInt(CALORIE_FLOOR[state.profile.sex])} calories, so we can't safely cut calories further. Gentle activity such as daily walks is the safest way to make progress, and a dietitian can help too.`]);
  } else if (p.flags.includes('floorApplied')) {
    notes.push(['info', `Your target has been set to the safe minimum of ${fmtInt(p.floor)} calories. Eating less than this makes it hard to get the nutrients you need.`]);
  }
  if (p.flags.includes('paceCapped')) {
    notes.push(['info', 'We slowed your pace a little so you never lose more than 1% of your body weight in a week.']);
  }
  if (p.mode === 'maintenance' && state.plan.adjustKcal > 0) {
    notes.push(['info', `Includes an extra ${state.plan.adjustKcal} calories a day, added because your weight was below your healthy range.`]);
  }
  if (p.flags.includes('maintenanceRamp')) {
    notes.push(['info', 'Your calories are rising gradually over 2 weeks to avoid a sudden change.']);
  }
  if (p.mode === 'loss' && p.goalDate) {
    const perWeek = formatWeight(p.weeklyLossKg, unit);
    notes.push(['good', `At about <strong>${perWeek} a week</strong>, you could reach ${formatWeight(state.profile.goalWeightKg, unit)} around <strong>${fmtDate(p.goalDate, { month: 'long', year: 'numeric' })}</strong>. This is an estimate: real progress is rarely a straight line, and that's normal.`]);
  }
  return notes.map(([type, html]) => `<div class="notice notice-${type}">${html}</div>`).join('');
}

function explainBody(p) {
  const a = ACTIVITY_LEVELS[state.profile.activity];
  const rows = [
    ['Resting burn', `${fmtInt(p.bmr)} kcal: what your body uses at rest (Mifflin-St Jeor formula).`],
    ['Daily burn', `${fmtInt(p.tdee)} kcal: your resting burn × ${a.factor} for "${a.label.toLowerCase()}".`],
    p.mode === 'loss'
      ? ['Calorie gap', `${fmtInt(p.deficit)} kcal a day below your daily burn. This gap is what leads to steady fat loss.`]
      : ['Calorie gap', 'None. In maintenance mode you eat about what your body burns, so your weight stays steady.'],
    ['Protein', `${p.proteinPerKg} g per kg of your goal weight. Protein keeps you full and protects muscle.`],
    ['Fat', 'About 20–30% of your calories, for hormones and vitamin absorption.'],
    ['Carbs', 'The rest of your calories: your main source of energy.'],
    ['Fiber', '14 g per 1,000 calories (at least 25 g), for digestion and fullness.'],
  ];
  return `<dl>${rows.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>`;
}

const MESSAGE_TEXT = {
  welcome: { type: 'good', html: "<strong>Here's your plan! 🎉</strong> These are your daily targets. Log your weight once or twice a week and we'll track your trend." },
  recalculated: { type: 'good', html: "<strong>Great progress!</strong> You've lost 5 kg (11 lb) since your targets were last set, so we've updated them for your new weight." },
  goalReached: { type: 'good', html: "<strong>You reached your goal! 🎉</strong> You're now in maintenance mode." },
  suddenDrop: { type: 'warn', html: "We noticed your weight dropped more than 2 kg (4.4 lb) in a week. Quick drops are often water, but please make sure you're eating enough. If you feel unwell or worried, talk to a doctor." },
  aboveRange: { type: 'info', html: "You're a little above your maintenance range. That's completely normal, because weight naturally moves around. Would you like to switch back to a gentle plan for a few weeks?", action: ['Switch to a gentle plan', 'gentle'] },
  belowRange: { type: 'warn', html: "Your weight is below your maintenance range. Let's make sure you're eating enough: we suggest adding about 150 calories a day.", action: ['Add 150 calories', 'add150'] },
  switchedToMaintenance: { type: 'good', html: "<strong>Maintenance mode is on. 🌿</strong> We've set your goal to your current weight and will keep it steady." },
  backToLoss: { type: 'info', html: 'Your new goal is set, so your weight-loss plan has restarted from your current weight.' },
};

function renderMessages() {
  $('#messages').innerHTML = state.messages.map((m) => {
    const msg = MESSAGE_TEXT[m];
    if (!msg) return '';
    const action = msg.action ? `<button type="button" class="btn btn-primary btn-small" data-action="${msg.action[1]}" data-msg="${m}">${msg.action[0]}</button><button type="button" class="btn btn-ghost btn-small" data-dismiss="${m}">Not now</button>` : '';
    const close = msg.action ? '' : `<button type="button" class="notice-dismiss" data-dismiss="${m}" aria-label="Dismiss">×</button>`;
    return `<div class="notice notice-${msg.type}">${close}<p>${msg.html}</p>${action}</div>`;
  }).join('');
}

$('#messages').addEventListener('click', (e) => {
  const dismiss = e.target.closest('[data-dismiss]')?.dataset.dismiss;
  const action = e.target.closest('[data-action]')?.dataset.action;
  if (dismiss) {
    state.messages = state.messages.filter((m) => m !== dismiss);
  }
  if (action === 'gentle') {
    const avg = sevenDayAverage(state.log);
    state.profile.pace = 'gentle';
    state.plan = { mode: 'loss', basisWeightKg: round1(avg), rangeStatus: 'in', adjustKcal: 0 };
    state.messages = state.messages.filter((m) => m !== 'aboveRange');
  }
  if (action === 'add150') {
    state.plan.adjustKcal = Math.min((state.plan.adjustKcal || 0) + 150, 450);
    state.messages = state.messages.filter((m) => m !== 'belowRange');
  }
  if (dismiss || action) {
    save();
    renderDashboard();
  }
});

function renderStats() {
  const unit = state.units.weight;
  const avg = sevenDayAverage(state.log);
  const first = state.log[0]?.kg;
  const trend = weeklyTrend(state.log);
  const goal = state.profile.goalWeightKg;
  const signed = (kg) => `${kg > 0 ? '+' : kg < 0 ? '−' : ''}${formatWeight(Math.abs(kg), unit)}`;

  const items = [
    ['Current (7-day avg)', avg === null ? '–' : formatWeight(avg, unit)],
    ['Since you started', avg === null ? '–' : signed(avg - first)],
    state.plan.mode === 'loss'
      ? ['To your goal', avg === null ? '–' : formatWeight(Math.max(0, avg - goal), unit)]
      : ['Healthy range', `${round1(fromKg(goal - MAINTENANCE_RANGE_KG, unit))}–${formatWeight(goal + MAINTENANCE_RANGE_KG, unit)}`],
    ['This week', trend === null ? 'Not enough data' : signed(trend)],
  ];
  $('#stats').innerHTML = items.map(([name, val]) => `<div><span class="stat-val">${val}</span><span class="stat-name">${name}</span></div>`).join('');
}

function renderChart() {
  const svg = $('#chart');
  const unit = state.units.weight;
  const W = Math.max(svg.clientWidth || 600, 280);
  const H = 240;
  const pad = { l: 44, r: 12, t: 12, b: 28 };
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  const log = state.log;
  const goal = state.profile.goalWeightKg;
  const maintenance = state.plan.mode === 'maintenance';

  $('#legend-goal').className = `lg ${maintenance ? 'lg-band' : 'lg-goal'}`;
  $('#legend-goal-text').textContent = maintenance ? 'Healthy range' : 'Goal';

  if (!log.length) {
    svg.innerHTML = `<text class="chart-empty" x="${W / 2}" y="${H / 2}">Log your first weigh-in to see your chart</text>`;
    return;
  }

  const startDate = log[0].date;
  const span = Math.max(daysBetween(startDate, log.at(-1).date), 6);
  const values = log.map((e) => e.kg);
  const lo = Math.min(...values, maintenance ? goal - MAINTENANCE_RANGE_KG : goal) - 1;
  const hi = Math.max(...values, maintenance ? goal + MAINTENANCE_RANGE_KG : goal) + 1;

  const x = (iso) => pad.l + (daysBetween(startDate, iso) / span) * (W - pad.l - pad.r);
  const y = (kg) => pad.t + ((hi - kg) / (hi - lo)) * (H - pad.t - pad.b);

  let out = '';

  // Horizontal grid lines with labels in the user's unit.
  const loU = fromKg(lo, unit);
  const hiU = fromKg(hi, unit);
  const rawStep = (hiU - loU) / 4;
  const step = [0.5, 1, 2, 5, 10, 20, 50].find((s) => s >= rawStep) || 50;
  for (let v = Math.ceil(loU / step) * step; v <= hiU; v += step) {
    const yy = y(toKg(v, unit));
    out += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${yy}" y2="${yy}" stroke="#e1e8e4" />`;
    out += `<text x="${pad.l - 6}" y="${yy + 4}" text-anchor="end">${round1(v)}</text>`;
  }

  // Goal line (weight loss) or healthy band (maintenance).
  if (maintenance) {
    const top = y(goal + MAINTENANCE_RANGE_KG);
    out += `<rect x="${pad.l}" y="${top}" width="${W - pad.l - pad.r}" height="${y(goal - MAINTENANCE_RANGE_KG) - top}" fill="#e3f3ea" stroke="#bfe3cd" />`;
  } else {
    out += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(goal)}" y2="${y(goal)}" stroke="#e09a1a" stroke-width="2" stroke-dasharray="6 5" />`;
  }

  // Date labels: first, middle, last.
  const endDate = log.at(-1).date;
  const labelDates = [...new Set([startDate, log[Math.floor(log.length / 2)].date, endDate])];
  labelDates.forEach((d, i) => {
    const anchor = i === 0 ? 'start' : d === endDate ? 'end' : 'middle';
    out += `<text x="${x(d)}" y="${H - 8}" text-anchor="${anchor}">${fmtDate(d)}</text>`;
  });

  // Weigh-in dots and the 7-day average line.
  log.forEach((e) => {
    out += `<circle cx="${x(e.date)}" cy="${y(e.kg)}" r="3.5" fill="#9bb5a7"><title>${fmtDate(e.date)}: ${formatWeight(e.kg, unit)}</title></circle>`;
  });
  const trend = trendSeries(log);
  if (trend.length > 1) {
    const d = trend.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.kg).toFixed(1)}`).join(' ');
    out += `<path d="${d}" fill="none" stroke="#238556" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" />`;
  }

  svg.innerHTML = out;
}

function renderHistory() {
  const unit = state.units.weight;
  const items = [...state.log].reverse().slice(0, 30);
  $('#history').innerHTML = items.length
    ? items.map((e) => `<li><span>${fmtDate(e.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span><span><strong>${formatWeight(e.kg, unit)}</strong> <button type="button" class="del" data-date="${e.date}" aria-label="Delete weigh-in from ${fmtDate(e.date)}">Delete</button></span></li>`).join('')
    : '<li class="empty">No weigh-ins yet.</li>';
}

$('#history').addEventListener('click', (e) => {
  const date = e.target.closest('[data-date]')?.dataset.date;
  if (!date) return;
  state.log = state.log.filter((entry) => entry.date !== date);
  save();
  renderDashboard();
});

function renderDashboard() {
  const p = currentPlan();
  const unit = state.units.weight;

  $('#mode-badge').textContent = p.mode === 'maintenance'
    ? 'Maintenance mode 🌿'
    : `Weight-loss plan · ${PACES[state.profile.pace].label} pace`;
  $('#t-kcal').textContent = fmtInt(p.targetKcal);
  $('#t-protein').textContent = `${p.proteinG} g`;
  $('#t-carbs').textContent = `${p.carbsG} g`;
  $('#t-fat').textContent = `${p.fatG} g`;
  $('#t-fiber').textContent = `${p.fiberG} g`;
  $('#plan-notes').innerHTML = planNotes(p);
  $('#explain-body').innerHTML = explainBody(p);

  $$('#topbar-units [data-unit]').forEach((b) => b.classList.toggle('active', b.dataset.unit === unit));
  setWeightLabels(unit);
  $('#btn-maintain').hidden = p.mode === 'maintenance';

  renderMessages();
  meals.renderReminder();
  renderStats();
  renderChart();
  renderHistory();
  personal.renderLog();
}

function openDashboard() {
  editing = false;
  meals.recheckPlan(); // S-6: preferences may have just changed
  const logForm = $('#form-log');
  logForm.date.value = todayISO();
  logForm.date.max = todayISO();
  show('screen-dashboard');
  renderDashboard();
}

// ---------- Tabs: Today, Meals, Week, Groceries ----------

const meals = initMeals({
  state: () => state, save, plan: () => currentPlan(), openTab,
  onMeals: () => personal.renderMyRecipes(), onProgress: () => personal.checkMilestones(),
});
const personal = initPersonal({ state: () => state, save, plan: () => currentPlan(), show, openTab }, meals);
const chat = initChat({ state: () => state, save, plan: () => currentPlan() }, meals);

function openTab(name) {
  if (name === 'today') return openDashboard();
  show(TABS[name]);
  if (name === 'meals') meals.renderMeals();
  if (name === 'chat') chat.render();
  if (name === 'week') meals.renderWeek();
  if (name === 'groceries') meals.renderGroceries();
}

document.addEventListener('click', (e) => {
  const tab = e.target.closest('[data-tab]')?.dataset.tab;
  if (tab) openTab(tab);
});

// Log a weigh-in.
$('#form-log').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  const unit = state.units.weight;
  const kg = toKg(num(f.weight.value), unit);
  const date = f.date.value;
  if (!date || date > todayISO()) return showError('#log-error', 'Please choose today or an earlier date.');
  if (Number.isNaN(kg) || kg < 35 || kg > 300) {
    return showError('#log-error', `Please enter a weight between ${formatWeight(35, unit)} and ${formatWeight(300, unit)}.`);
  }
  showError('#log-error', '');

  const before = currentPlan();
  state.log = upsertEntry(state.log, date, round1(kg));
  const result = evaluateProgress({
    log: state.log,
    goalWeightKg: state.profile.goalWeightKg,
    plan: state.plan,
    currentTargetKcal: before.targetKcal,
  });
  state.plan = result.plan;
  result.events.forEach(addMessage);
  save();

  f.weight.value = '';
  renderDashboard();
  if (result.events.includes('goalReached')) $('#celebrate').showModal();
  personal.checkMilestones();
});

// Quick unit switch in the top bar.
$$('#topbar-units [data-unit]').forEach((b) => b.addEventListener('click', () => {
  state.units.weight = b.dataset.unit;
  save();
  renderDashboard();
}));

// ---------- Settings ----------

$('#btn-edit-profile').addEventListener('click', () => { editing = true; openProfile(); });
$('#btn-edit-prefs').addEventListener('click', () => { editing = true; openPrefs(); });
$('#btn-edit-safety').addEventListener('click', () => { editing = true; openSafety(); });

$('#btn-maintain').addEventListener('click', () => {
  const avg = sevenDayAverage(state.log) ?? latestWeightKg();
  const before = currentPlan();
  state.profile.goalWeightKg = round1(avg);
  state.plan = {
    mode: 'maintenance',
    maintenanceStart: todayISO(),
    rampFromKcal: before.targetKcal,
    adjustKcal: 0,
    rangeStatus: 'in',
  };
  addMessage('switchedToMaintenance');
  save();
  renderDashboard();
  window.scrollTo(0, 0);
});

$('#btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `fit-mentor-data-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

$('#btn-delete').addEventListener('click', () => {
  const ok = window.confirm('Delete all your Fit Mentor data from this browser? This includes your profile, every weigh-in, your meal plan, recipes and food log, and it cannot be undone. Tip: use "Export my data" first if you want a copy.');
  if (!ok) return;
  localStorage.removeItem(STORAGE_KEY);
  window.location.reload();
});

// Redraw the chart when the window size changes.
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!$('#screen-dashboard').hidden) renderChart();
  }, 150);
});

// ---------- Start ----------

function boot() {
  if (!state.acceptedDisclaimer) return show('screen-welcome');
  if (!state.onboarded || !state.profile || !state.plan) return openSafety();
  const body = latestWeightKg() ? { weightKg: latestWeightKg(), heightCm: state.profile.heightCm } : null;
  const eligibility = checkEligibility(state.safety, body);
  if (!eligibility.eligible) return showBlocked(eligibility.blockers);
  openDashboard();
}

chat.detect();
boot();
