# 🥗 Fit Mentor (web prototype)

**Your personal nutrition plan, built from what's already in your fridge.**

Fit Mentor is a safety-first weight-loss web app for busy working professionals. It works out your daily calorie, protein, carb, fat and fiber targets, turns what's in your fridge into a weekly meal plan and grocery list, tracks your weight, and switches to a maintenance plan when you reach your goal.

🔗 **Live app:** [anjalisharmashah.github.io/fit-mentor-prototype](https://anjalisharmashah.github.io/fit-mentor-prototype/)
📄 **Product docs:** [Case study](docs/case-study.md) · [PRD](docs/PRD.md) · [User interview guide](docs/user-research-guide.md) · [User test kit](docs/usability-test-guide.md)

> 📱 This is the **web prototype**, formerly called Meal Mentor. The real Fit Mentor app (iPhone app plus backend) is being built in a separate repository.

> ⚠️ Fit Mentor gives estimates for healthy adults. It is **not medical advice**.

---

## Why I built it

I'm learning product management by taking one idea from problem to shipped product. I wrote the PRD, prioritized features with MoSCoW, defined success and guardrail metrics, and built it with AI-assisted ("vibe") coding.

**The problem:** busy professionals who want to lose weight don't know their numbers, have no time to plan meals, and find calorie-counting apps feel like homework. Crash diets are common and unsafe.

**Target user:** Priya, 29, a marketing manager who wants to lose 8 kg and says: _"Tell me exactly what to eat, using what I have, without spending my evening planning."_

---

## What it does

**Meal planning (v2.0)**

- **Meals from your fridge:** type what you have and see which of 34 recipes you can make, sized to your targets
- **Weekly plan:** fill 7 days in one tap, then swap, resize or remove any meal
- **Grocery list:** builds itself by store section, skips what you have and reminds you what's needed by tomorrow

These suggestions come from built-in recipes and rules, not AI.

**AI meal chat (v2.1, runs locally, not on the live site yet)**

- Ask in your own words, and add the ideas to your week
- A free demo mode works without an API key. With a key, it uses Claude
- The AI only suggests: the app calculates the nutrition and rejects any meal that breaks your allergies or diet
- Weight, health answers and the allergy list are never sent to the AI

The real AI mode has been tested with a simulated AI only, not yet with a live model.

**Personal and connected (v3)**

- **Your own recipes:** nutrition and allergens are worked out from the ingredients
- **Calendar export:** meals and shopping reminders in a file for Google, Apple and Outlook calendars, with no health information in it
- **Food log:** one tap for planned meals, with kind messages and no scolding
- **Milestones** for healthy habits, never for weight lost

**Targets and progress (v1)**

- **Personal targets:** calories, protein, carbs, fat and fiber, with a plain-English "Why these numbers?" explanation
- **Realistic goal date** based on a gentle or standard pace
- **Your units:** kg or lb, cm or ft/in, switchable at any time
- **Food preferences:** diet type, allergies and dislikes, respected in every meal idea
- **Progress chart** with a 7-day average, so daily water swings don't discourage you
- **Maintenance mode:** when you reach your goal, calories rise gradually over 2 weeks and the chart shows a healthy ±2 kg range
- **Private by design:** everything stays in your own browser. There are no accounts and no servers, and you can export or delete your data with one click.

## Safety first

Safety rules override every feature. The calculation, eligibility and allergy rules are checked by automated tests.

| # | Rule |
|---|---|
| S-1 | Calories never drop below 1,200 (women) / 1,500 (men), or below your resting burn (BMR) |
| S-2 | Planned loss is capped at 1% of body weight or 1 kg per week |
| S-3 | Goal weight can't go below a healthy BMI of 18.5 |
| S-4 | No weight-loss plan for under-18s or pregnant/breastfeeding users |
| S-5 | Health conditions show a "check with your doctor" message; an eating-disorder history blocks the plan |
| S-6 | Allergies are hard rules, checked from the ingredients up and re-checked whenever preferences change |
| S-8 | Supportive language only, with a gentle check-in after a sudden drop |
| S-10 | Maintenance mode when the goal is reached: the app never pushes further loss |
| S-11 | Kidney disease turns meal ideas off, because those diets need personal medical limits |

The full list (S-1 to S-11) is in the [PRD](docs/PRD.md#8-safety-requirements-highest-priority).

## How the numbers are calculated

1. **BMR** (calories burned at rest) with the Mifflin-St Jeor equation
2. **TDEE** (calories burned in a day) = BMR × activity factor (1.2 to 1.725)
3. **Daily target** = TDEE − 300 (gentle) or − 500 (standard), then the safety limits are applied
4. **Protein** 1.6 g per kg of goal weight · **fat** 30% (minimum 20%) · **carbs** the rest · **fiber** at least 25 g

## Roadmap

| Version | Theme | Features |
|---|---|---|
| ✅ **v1** | Foundation | Calculator, safety rules, preferences, progress tracker, kg/lb, maintenance mode |
| ✅ **v2.0** | Smart planner | Meals from your fridge, weekly plan, grocery list with reminders |
| 🧪 **v2.1** | AI chat | Ask for meals in your own words, checked by the same allergy rules (built, demo mode) |
| ✅ **v3** | Personal and connected | Own recipes, calendar + shopping reminders, food log, milestones |

---

## Run it on your computer

Needs [Node.js](https://nodejs.org) 22.9 or newer. This starts the app with the chat in free demo mode:

```bash
npm start
```

Then open http://localhost:8080.

To use the real AI (this costs money), run `npm install`, copy `env.example` to `.env`, add your own Claude API key there and start again. Set a monthly spending limit in your Claude Console account first. The `.env` file is never uploaded.

## Run the tests

```bash
npm test
```

91 tests cover the formulas, unit conversions, maintenance mode, allergy filtering, meal planning, the grocery list, own recipes, the calendar file, the food log and the AI chat's safety checks. No test contacts a real AI.

## Project structure

```
index.html          All screens
css/style.css       Design (mobile-friendly)
js/calc.js          Formulas and safety rules (pure functions, fully tested)
js/app.js           Screens, saving, chart
js/foods.js         Ingredients, allergens and recipes
js/planner.js       Allergy filter, weekly plan, grocery list (pure functions, fully tested)
js/meals.js         Meals, Week and Groceries screens
js/chat-core.js     Chat safety rules and demo mode (pure functions, fully tested)
js/chat.js          Chat screen
js/own-recipes.js   Checks for recipes and ingredients the user adds
js/calendar.js      Calendar file and shopping reminders
js/diary.js         Food log and milestones
js/personal.js      Screens for recipes, calendar, food log and milestones
server/             Small local server for the chat; keeps the API key off the page
tests/              Automated tests
docs/               Case study, PRD, user interview guide and user test kit
```

**Built with:** plain HTML, CSS and JavaScript, with no frameworks and no tracking.

---

Built by **Anjali Sharma** as a product management portfolio project.
