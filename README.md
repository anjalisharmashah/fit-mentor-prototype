# 🥗 Meal Mentor

**Your personal nutrition plan, built from what's already in your fridge.**

Meal Mentor is a safety-first weight-loss web app for busy working professionals. It works out your daily calorie, protein, carb, fat and fiber targets, tracks your weight over time, and switches to a maintenance plan when you reach your goal.

🔗 **Live app:** [anjalisharmashah.github.io/meal-mentor](https://anjalisharmashah.github.io/meal-mentor/)
📄 **Product docs:** [PRD](docs/PRD.md) · [User interview guide](docs/user-research-guide.md)

> ⚠️ Meal Mentor gives estimates for healthy adults. It is **not medical advice**.

---

## Why I built it

I'm learning product management by taking one idea from problem to shipped product. I wrote the PRD, prioritized features with MoSCoW, defined success and guardrail metrics, and built v1 with AI-assisted ("vibe") coding.

**The problem:** busy professionals who want to lose weight don't know their numbers, have no time to plan meals, and find calorie-counting apps feel like homework. Crash diets are common and unsafe.

**Target user:** Priya, 29, a marketing manager who wants to lose 8 kg and says: _"Tell me exactly what to eat, using what I have, without spending my evening planning."_

---

## What v1 does

- **Personal targets:** calories, protein, carbs, fat and fiber, with a plain-English "Why these numbers?" explanation
- **Realistic goal date** based on a gentle or standard pace
- **Your units:** kg or lb, cm or ft/in, switchable at any time
- **Food preferences:** diet type, allergies and dislikes, saved for the AI planner in v2
- **Progress chart** with a 7-day average, so daily water swings don't discourage you
- **Maintenance mode:** when you reach your goal, calories rise gradually over 2 weeks and the chart shows a healthy ±2 kg range
- **Private by design:** everything stays in your own browser. There are no accounts and no servers, and you can export or delete your data with one click.

## Safety first

Safety rules override every feature. The calculation and eligibility rules are checked by automated tests.

| # | Rule |
|---|---|
| S-1 | Calories never drop below 1,200 (women) / 1,500 (men), or below your resting burn (BMR) |
| S-2 | Planned loss is capped at 1% of body weight or 1 kg per week |
| S-3 | Goal weight can't go below a healthy BMI of 18.5 |
| S-4 | No weight-loss plan for under-18s or pregnant/breastfeeding users |
| S-5 | Health conditions show a "check with your doctor" message; an eating-disorder history blocks the plan |
| S-8 | Supportive language only, with a gentle check-in after a sudden drop |
| S-10 | Maintenance mode when the goal is reached: the app never pushes further loss |

The full list (S-1 to S-10) is in the [PRD](docs/PRD.md#8-safety-requirements-highest-priority).

## How the numbers are calculated

1. **BMR** (calories burned at rest) with the Mifflin-St Jeor equation
2. **TDEE** (calories burned in a day) = BMR × activity factor (1.2 to 1.725)
3. **Daily target** = TDEE − 300 (gentle) or − 500 (standard), then the safety limits are applied
4. **Protein** 1.6 g per kg of goal weight · **fat** 30% (minimum 20%) · **carbs** the rest · **fiber** at least 25 g

## Roadmap

| Version | Theme | Features |
|---|---|---|
| ✅ **v1** | Foundation | Calculator, safety rules, preferences, progress tracker, kg/lb, maintenance mode |
| **v2** | Smart planner | AI fridge-to-meal chat, weekly meal plan, auto grocery list |
| **v3** | Personal and connected | Own recipes, calendar + shopping reminders, food log, streaks |

---

## Run it on your computer

No installs are needed beyond Python 3 (for a tiny local web server):

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Run the tests

Needs [Node.js](https://nodejs.org) 18 or newer:

```bash
npm test
```

25 tests cover the formulas, unit conversions, maintenance mode and the safety rules built into v1.

## Project structure

```
index.html          All screens
css/style.css       Design (mobile-friendly)
js/calc.js          Formulas and safety rules (pure functions, fully tested)
js/app.js           Screens, saving, chart
tests/              Automated tests
docs/               PRD and user interview guide
```

**Built with:** plain HTML, CSS and JavaScript, with no frameworks and no tracking.

---

Built by **Anjali Sharma** as a product management portfolio project.
