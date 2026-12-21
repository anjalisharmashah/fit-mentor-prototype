// Meal Mentor: nutrition math and safety rules.
// Everything in this file is a "pure function": numbers go in, numbers come out.
// Nothing here touches the screen or saved data, so it can be tested automatically.
// Rule numbers (S-1, S-2, ...) refer to the safety section of the PRD.

// ---------- Constants ----------

export const ACTIVITY_LEVELS = {
  sedentary: { factor: 1.2, label: 'Sedentary', hint: 'Desk job, little or no exercise' },
  light: { factor: 1.375, label: 'Lightly active', hint: '1–3 workouts a week' },
  moderate: { factor: 1.55, label: 'Moderately active', hint: '3–5 workouts a week' },
  very: { factor: 1.725, label: 'Very active', hint: '6–7 workouts a week' },
};

export const PACES = {
  gentle: { deficit: 300, label: 'Gentle', hint: 'About 0.3 kg (0.7 lb) a week' },
  standard: { deficit: 500, label: 'Standard', hint: 'About 0.5 kg (1.1 lb) a week' },
};

export const KCAL_PER_KG = 7700; // energy in about 1 kg of body fat
export const CALORIE_FLOOR = { female: 1200, male: 1500 }; // S-1
export const MIN_BMI = 18.5; // S-3
export const MAINTENANCE_RANGE_KG = 2; // healthy range around the goal (7.4)
export const SUDDEN_DROP_KG = 2; // S-8
export const RECALC_EVERY_KG = 5; // 7.3
export const MIN_ADULT_AGE = 18; // S-4

const LB_PER_KG = 2.20462262;
const CM_PER_IN = 2.54;

// ---------- Units ----------

export const kgToLb = (kg) => kg * LB_PER_KG;
export const lbToKg = (lb) => lb / LB_PER_KG;
export const toKg = (value, unit) => (unit === 'lb' ? lbToKg(value) : value);
export const fromKg = (kg, unit) => (unit === 'lb' ? kgToLb(kg) : kg);
export const round1 = (n) => Math.round(n * 10) / 10;

export function formatWeight(kg, unit) {
  return `${round1(fromKg(kg, unit)).toFixed(1)} ${unit}`;
}

export const ftInToCm = (ft, inch) => (ft * 12 + inch) * CM_PER_IN;

export function cmToFtIn(cm) {
  const totalIn = cm / CM_PER_IN;
  let ft = Math.floor(totalIn / 12);
  let inch = Math.round(totalIn - ft * 12);
  if (inch === 12) {
    ft += 1;
    inch = 0;
  }
  return { ft, inch };
}

// ---------- Body formulas ----------

/** Calories burned at rest (Mifflin-St Jeor). */
export function bmr({ sex, weightKg, heightCm, age }) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

/** Calories burned in a full day, including activity. */
export function tdee(bmrValue, activity) {
  return bmrValue * ACTIVITY_LEVELS[activity].factor;
}

export function bmi(weightKg, heightCm) {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

/** Lowest goal weight allowed for this height (S-3). */
export function minHealthyWeightKg(heightCm) {
  const m = heightCm / 100;
  return MIN_BMI * m * m;
}

/** Daily calories never go below this number (S-1). */
export function calorieFloor(sex, bmrValue) {
  return Math.max(CALORIE_FLOOR[sex], bmrValue);
}

/** Planned loss is capped at 1% of body weight or 1 kg a week, whichever is lower (S-2). */
export function maxWeeklyLossKg(weightKg) {
  return Math.min(0.01 * weightKg, 1);
}

export function fiberTarget(kcal) {
  return Math.max(25, Math.round((14 * kcal) / 1000));
}

/**
 * Splits calories into protein, fat and carbs.
 * Protein is capped at 35% of calories so the other nutrients keep enough room.
 * Fat starts at 30% and drops to 20% (never lower) only if carbs would fall under 100 g.
 */
export function macroSplit(kcal, proteinTargetG) {
  const proteinG = Math.min(proteinTargetG, (0.35 * kcal) / 4);
  let fatG = (0.3 * kcal) / 9;
  let carbsG = (kcal - proteinG * 4 - fatG * 9) / 4;
  if (carbsG < 100) {
    fatG = (0.2 * kcal) / 9;
    carbsG = (kcal - proteinG * 4 - fatG * 9) / 4;
  }
  return {
    proteinG: Math.round(proteinG),
    fatG: Math.round(fatG),
    carbsG: Math.max(0, Math.round(carbsG)),
  };
}

// ---------- Dates ----------

/** Today's date as YYYY-MM-DD in the user's own time zone. */
export function todayISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const dayNumber = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
};

