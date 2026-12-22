// Fit Mentor: makes a calendar file (.ics) for Google, Apple and Outlook calendars. Pure functions.
//
// PRIVACY: calendars are often shared at work, so events never mention weight, goals, targets or
// health. Events are marked private and "free", and they don't block the user's time.
import { INGREDIENTS } from './foods.js';
import { SLOTS, SLOT_LABELS, recipeById, groceryList, stillNeeded } from './planner.js';
import { addDays } from './calc.js';

export const DEFAULT_TIMES = { breakfast: '08:00', lunch: '13:00', dinner: '19:00', snack: '16:00', shopping: '18:00' };
export const validTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t ?? '');

const escapeText = (s) => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const stamp = (date, time) => `${date.replaceAll('-', '')}T${time.replace(':', '')}00`;

function plus30(date, time) {
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + 30;
  const pad = (n) => String(n).padStart(2, '0');
  return stamp(total >= 1440 ? addDays(date, 1) : date, `${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}`);
}

// The calendar format allows at most 75 bytes per line; longer lines continue after a space.
function fold(line) {
  const encoder = new TextEncoder();
  const out = [];
  let current = '';
  let bytes = 0;
  for (const c of line) {
    const size = encoder.encode(c).length;
    if (bytes + size > 74) { out.push(current); current = ' '; bytes = 1; }
    current += c;
    bytes += size;
  }
  out.push(current);
  return out.join('\r\n');
}

const names = (items) => items.map((it) => it.name.toLowerCase()).join(', ');

// One reminder the evening before each day that needs something new, for items not bought yet.
export function shoppingReminders(week, { fridge = [], ticks = {}, today, now = '00:00', time = DEFAULT_TIMES.shopping }) {
  const need = stillNeeded(groceryList(week, { fridge, from: today }), ticks);
  const byDay = {};
  for (const it of need) (byDay[it.firstDate] ??= []).push(it);
  return Object.entries(byDay).sort(([a], [b]) => a.localeCompare(b)).flatMap(([neededOn, items]) => {
    const main = items.filter((i) => i.section !== 'pantry');
    if (!main.length) return [];
    let date = addDays(neededOn, -1);
    if (date < today) date = today;
    // Food needed today can't wait for this evening. The same goes if this evening's time has passed.
    const at = neededOn === today || (date === today && time <= now) ? soon(now) : time;
    return at ? [{ date, time: at, neededOn, items }] : [];
  });
}

function soon(now) {
  const [h, m] = now.split(':').map(Number);
  const t = h * 60 + m + 30;
  return t < 1440 ? `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` : null;
}

export function buildCalendar({ week, times = {}, meals = true, shopping = true, fridge = [], ticks = {}, today, now, stampUtc, fmtDay = (d) => d }) {
  const at = { ...DEFAULT_TIMES };
  for (const k of Object.keys(at)) if (validTime(times[k])) at[k] = times[k];
  const events = [];
  // The same meal slot always gets the same id, so importing again can update it instead of adding a copy.
  const event = (uid, date, time, title, notes, alarmMinutes) => events.push([
    'BEGIN:VEVENT', `UID:${uid}@meal-mentor`, /* old name on purpose: keeps re-imported events from duplicating */ `DTSTAMP:${stampUtc}`, `DTSTART:${stamp(date, time)}`, `DTEND:${plus30(date, time)}`,
    `SUMMARY:${escapeText(title)}`, `DESCRIPTION:${escapeText(notes)}`, 'CLASS:PRIVATE', 'TRANSP:TRANSPARENT',
    ...(alarmMinutes === null ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(title)}`, `TRIGGER:-PT${alarmMinutes}M`, 'END:VALARM']),
    'END:VEVENT',
  ]);

  if (meals) {
    week.days.forEach((day, i) => {
      const date = addDays(week.start, i);
      if (date < today) return;
      for (const slot of SLOTS) {
        const recipe = day[slot] && recipeById(day[slot].id);
        if (!recipe) continue;
        const list = Object.entries(recipe.items).map(([id, g]) => `- ${INGREDIENTS[id].name}: ${Math.max(1, Math.round(g * day[slot].scale))} g`).join('\n');
        const steps = recipe.steps.map((s, k) => `${k + 1}. ${s}`).join('\n');
        event(`${date}-${slot}`, date, at[slot], `${recipe.emoji} ${SLOT_LABELS[slot]}: ${recipe.name}`, `${recipe.minutes} min\n\n${list}\n\n${steps}`, null);
      }
    });
  }
  if (shopping) {
    for (const r of shoppingReminders(week, { fridge, ticks, today, now, time: at.shopping })) {
      const main = r.items.filter((i) => i.section !== 'pantry');
      const title = `🛒 Buy ${names(main.slice(0, 4))}${main.length > 4 ? ` + ${main.length - 4} more` : ''}`;
      const freeze = main.filter((i) => i.perishable && i.lastDate > addDays(r.date, 2));
      const tip = freeze.length ? `\n\nFreeze any ${names(freeze)} you won't cook within 1 to 2 days.` : '';
      event(`${r.neededOn}-shopping`, r.date, r.time, title, `Needed by ${fmtDay(r.neededOn)}:\n${r.items.map((i) => `- ${i.name}: ${i.amount}`).join('\n')}${tip}`, 0);
    }
  }
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fit Mentor//Meal plan//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Fit Mentor', ...events.flat(), 'END:VCALENDAR'];
  return { text: `${lines.map(fold).join('\r\n')}\r\n`, count: events.length };
}
