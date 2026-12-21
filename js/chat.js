// Meal Mentor: the Chat screen. The safety rules live in chat-core.js.
import { MAX_MESSAGE, screenMessage, buildRequest, checkReply, findPreference } from './chat-core.js';
import { buildRules, bestScale, recipeNutrition } from './planner.js';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const ERRORS = {
  429: "You've reached today's message limit, which keeps costs under control. The Meals and Week tabs still work.",
  default: "Sorry, the chat isn't available right now. The Meals and Week tabs still work.",
};

// app = { state(), save(), plan() }, meals = what initMeals() returns
export function initChat(app, meals) {
  let mode = null; // 'demo' or 'ai' when the local server is running
  let thread = []; // kept in memory only, so messages are gone when the page is closed
  let waiting = false;

  // The published site has no chat server, so the tab stays hidden there.
  async function detect() {
    if (!['localhost', '127.0.0.1'].includes(location.hostname)) return;
    try {
      const res = await fetch('api/status');
      if (res.ok) mode = (await res.json()).mode;
    } catch { /* no server: no chat */ }
    if (!mode) return;
    $('#tab-chat').hidden = false;
    if (mode === 'ai') $('#footer-privacy').textContent = 'Your data is stored only in this browser. If you use the AI chat, your messages are sent to the AI service.';
  }

  const rules = () => buildRules(app.state().prefs);

  function render() {
    const root = $('#screen-chat');
    if (meals.guard(root)) return;
    const ask = mode === 'ai' && !app.state().chatConsent;
    $('#chat-consent').hidden = !ask;
    $('#chat-main').hidden = ask;
    $('#chat-mode').textContent = mode === 'ai' ? '✨ AI chat' : '🧪 Demo mode: no real AI yet. Answers come from the built-in recipes.';
    $('#chat-notes').innerHTML = meals.safetyNotes();
    $('#chat-examples').hidden = thread.length > 0;
    $('#chat-thread').innerHTML = thread.map((m, i) => {
      if (m.role === 'user') return `<div class="bubble bubble-user">${esc(m.text)}</div>`;
      const cards = (m.meals ?? []).map((r, k) => {
        const scale = bestScale(r, r.slots[0], app.plan().targetKcal);
        const n = recipeNutrition(r, scale);
        return `<article class="card meal"><h3>${esc(r.name)}</h3>
          <p class="small muted">About ${Math.round(n.kcal)} kcal · ${Math.round(n.protein)} g protein · ${r.minutes} min (estimate)</p>
          <details class="explain"><summary>Ingredients and steps</summary>${meals.recipeDetails(r, scale)}</details>
          <button type="button" class="btn btn-ghost btn-small" data-chat-add="${i}:${k}">Add to my week</button></article>`;
      }).join('');
      const buttons = m.offer ? `<div class="offer"><button type="button" class="btn btn-primary btn-small" data-remember="${i}">${m.offer.type === 'allergy' ? 'Add to my allergies' : 'Remember this'}</button> <button type="button" class="btn btn-ghost btn-small" data-forget="${i}">${m.offer.type === 'allergy' ? "It's not an allergy" : 'No thanks'}</button></div>` : '';
      return `<div class="bubble">${esc(m.text)}${buttons}</div>${cards}`;
    }).join('') + (waiting ? '<div class="bubble muted">Thinking…</div>' : '');
    $('#chat-send').disabled = waiting;
  }

  const say = (text, extra = {}) => thread.push({ role: 'assistant', text, ...extra });
  const scrollDown = () => $('#chat-end').scrollIntoView({ block: 'end' });

  async function send(message) {
    const state = app.state();
    thread.push({ role: 'user', text: message });
    const screened = screenMessage(message);
    if (screened) {
      say(screened.text, { local: true });
      render();
      return scrollDown();
    }
    // An allergy is dealt with first: no meals are suggested until it has been saved or dismissed.
    const pref = findPreference(message, state.prefs);
    if (pref?.type === 'allergy') {
      say(`Thanks for telling me. Shall I add "${pref.food}" to your allergies? Then every meal will be checked for it.`, { offer: { ...pref, message }, local: true });
      render();
      return scrollDown();
    }
    if (pref) say(`Shall I remember that you don't like ${pref.food}? You can change this in your food preferences.`, { offer: pref, local: true });
    return askServer(message);
  }

  async function askServer(message) {
    const { prefs, fridge } = app.state();
    const history = thread.filter((m) => !m.local).slice(0, -1).map((m) => ({ role: m.role, text: m.meals?.length ? `${m.text} (${m.meals.map((r) => r.name).join(', ')})` : m.text }));
    waiting = true;
    render();
    scrollDown();
    try {
      const res = await fetch('api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildRequest({ message, history, rules: rules(), plan: app.plan(), fridge })),
      });
      if (!res.ok) say(ERRORS[res.status] ?? ERRORS.default, { local: true });
      else {
        // S-6: checked against the preferences as they are now.
        const answer = checkReply(await res.json(), prefs, rules());
        say(answer.text, { meals: answer.meals });
      }
    } catch {
      say(ERRORS.default, { local: true });
    }
    waiting = false;
    render();
    scrollDown();
  }

  $('#form-chat').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = e.target.message;
    const message = input.value.trim().slice(0, MAX_MESSAGE);
    if (!message || waiting) return;
    input.value = '';
    send(message);
  });

  $('#chat-examples').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && !waiting) send(b.textContent);
  });

  $('#btn-chat-consent').addEventListener('click', () => {
    app.state().chatConsent = true;
    app.save();
    render();
  });

  $('#chat-clear').addEventListener('click', () => { if (!waiting) { thread = []; render(); } });

  $('#chat-thread').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || waiting) return;
    if (b.dataset.chatAdd) {
      const [i, k] = b.dataset.chatAdd.split(':');
      meals.openAdd(thread[i].meals[k]);
      return;
    }
    const m = thread[b.dataset.remember ?? b.dataset.forget];
    if (!m?.offer) return;
    const { type, food, message } = m.offer;
    m.offer = null;
    if (b.dataset.remember) {
      const { prefs } = app.state();
      const field = type === 'allergy' ? 'otherAllergens' : 'dislikes';
      prefs[field] = [prefs[field], food].filter(Boolean).join(', ');
      app.save();
      meals.recheckPlan(); // meals already in the week are checked too
      // Earlier suggestions in this chat may no longer be safe, so they are removed.
      thread.forEach((t) => { if (t.meals) t.meals = []; });
      m.text = type === 'allergy' ? `Saved. "${food}" is now in your allergies, and your week has been checked.` : `Saved. I'll leave out ${food} from now on.`;
      if (buildRules(prefs).unknownAllergies.includes(food)) m.text += " I don't know this food well, so please read every ingredient yourself too.";
    } else m.text = type === 'allergy' ? "OK, I haven't saved it." : 'OK, I won\'t save that.';
    render();
    if (type === 'allergy') askServer(message);
  });

  return { detect, render };
}