export const daysBetween = (fromISO, toISO) => dayNumber(toISO) - dayNumber(fromISO);

export function addDays(iso, days) {
  const date = new Date((dayNumber(iso) + days) * 86400000);
  return date.toISOString().slice(0, 10);
}

// ---------- Safety checks ----------

/**
 * Decides whether a weight-loss plan is safe to offer.
 * Blockers stop the plan entirely; warnings are shown next to it.
 */
export function checkEligibility({ age, pregnant, conditions = [] }, body = null) {
  const blockers = [];
  const warnings = [];

  if (age < MIN_ADULT_AGE) blockers.push('under18'); // S-4
  if (pregnant) blockers.push('pregnant'); // S-4
  if (conditions.includes('eatingDisorder')) blockers.push('eatingDisorder'); // S-5 (stricter: see decision log)
  if (body && bmi(body.weightKg, body.heightCm) < MIN_BMI) blockers.push('underweight'); // S-3

  if (conditions.includes('diabetes')) warnings.push('diabetes'); // S-5
  if (conditions.includes('heart')) warnings.push('heart'); // S-5
  if (conditions.includes('kidney')) warnings.push('kidney'); // S-5

  return { eligible: blockers.length === 0, blockers, warnings };
}

/** Checks the goal weight. Returns an error code, or null if the goal is fine. */
export function validateGoal({ weightKg, goalWeightKg, heightCm }) {
  if (goalWeightKg < minHealthyWeightKg(heightCm)) return 'goalBelowHealthy'; // S-3
  if (goalWeightKg >= weightKg) return 'goalNotBelowCurrent';
  return null;
}

// ---------- The plan ----------

/**
 * Works out daily targets.
 *
 * input: { sex, age, heightCm, weightKg, goalWeightKg, activity, pace, conditions,
 *          mode: 'loss' | 'maintenance', maintenanceStart, rampFromKcal, adjustKcal }
 */
export function computePlan(input, today = todayISO()) {
  const { sex, age, heightCm, weightKg, goalWeightKg, activity, pace = 'gentle', conditions = [] } = input;
  const mode = input.mode || 'loss';
  const flags = [];

  const bmrValue = bmr({ sex, weightKg, heightCm, age });
  const tdeeValue = tdee(bmrValue, activity);
  const floor = calorieFloor(sex, bmrValue);

  let targetKcal;
  let deficit = 0;
  let weeklyLossKg = 0;
  let goalDate = null;

  if (mode === 'maintenance') {
    // 7.4: no deficit; rise gradually from the old target to TDEE over 2 weeks.
    targetKcal = tdeeValue;
    if (input.maintenanceStart && input.rampFromKcal && input.rampFromKcal < tdeeValue) {
      const days = daysBetween(input.maintenanceStart, today);
      const step = days >= 14 ? 1 : days >= 7 ? 2 / 3 : 1 / 3;
      targetKcal = input.rampFromKcal + (tdeeValue - input.rampFromKcal) * step;
      if (step < 1) flags.push('maintenanceRamp');
    }
    targetKcal += input.adjustKcal || 0;
    targetKcal = Math.max(targetKcal, CALORIE_FLOOR[sex]); // S-1
  } else {
    const paceDeficit = PACES[pace].deficit;
    const cappedDeficit = (maxWeeklyLossKg(weightKg) * KCAL_PER_KG) / 7; // S-2
    const plannedDeficit = Math.min(paceDeficit, cappedDeficit);
    if (cappedDeficit < paceDeficit) flags.push('paceCapped');

    targetKcal = tdeeValue - plannedDeficit;
    if (targetKcal < floor) {
      targetKcal = floor; // S-1
      flags.push('floorApplied');
    }

    deficit = tdeeValue - targetKcal;
    if (deficit < 100) {
      flags.push('noSafeDeficit');
    } else {
      weeklyLossKg = (deficit * 7) / KCAL_PER_KG;
      const weeks = Math.max(0, weightKg - goalWeightKg) / weeklyLossKg;
      goalDate = addDays(today, Math.ceil(weeks * 7));
    }
  }

  targetKcal = Math.round(targetKcal / 10) * 10;

  // S-5: high protein can be harmful with kidney disease, so use standard guidance instead.
  const kidney = conditions.includes('kidney');
  const proteinPerKg = kidney ? 0.8 : 1.6;
  const macros = macroSplit(targetKcal, proteinPerKg * goalWeightKg);

  return {
    mode,
    bmr: Math.round(bmrValue),
    tdee: Math.round(tdeeValue),
    floor: Math.round(floor),
    targetKcal,
    // Shown to the user next to TDEE and the target, so it must match those rounded numbers.
    deficit: mode === 'loss' ? Math.max(0, Math.round(tdeeValue) - targetKcal) : 0,
    weeklyLossKg,
    goalDate,
    proteinPerKg,
    ...macros,
    fiberG: fiberTarget(targetKcal),
    flags,
  };
}

