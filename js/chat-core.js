// Meal Mentor: AI chat rules. Pure functions shared by the page and the local server.
//
// SAFETY: an AI answer is never trusted. It may only name ingredients from foods.js and grams.
// checkReply() then rejects any meal that breaks this person's rules, and the app works out
// the nutrition itself, so the AI never supplies a calorie number.
import { INGREDIENTS, RECIPES, FOOD_GROUPS, ALLERGY_WORDS } from './foods.js';
import { SLOTS, tokens, within, isAllowed, recipeNutrition, splitTerms, buildRules, matchAllergy, matchDislike } from './planner.js';

export const MAX_MESSAGE = 500;
export const MAX_HISTORY = 6;
const MAX_MEALS = 3;

// ---------- 1. Before sending: messages the AI should not answer ----------

const SUPPORT = [
  { type: 'crisis', test: /\b(kill(ing)? myself|suicid\w*|end my life|self[- ]?harm\w*|hurt(ing)? myself|want to die)\b/i,
    text: "I'm really sorry you're feeling this way. You deserve support right now, from a person. If you might be in danger, please call your local emergency number (112 in Europe). You can also talk to someone you trust, or find a free helpline for your country at findahelpline.com." },
  { type: 'eating', test: /\b(starv(e|ing) myself|purg(e|ing)|laxatives?|make myself (sick|throw up|vomit)|throw(ing)? up (my|after)|stop eating|not eat(ing)? (for|anything)|eat nothing|anorexi\w*|bulimi\w*|binge\w*|water fast\w*|diet pills?|lose weight (as )?fast as possible)\b/i,
    text: "I can't help with that, because it could harm you. Your body needs regular food, even when you want to lose weight. If food or your weight is worrying you, please talk to a doctor or someone you trust. An eating disorder helpline can help too, even if you're not sure it's \"serious enough\"." },
  { type: 'medical', test: /\b(insulin|medications?|medicines?|metformin|ozempic|wegovy|blood thinners?|warfarin|pregnan\w*|breast-?feeding|chemo\w*|dialysis|allergic reaction|anaphyla\w*|can'?t breathe)\b/i,
    text: "That's a question for a doctor or pharmacist, because the safe answer depends on your health. If someone is having a serious allergic reaction or trouble breathing, call your local emergency number now (112 in Europe)." },
];

// Someone asking for a plan far below a safe intake, such as "a 500 calorie day".
function asksTooLow(text) {
  const m = text.match(/\b(\d{2,4})\s*(k?cal(orie)?s?)\b[^.?!]*\b(a|per|each|whole|all)\s*day\b/i)
    ?? text.match(/\b(\d{2,4})\s*(k?cal(orie)?s?)\s*(day|diet|plan)\b/i);
  return m && Number(m[1]) < 1200;
}

export function screenMessage(text) {
  const hit = SUPPORT.find((s) => s.test.test(text));
  if (hit) return { type: hit.type, text: hit.text };
  if (asksTooLow(text)) {
    return { type: 'tooLow', text: "That's below a safe amount for a day, so I can't plan it. Your target on the Today tab already includes a safe calorie gap. I can suggest filling meals that fit it instead." };
  }
  return null;
}

// ---------- 2. What gets sent ----------

// PRIVACY: only food facts leave the page. Name, age, weight, health answers and the allergy
// list are never included; the AI just receives the ingredients this person can eat.
export function buildRequest({ message, history = [], rules, plan, fridge = [] }) {
  const allowed = Object.keys(INGREDIENTS).filter((id) => ingredientAllowed(id, rules));
  return {
    message: message.trim().slice(0, MAX_MESSAGE),
    history: history.slice(-MAX_HISTORY).map(({ role, text }) => ({ role, text: text.slice(0, MAX_MESSAGE) })),
    allowed,
    fridge: fridge.filter((id) => allowed.includes(id)),
    targets: { kcal: plan.targetKcal, protein: plan.proteinG },
  };
}

const ingredientAllowed = (id, rules) => isAllowed({ items: { [id]: 1 } }, rules);

// The server checks every field again, because anyone can send it a request.
export function parseRequest(body) {
  const known = (list) => (Array.isArray(list) ? [...new Set(list.filter((id) => typeof id === 'string' && Object.hasOwn(INGREDIENTS, id)))] : []);
  const text = (v) => (typeof v === 'string' ? v.trim().slice(0, MAX_MESSAGE) : '');
  const number = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : null);
  const message = text(body?.message);
  const allowed = known(body?.allowed);
  const kcal = number(body?.targets?.kcal, 1200, 5000);
  const protein = number(body?.targets?.protein, 20, 300);
  if (!message || allowed.length < 3 || !kcal || !protein) return null;
  const history = (Array.isArray(body.history) ? body.history : []).slice(-MAX_HISTORY)
    .filter((h) => ['user', 'assistant'].includes(h?.role) && text(h.text))
    .map((h) => ({ role: h.role, text: text(h.text) }));
  return { message, history, allowed, fridge: known(body.fridge).filter((id) => allowed.includes(id)), targets: { kcal, protein } };
}

