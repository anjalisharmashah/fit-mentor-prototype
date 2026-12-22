# Case study: Fit Mentor

**A safety-first meal planner for busy people who want to lose weight**

🔗 [Live app](https://anjalisharmashah.github.io/fit-mentor-prototype/) · [PRD](PRD.md) · [Code](https://github.com/anjalisharmashah/fit-mentor-prototype)

| | |
|---|---|
| **My role** | Product manager: problem, users, scope, priorities, safety rules, testing and every product decision |
| **How it was built** | With an AI coding assistant ("vibe coding"). I don't write code myself; I decided what to build and checked that it worked |
| **Timeline** | December 2026: idea and PRD, then three releases in about two days |
| **Tools** | GitHub, GitHub Pages, Notion, Claude |

---

## The short version

Busy people who want to lose weight don't know their numbers and have no time to plan meals. I built Fit Mentor, which gives each person safe daily targets and turns what's in their fridge into a weekly plan and a shopping list.

I set the safety rules before I built any features. If a feature breaks a safety rule, the rule wins.

**Results so far:** three releases, a live app, 11 safety rules and 91 automated tests. I haven't tested it with real users yet. That's the next step, and I've written a test kit for it.

---

## 1. The problem

People who work long hours usually know they should "eat better", but:

- **They don't know their numbers.** Advice online is confusing and contradicts itself.
- **They have no time to plan.** After work, takeaway wins.
- **Calorie apps feel like homework.** They make you log everything, but don't help you decide what to cook.
- **Crash diets are unsafe.** Cutting too much is hard to keep up and can cause harm.

**My persona, Priya (29, marketing manager)**, put it like this: *"Tell me exactly what to eat, using what I have, without spending my evening planning."*

> **Note:** Priya is based on my own assumptions, not on research yet. Testing those assumptions is my next step.

---

## 2. Safety came first

A weight-loss app can hurt people, so I wrote the safety rules before any features. Some of the 11 rules:

- Calories never go below a safe minimum (1,200 for women, 1,500 for men, and never below the body's resting needs).
- No weight-loss plan for under-18s, or for anyone pregnant, breastfeeding or with an eating-disorder history.
- **Allergies are strict rules.** Every meal is checked again just before it's saved.
- When someone reaches their goal, the app switches to keeping their weight steady and never pushes for more loss.
- Kidney disease turns meal ideas off, because the app can't judge those diets safely.

Writing rules down isn't enough, so automated tests check that the calculations and the allergy and diet rules actually work.

---

## 3. How I scoped it

The first idea was big: an AI chatbot, a fridge scanner, a calendar and progress tracking. I used the **MVP** approach and **MoSCoW** prioritisation (Must, Should, Could, Won't) to split it into releases:

| Release | What it added | Why in this order |
|---|---|---|
| **v1** | Calculator, safety rules, preferences, progress chart, maintenance mode | Safe targets are the foundation everything else needs |
| **v2.0** | Meal ideas from the fridge, a weekly plan, a grocery list | Solves "no time to plan", using rules and recipes with no running costs |
| **v2.1** | AI meal chat (demo on my computer only) | The AI could be added once a tested safety check was there to check what it suggests |
| **v3** | Own recipes, calendar file with shopping reminders, food log, milestones | Makes the plan personal and fits it into the user's day |

**Won't build (for now):** accounts, barcode scanning, wearables, a phone app and social features.

---

## 4. Decisions I'm proud of

**1. I split v2 into "rules first, AI second".**
Most of the value, meals from your fridge and a shopping list, didn't need AI. Building it with rules meant it cost nothing to run. It also gave the AI a tested safety check to sit behind.

**2. The AI only suggests, and the app decides.**
An AI can miss an allergy or invent a calorie number. In Fit Mentor, the AI only names ingredients and amounts. The app then checks every allergy and diet rule and works out the nutrition itself. The user's weight, health answers and allergy list are never sent to the AI.

**3. Allergens belong to ingredients, not recipes.**
A hand-written "nut-free" label can be forgotten. When allergens are stored on each ingredient, every recipe gets its label worked out automatically, including recipes users add themselves.

**4. Milestones reward habits, never weight loss.**
Streaks can push people to extremes. Badges are for things like planning a week or checking in, and a missed week is forgiven.

**5. A calendar file instead of a Google Calendar connection.**
It works with every calendar and needs no login or permissions. Events don't mention food or health, in case colleagues can see the calendar.

**6. Being honest beats looking good.**
Vegan plans often fall short on protein, about 73 g against a 102 g target for Priya. I chose to show this clearly, along with the user's highest-protein options, instead of hiding it.

---

## 5. Problems I found and fixed

I tested each release myself as a new user. These are things I caught:

| What I found | What I changed |
|---|---|
| The first test week needed **44 grocery items**, far too many for a busy person | The planner now reuses ingredients across the week: about **24 to 27** items on average |
| Chasing the protein target pushed some days **over the calorie target** | Rebalanced how the planner chooses portions |
| Clicking "Plan my week" on an empty grocery list **sent people to another tab**, which felt like a wrong redirect | The button now plans the week and shows the list straight away |
| Typing "eggs" in the fridge **hid 18 eggs from the shopping list**, because the app assumed you had enough for the whole week | Food at home now counts for today and tomorrow only, and anything needed later goes on the list |
| A day said **"On target" with 90 g of protein against a 106 g target** | "On target" now needs protein too. Otherwise the app says protein is a bit low |

---

## 6. Results so far

- **Live app** with three releases. The AI chat is a working demo on my computer.
- **11 safety rules**, with **91 automated tests**
- 95 ingredients and 34 recipes, filtered by allergies and diet (vegetarian, vegan, halal and more)
- A full PRD with user stories, success metrics, risks and a log of every decision
- Private by design: no accounts, no tracking, and all data stays in the user's browser

**What I can't claim yet:** I have no user numbers. My success metrics, such as 70% of new users finishing setup and 40% logging weight weekly for 4 weeks, are targets, not results.

---

## 7. What's not done yet

- **No user testing yet.** I prepared a [user test kit](usability-test-guide.md), but I haven't watched real people use the app.
- **No expert review.** A registered dietitian hasn't checked the recipes or the numbers.
- **The AI chat hasn't run with a real AI model.** It's only been tested with a free demo mode, to avoid costs before launch.
- **The calendar file hasn't been tested in a real calendar app yet.**

---

## 8. What I'd do next

1. **Watch 3 to 5 people use the app** with the test kit, then fix the top 3 problems they find.
2. **Ask a dietitian** to review the recipes and the safety rules.
3. **Measure before scaling.** Add privacy-friendly analytics to check the success metrics, such as how many people finish setup.
4. Only then decide whether the AI chat is worth its running cost.

---

## 9. What I learned

- **An MVP is a decision, not a smaller version of everything.** Choosing what *not* to build took the most thought.
- **Safety rules need tests.** Writing "never below 1,200 calories" is a promise. A test proves the app keeps it.
- **Don't trust AI output; check it.** That applies to the AI inside the product and to the AI that helped me build it.
- **Use your own product.** Some of my best fixes came from trying the app as a new user.
- **Shipping isn't the finish line.** Until real people use it, every decision is still a well-argued guess.