// ---------- Weight log ----------

/** Adds or replaces the entry for a date (one entry per day) and keeps the log sorted. */
export function upsertEntry(log, date, kg) {
  const others = log.filter((e) => e.date !== date);
  return [...others, { date, kg }].sort((a, b) => a.date.localeCompare(b.date));
}

const average = (entries) =>
  entries.length ? entries.reduce((sum, e) => sum + e.kg, 0) / entries.length : null;

/** Average of all entries in the 7 days ending on `endDate` (default: the latest entry). */
export function sevenDayAverage(log, endDate = log.at(-1)?.date) {
  if (!endDate) return null;
  return average(log.filter((e) => {
    const age = daysBetween(e.date, endDate);
    return age >= 0 && age < 7;
  }));
}

/** Change in the 7-day average compared with the week before. Negative means losing. */
export function weeklyTrend(log) {
  const end = log.at(-1)?.date;
  if (!end) return null;
  const thisWeek = sevenDayAverage(log, end);
  const lastWeek = sevenDayAverage(log, addDays(end, -7));
  return lastWeek === null ? null : thisWeek - lastWeek;
}

/** The 7-day average at each logged date, for drawing the trend line. */
export function trendSeries(log) {
  return log.map((e) => ({ date: e.date, kg: sevenDayAverage(log, e.date) }));
}

/** S-8: true if the latest weight is more than 2 kg below any weight from the previous 7 days. */
export function hasSuddenDrop(log) {
  const latest = log.at(-1);
  if (!latest) return false;
  const recent = log.filter((e) => {
    const age = daysBetween(e.date, latest.date);
    return age > 0 && age <= 7;
  });
  if (!recent.length) return false;
  return Math.max(...recent.map((e) => e.kg)) - latest.kg > SUDDEN_DROP_KG;
}

/**
 * Looks at the log after a new weigh-in and says what should happen next.
 * Returns events for the screen to show, plus the updated plan settings.
 */
export function evaluateProgress({ log, goalWeightKg, plan, currentTargetKcal }, today = todayISO()) {
  const events = [];
  const next = { ...plan };
  const avg = sevenDayAverage(log);
  if (avg === null) return { events, plan: next };

  if (hasSuddenDrop(log)) events.push('suddenDrop');

  if (plan.mode === 'loss') {
    if (avg <= goalWeightKg) {
      // S-10: goal reached, so switch to maintenance mode.
      next.mode = 'maintenance';
      next.maintenanceStart = today;
      next.rampFromKcal = currentTargetKcal;
      next.adjustKcal = 0;
      next.rangeStatus = 'in';
      events.push('goalReached');
    } else if (avg <= plan.basisWeightKg - RECALC_EVERY_KG) {
      next.basisWeightKg = round1(avg);
      events.push('recalculated');
    }
  } else {
    let status = 'in';
    if (avg > goalWeightKg + MAINTENANCE_RANGE_KG) status = 'above';
    if (avg < goalWeightKg - MAINTENANCE_RANGE_KG) status = 'below';
    if (status !== (plan.rangeStatus || 'in')) {
      if (status === 'above') events.push('aboveRange');
      if (status === 'below') events.push('belowRange');
    }
    next.rangeStatus = status;
  }

  return { events, plan: next };
}