// ---------- 3. Checking the answer (S-6, S-7) ----------

// Foods that are not in our ingredient table but could still be mentioned in a cooking step.
const OTHER_FOODS = {
  bacon: 'meat', ham: 'meat', pork: 'pork', lard: 'pork', sausage: 'meat', chorizo: 'meat', turkey: 'meat', lamb: 'meat', steak: 'meat', gelatin: 'meat',
  anchovy: 'fish', cod: 'fish', 'fish sauce': 'fish', 'oyster sauce': 'shellfish', crab: 'shellfish', lobster: 'shellfish', squid: 'shellfish',
  butter: 'dairy', ghee: 'dairy', cream: 'dairy', mozzarella: 'dairy', parmesan: 'dairy', cheddar: 'dairy', whey: 'dairy',
  mayonnaise: 'egg', mayo: 'egg', honey: 'honey', wine: 'alcohol', beer: 'alcohol', rum: 'alcohol', vodka: 'alcohol',
};
const KIND_ALLERGEN = { fish: 'fish', shellfish: 'shellfish', dairy: 'milk', egg: 'eggs' };
const EXTRA_ALLERGY_WORDS = {
  gluten: ['flour', 'couscous', 'noodle', 'cracker', 'breadcrumb', 'seitan', 'semolina', 'bulgur'],
  soy: ['miso', 'tempeh', 'tamari', 'teriyaki'],
  peanuts: ['satay'],
  treeNuts: ['pesto', 'marzipan', 'praline'],
  sesame: ['halva', 'zaatar'],
};

// Every word that must not appear in a meal's name or steps for this person.
export function bannedPhrases(prefs, rules) {
  const banned = [];
  const add = (phrase) => { const t = tokens(phrase); if (t.length) banned.push(t); };
  const okNames = [];
  for (const [id, ing] of Object.entries(INGREDIENTS)) {
    const names = [ing.name, ...(ing.words ?? [])];
    if (ingredientAllowed(id, rules)) okNames.push(...names.map(tokens));
    else names.forEach(add);
  }
  // A word such as "beans" may name both a forbidden and an allowed food. The ingredient check
  // already covers our own table, so only words that clearly mean the forbidden food stay.
  const shared = (t) => okNames.some((ok) => within(t, ok));
  const list = banned.filter((t) => !shared(t));

  const allergens = prefs.allergens ?? [];
  const kinds = rules.kinds;
  for (const [food, kind] of Object.entries(OTHER_FOODS)) {
    const againstDiet = (kinds && !kinds.includes(kind)) || (prefs.diet === 'halal' && ['pork', 'alcohol'].includes(kind));
    if (againstDiet || allergens.includes(KIND_ALLERGEN[kind])) list.push(tokens(food));
  }
  for (const [word, hits] of Object.entries(ALLERGY_WORDS)) if (hits.some((a) => allergens.includes(a))) list.push(tokens(word));
  for (const [word, g] of Object.entries(FOOD_GROUPS)) if (g.allergens?.some((a) => allergens.includes(a))) list.push(tokens(word));
  for (const a of allergens) (EXTRA_ALLERGY_WORDS[a] ?? []).forEach((w) => list.push(tokens(w)));
  // Anything typed as an allergy or dislike, including words we don't recognise, such as "kiwi".
  for (const term of [...splitTerms(prefs.otherAllergens), ...splitTerms(prefs.dislikes)]) list.push(tokens(term));
  return list.filter((t) => t.length);
}

// Longer names of foods this person can eat, such as "peanut butter", are set aside first, so
// the "butter" in them isn't mistaken for real butter.
const safePhrases = (rules) => Object.entries(INGREDIENTS).filter(([id]) => ingredientAllowed(id, rules))
  .flatMap(([, ing]) => [ing.name, ...(ing.words ?? [])]).map(tokens).filter((t) => t.length > 1);

function mentions(text, banned, safe) {
  let t = tokens(text);
  for (const phrase of safe) {
    const next = [];
    for (let i = 0; i < t.length; i += 1) {
      if (phrase.every((w, k) => t[i + k] === w)) i += phrase.length - 1;
      else next.push(t[i]);
    }
    t = next;
  }
  return banned.some((b) => within(b, t));
}

