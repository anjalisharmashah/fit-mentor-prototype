// Automated tests for the nutrition math and safety rules.
// Run them with:  node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bmr, tdee, computePlan, checkEligibility, validateGoal, macroSplit, fiberTarget,
  kgToLb, lbToKg, ftInToCm, cmToFtIn, formatWeight, minHealthyWeightKg,
  upsertEntry, sevenDayAverage, weeklyTrend, hasSuddenDrop, evaluateProgress, addDays, daysBetween,
} from '../js/calc.js';

const priya = {
  sex: 'female', age: 29, heightCm: 165, weightKg: 72, goalWeightKg: 64,
  activity: 'light', pace: 'standard', conditions: [],
};

// ---------- Units ----------

test('kg and lb convert both ways without drift', () => {
  assert.equal(Math.round(kgToLb(100) * 100) / 100, 220.46);
  assert.ok(Math.abs(lbToKg(kgToLb(72.4)) - 72.4) < 1e-9);
  assert.equal(formatWeight(72.4, 'lb'), '159.6 lb');
});

test('feet/inches convert to cm and back', () => {
  assert.ok(Math.abs(ftInToCm(5, 5) - 165.1) < 0.01);
  assert.deepEqual(cmToFtIn(165), { ft: 5, inch: 5 });
  assert.deepEqual(cmToFtIn(182.8), { ft: 6, inch: 0 }); // 71.97 in rounds up to 6 ft 0, not 5 ft 12
});

// ---------- Formulas ----------

test('BMR matches Mifflin-St Jeor', () => {
  assert.equal(bmr({ sex: 'female', weightKg: 72, heightCm: 165, age: 29 }), 1445.25);
  assert.equal(bmr({ sex: 'male', weightKg: 80, heightCm: 180, age: 30 }), 1780);
});

test('TDEE multiplies BMR by the activity factor', () => {
  assert.equal(tdee(1000, 'sedentary'), 1200);
  assert.equal(tdee(1000, 'very'), 1725);
});

test('fiber is 14 g per 1000 kcal, never below 25 g', () => {
  assert.equal(fiberTarget(1200), 25);
  assert.equal(fiberTarget(2000), 28);
});

test('macros add up to the calorie target', () => {
  const m = macroSplit(1600, 100);
  const kcal = m.proteinG * 4 + m.fatG * 9 + m.carbsG * 4;
  assert.ok(Math.abs(kcal - 1600) < 15);
});

test('protein is capped at 35% of calories', () => {
  const m = macroSplit(1500, 200);
  assert.ok(m.proteinG * 4 <= 0.35 * 1500 + 2);
});

// ---------- The plan ----------

test("Priya's standard plan gives a sensible deficit and goal date", () => {
  const p = computePlan(priya, '2027-01-01');
  assert.equal(p.tdee, 1987);
  assert.equal(p.targetKcal, 1490);
  assert.equal(p.deficit, 497);
  assert.equal(p.proteinG, 102); // 1.6 g × 64 kg goal weight
  assert.ok(p.goalDate > '2027-05-01' && p.goalDate < '2027-07-01');
});

test('S-1: calories never go below 1200 for women', () => {
  const small = { ...priya, age: 60, heightCm: 150, weightKg: 58, goalWeightKg: 52, activity: 'sedentary' };
  const p = computePlan(small, '2027-01-01');
  assert.ok(p.targetKcal >= 1200);
  assert.ok(p.flags.includes('floorApplied') || p.flags.includes('noSafeDeficit'));
});

test('S-1: calories never go below 1500 for men', () => {
  const man = { ...priya, sex: 'male', heightCm: 160, weightKg: 62, goalWeightKg: 58, age: 65, activity: 'sedentary' };
  assert.ok(computePlan(man, '2027-01-01').targetKcal >= 1500);
});

test('S-1: when the floor leaves no real deficit, no goal date is promised', () => {
  const tiny = { ...priya, age: 70, heightCm: 148, weightKg: 52, goalWeightKg: 45, activity: 'sedentary' };
  const p = computePlan(tiny, '2027-01-01');
  assert.ok(p.flags.includes('noSafeDeficit'));
  assert.equal(p.goalDate, null);
});

test('S-2: weekly loss never exceeds 1% of body weight', () => {
  for (const weightKg of [45, 50, 60, 80, 120]) {
    const p = computePlan({ ...priya, weightKg, goalWeightKg: 44, heightCm: 150, activity: 'very' }, '2027-01-01');
    assert.ok(p.weeklyLossKg <= Math.min(0.01 * weightKg, 1) + 1e-9, `weight ${weightKg}`);
  }
});

test('S-5: kidney disease lowers protein to standard guidance', () => {
  const p = computePlan({ ...priya, conditions: ['kidney'] }, '2027-01-01');
  assert.equal(p.proteinPerKg, 0.8);
  assert.equal(p.proteinG, 51);
});

test('maintenance mode has no deficit and ramps up over 2 weeks', () => {
  const base = { ...priya, weightKg: 64, mode: 'maintenance', maintenanceStart: '2027-01-01', rampFromKcal: 1400 };
  const full = computePlan({ ...base, rampFromKcal: undefined }, '2027-01-01');
  const day1 = computePlan(base, '2027-01-01');
  const day8 = computePlan(base, '2027-01-08');
  const day15 = computePlan(base, '2027-01-15');
  assert.ok(day1.targetKcal < day8.targetKcal && day8.targetKcal < day15.targetKcal);
  assert.equal(day15.targetKcal, full.targetKcal);
  assert.equal(day15.deficit, 0);
  assert.equal(day15.goalDate, null);
});