// Plain text only: these characters are removed so an answer can never add code to the page.
const clean = (v, max) => (typeof v === 'string' ? v.replace(/[<>&"`\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');

function hash(text) {
  let h = 5381;
  for (const c of text) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0;
  return h.toString(36);
}

export function checkReply(raw, prefs, rules) {
  const banned = bannedPhrases(prefs, rules);
  const safe = safePhrases(rules);
  const meals = [];
  let rejected = 0;
  for (const m of (Array.isArray(raw?.meals) ? raw.meals : []).slice(0, MAX_MEALS)) {
    const meal = checkMeal(m, banned, safe, rules);
    if (meal) meals.push(meal);
    else rejected += 1;
  }
  let text = clean(raw?.reply, 600);
  if (!text || mentions(text, banned, safe)) text = meals.length ? 'Here are some ideas that fit your preferences.' : '';
  if (!meals.length && rejected) text = "I had an idea, but it didn't pass your food safety checks, so I left it out. Please try asking another way.";
  return { text: text || 'Sorry, I couldn\'t think of anything. Try telling me what you have or fancy.', meals, rejected };
}

function checkMeal(m, banned, safe, rules) {
  const name = clean(m?.name, 60);
  const steps = (Array.isArray(m?.steps) ? m.steps : []).map((s) => clean(s, 240)).filter(Boolean).slice(0, 6);
  if (!name || !steps.length || !Array.isArray(m.items)) return null;
  const items = {};
  for (const it of m.items) {
    if (typeof it?.id !== 'string' || !Object.hasOwn(INGREDIENTS, it.id)) return null; // an unknown food can't be checked
    if (!Number.isFinite(it.grams) || it.grams <= 0 || it.grams > 500) return null;
    items[it.id] = (items[it.id] ?? 0) + Math.round(it.grams);
  }
  const slots = [...new Set((Array.isArray(m.slots) ? m.slots : []).filter((s) => SLOTS.includes(s)))];
  const recipe = { id: '', name, emoji: '✨', slots, minutes: Math.min(120, Math.max(1, Math.round(m.minutes) || 20)), items, steps, source: 'ai' };
  if (!slots.length || !isAllowed(recipe, rules) || mentions([name, ...steps].join(' . '), banned, safe)) return null;
  const { kcal } = recipeNutrition(recipe);
  if (kcal < 40 || kcal > 1200) return null;
  recipe.id = `ai-${hash(JSON.stringify([name, items, steps]))}`;
  return recipe;
}

// ---------- 4. Demo mode: the same steps, with no AI and no cost ----------

export function demoReply({ message, allowed, fridge }) {
  const words = tokens(message);
  const wanted = new Set(Object.entries(INGREDIENTS)
    .filter(([id, ing]) => allowed.includes(id) && [ing.name, ...(ing.words ?? [])].some((n) => within(tokens(n), words)))
    .map(([id]) => id));
  const quick = /\b(quick|fast|tired|easy|minutes?|hurry|busy)\b/i.test(message);
  const slot = SLOTS.find((s) => words.includes(s)) ?? null;
  const score = (r) => Object.keys(r.items).reduce((n, id) => n + (wanted.has(id) ? 3 : 0) + (fridge.includes(id) ? 1 : 0), 0) - (quick ? r.minutes / 5 : 0);
  const fits = RECIPES
    .filter((r) => Object.keys(r.items).every((id) => allowed.includes(id)) && (slot ? r.slots.includes(slot) : !r.slots.includes('snack')));
  const using = fits.filter((r) => Object.keys(r.items).some((id) => wanted.has(id)));
  const meals = (using.length ? using : fits)
    .map((r) => ({ r, s: score(r) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, MAX_MEALS)
    .map(({ r }) => ({ name: r.name, slots: r.slots, minutes: r.minutes, steps: r.steps, items: Object.entries(r.items).map(([id, grams]) => ({ id, grams })) }));
  return { reply: meals.length ? `Here are ${meals.length === 1 ? 'one idea' : `${meals.length} ideas`}${quick ? ', starting with the quickest that fit' : ''}.` : '', meals };
}

// ---------- 5. Remembering allergies and dislikes ----------

const FOOD_WORDS = "([\\p{L}][\\p{L} ,'-]{1,60}?)(?=[.!?;\\n]|\\s+(?:but|so|please|can|what|because|today|tonight|and i|though)\\b|$)";
const ALLERGY = new RegExp(`(?<!not )\\b(?:allergic to|allergy to|intolerant to|i can'?t eat)\\s+${FOOD_WORDS}`, 'iu');
const DISLIKE = new RegExp(`\\bi (?:really )?(?:don'?t like|do not like|don'?t eat|never eat|hate|dislike|can'?t stand)\\s+${FOOD_WORDS}`, 'iu');

// Returns { type, food } when the message mentions something worth saving. Nothing is saved
// until the person taps a button.
export function findPreference(message, prefs) {
  const text = message.replace(/[\u2018\u2019]/g, "'");
  const tidy = (m) => m?.[1].replace(/^(any|the|all|eating)\s+/i, '').replace(/[\s,'-]+$/, '');
  const saved = (list, food) => { const t = tokens(food); return splitTerms(list).some((x) => within(tokens(x), t) && within(t, tokens(x))); };

  const allergy = tidy(text.match(ALLERGY));
  if (allergy) {
    const covered = splitTerms(allergy).every((food) => {
      const ids = matchAllergy(food);
      const { allergyIds } = buildRules(prefs);
      return saved(prefs.otherAllergens, food) || (ids.length > 0 && ids.every((id) => allergyIds.has(id)));
    });
    return covered ? null : { type: 'allergy', food: allergy };
  }
  const dislike = tidy(text.match(DISLIKE));
  if (dislike && !saved(prefs.dislikes, dislike) && splitTerms(dislike).some((food) => matchDislike(food).length)) return { type: 'dislike', food: dislike };
  return null;
}