// ---------- Eligibility ----------

test('S-4: under-18s and pregnant users get no plan', () => {
  assert.deepEqual(checkEligibility({ age: 17, pregnant: false }).blockers, ['under18']);
  assert.deepEqual(checkEligibility({ age: 30, pregnant: true }).blockers, ['pregnant']);
});

test('S-5: eating-disorder history blocks the plan; other conditions only warn', () => {
  assert.equal(checkEligibility({ age: 30, conditions: ['eatingDisorder'] }).eligible, false);
  const r = checkEligibility({ age: 30, conditions: ['diabetes', 'heart'] });
  assert.equal(r.eligible, true);
  assert.deepEqual(r.warnings, ['diabetes', 'heart']);
});

test('S-3: users with BMI under 18.5 cannot start a plan', () => {
  const r = checkEligibility({ age: 30 }, { weightKg: 48, heightCm: 165 });
  assert.deepEqual(r.blockers, ['underweight']);
});

test('S-3: goal weight cannot be below BMI 18.5', () => {
  const min = minHealthyWeightKg(165); // about 50.4 kg
  assert.equal(validateGoal({ weightKg: 70, goalWeightKg: min - 0.5, heightCm: 165 }), 'goalBelowHealthy');
  assert.equal(validateGoal({ weightKg: 70, goalWeightKg: min + 0.5, heightCm: 165 }), null);
  assert.equal(validateGoal({ weightKg: 70, goalWeightKg: 70, heightCm: 165 }), 'goalNotBelowCurrent');
});

// ---------- Weight log ----------

test('one entry per day: a new entry replaces the old one, and the log stays sorted', () => {
  let log = upsertEntry([], '2027-01-03', 70);
  log = upsertEntry(log, '2027-01-01', 71);
  log = upsertEntry(log, '2027-01-03', 69.5);
  assert.deepEqual(log, [{ date: '2027-01-01', kg: 71 }, { date: '2027-01-03', kg: 69.5 }]);
});

test('7-day average and weekly trend', () => {
  const log = [
    { date: '2027-01-01', kg: 72 }, { date: '2027-01-04', kg: 71.6 },
    { date: '2027-01-08', kg: 71.2 }, { date: '2027-01-11', kg: 70.8 },
  ];
  assert.equal(sevenDayAverage(log), 71);
  assert.ok(Math.abs(weeklyTrend(log) - -0.8) < 1e-9);
});

test('S-8: a drop of more than 2 kg in a week is noticed', () => {
  assert.equal(hasSuddenDrop([{ date: '2027-01-01', kg: 70 }, { date: '2027-01-06', kg: 67.5 }]), true);
  assert.equal(hasSuddenDrop([{ date: '2027-01-01', kg: 70 }, { date: '2027-01-06', kg: 68.5 }]), false);
  assert.equal(hasSuddenDrop([{ date: '2027-01-01', kg: 70 }, { date: '2027-01-20', kg: 67 }]), false);
});

test('S-10: reaching the goal switches to maintenance mode', () => {
  const plan = { mode: 'loss', basisWeightKg: 66 };
  const log = [{ date: '2027-03-01', kg: 64.2 }, { date: '2027-03-04', kg: 63.8 }];
  const r = evaluateProgress({ log, goalWeightKg: 64, plan, currentTargetKcal: 1500 }, '2027-03-04');
  assert.deepEqual(r.events, ['goalReached']);
  assert.equal(r.plan.mode, 'maintenance');
  assert.equal(r.plan.rampFromKcal, 1500);
});

test('targets are recalculated after every 5 kg lost', () => {
  const plan = { mode: 'loss', basisWeightKg: 80 };
  const r = evaluateProgress({ log: [{ date: '2027-03-01', kg: 74.9 }], goalWeightKg: 65, plan }, '2027-03-01');
  assert.deepEqual(r.events, ['recalculated']);
  assert.equal(r.plan.basisWeightKg, 74.9);
});

test('maintenance range messages appear once, when the status changes', () => {
  const plan = { mode: 'maintenance', rangeStatus: 'in' };
  const above = evaluateProgress({ log: [{ date: '2027-05-01', kg: 66.5 }], goalWeightKg: 64, plan }, '2027-05-01');
  assert.deepEqual(above.events, ['aboveRange']);
  const again = evaluateProgress({ log: [{ date: '2027-05-02', kg: 66.6 }], goalWeightKg: 64, plan: above.plan }, '2027-05-02');
  assert.deepEqual(again.events, []);
  const below = evaluateProgress({ log: [{ date: '2027-05-03', kg: 61.5 }], goalWeightKg: 64, plan }, '2027-05-03');
  assert.deepEqual(below.events, ['belowRange']);
});

test('date helpers', () => {
  assert.equal(addDays('2027-02-27', 3), '2027-03-02');
  assert.equal(daysBetween('2026-12-30', '2027-01-02'), 3);
});
