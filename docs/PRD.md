# Fit Mentor: Product Requirements Document (PRD)

| | |
|---|---|
| **Product** | Fit Mentor |
| **Author** | Product Manager: Anjali Sharma |
| **Status** | v0.7 (v3 live; v2.1 AI chat is a local demo, not on the live site) |
| **Last updated** | 22 December 2026 |

---

## 1. Summary

Fit Mentor is a web app that helps busy working professionals lose weight safely. It works out each person's daily calorie, protein, carb, fat and fiber targets, tracks their weight over time, and later uses AI to turn the food already in their fridge into meals, a weekly plan and a grocery list that fit those targets.

**One-line pitch:** *Your personal nutrition plan, built from what's already in your fridge.*

---

## 2. Problem

Working professionals who want to lose weight usually know they should "eat better", but:

1. **They don't know their numbers.** How many calories, how much protein? Online advice is confusing and often contradicts itself.
2. **They have no time to plan.** After a long workday, deciding what to cook feels hard, so they order takeaway.
3. **Existing apps feel like homework.** Calorie counters need a lot of manual logging, and they don't help you decide *what to cook*.
4. **Crash diets are unsafe.** Many people try extreme calorie cuts, which aren't sustainable and can harm their health.

---

## 3. Target user (persona)

### Priya, 29, marketing manager

- Works 9–7 and commutes 1 hour each way
- Wants to lose **8 kg** before a family wedding in 6 months
- Cooks 3–4 times a week but runs out of ideas, so often orders food
- Has tried calorie-counting apps and gave up after 2 weeks ("too much typing")
- Dislikes mushrooms; lactose intolerant

**Priya's goal:** *"Tell me exactly what to eat, using what I have, without spending my evening planning."*

**Who this is *not* for (in this version):** people under 18, pregnant or breastfeeding people, athletes needing performance nutrition, and anyone with an eating disorder or a medical condition that requires a supervised diet.

---

## 4. Goals and success metrics

| Goal | Metric | Target (first 3 months) |
|---|---|---|
| Users understand their plan | % of new users who complete their profile and see their targets | ≥ 70% |
| Users come back | % of users who log their weight at least once a week for 4 weeks | ≥ 40% |
| Users lose weight *safely* | Average weekly weight change among active users | Between −0.25 kg and −1 kg per week |
| AI meal planning is useful (v2) | % of AI-suggested meals saved to a weekly plan | ≥ 30% |
| Grocery list saves time (v2) | % of finalized weekly plans that generate a grocery list | ≥ 50% |

**Guardrail metric (must *not* get worse):** the number of users whose plan falls below the safe calorie minimum must always be **zero**.

---

## 5. User stories

### v1: Foundation (MVP)
- **US-1:** As Priya, I want to enter my age, height, weight, activity level and goal weight, **so that** I get personal daily targets instead of generic advice.
- **US-2:** As Priya, I want to see my calorie, protein, carb, fat and fiber targets explained simply, **so that** I understand *why* those numbers are right for me.
- **US-3:** As Priya, I want to save the foods I dislike and my allergies, **so that** every suggestion fits me.
- **US-4:** As Priya, I want to log my weight and see a chart of my progress, **so that** I stay motivated.
- **US-5:** As Priya, I want a realistic estimated date for reaching my goal, **so that** I know what to expect.
- **US-5a:** As Priya, I want to choose kg or pounds (and cm or feet/inches), **so that** I can use the units I think in.
- **US-5b:** As Priya, I want the app to switch to a maintenance plan when I reach my goal, **so that** I keep my results without losing more weight than I should.

### v2: Smart meal planner
- **US-6:** As Priya, I want to tell the AI what's in my fridge and get meal ideas that fit my targets, **so that** I don't have to think about what to cook.
- **US-7:** As Priya, I want to choose and confirm my meals for the next 7 days, **so that** my week is planned.
- **US-8:** As Priya, I want a grocery list built automatically from my weekly plan, minus what I already have, **so that** I can shop in one trip.

### v3: Personal and connected
- **US-9:** As Priya, I want to add my own recipes and have their nutrition estimated, **so that** my plan includes food I already love.
- **US-10:** As Priya, I want my meal plan and shopping reminders added to my phone's calendar, **so that** I get reminded without opening the app.
- **US-11:** As Priya, I want to log what I ate and see what's left for the day, **so that** I can adjust my next meal.
- **US-12:** As Priya, I want streaks and small milestones, **so that** I stay motivated.

---

## 6. Prioritization (MoSCoW)

| Priority | Features |
|---|---|
| **Must have (v1)** | Profile + calculator, safety limits, food preferences and allergies, weight tracker + chart, kg/lb unit toggle, maintenance mode, medical disclaimer |
| **Should have (v2)** | v2.0: fridge-to-meal ideas, weekly meal plan, auto grocery list. v2.1: AI meal chat |
| **Could have (v3)** | Own recipes, calendar export + reminders, food log, streaks |
| **Won't have (for now)** | User accounts and cloud sync, barcode scanning, wearable or fitness-tracker integration, a native mobile app, social features |

---

## 7. Feature requirements

### 7.1 Profile and calculator (v1)

**Inputs:** age, sex (used for the calculation only), height, current weight, goal weight, activity level, and preferred pace (gentle or standard).

**Units:** the user picks **kg or lb** for weight and **cm or ft/in** for height during onboarding, and can change it any time in settings.
- The app always stores values in kg and cm and converts only for display (1 kg = 2.2046 lb; 1 in = 2.54 cm). Switching units therefore never changes or rounds away saved data.
- Every number the user sees, including safety messages, goal weight and the progress chart, uses the chosen unit.
- Weights are shown to one decimal place (for example 72.4 kg or 159.6 lb).

**How the targets are calculated:**

1. **BMR** (calories burned at rest), using the **Mifflin-St Jeor** equation:
   - Male: `10 × weight(kg) + 6.25 × height(cm) − 5 × age + 5`
   - Female: `10 × weight(kg) + 6.25 × height(cm) − 5 × age − 161`
2. **TDEE** (calories burned in a day) = BMR × activity factor:

   | Activity level | Factor |
   |---|---|
   | Sedentary (desk job, little exercise) | 1.2 |
   | Lightly active (1–3 workouts a week) | 1.375 |
   | Moderately active (3–5 a week) | 1.55 |
   | Very active (6–7 a week) | 1.725 |

   The "extra active" level (×1.9) is left out on purpose: it is rarely accurate for desk workers and inflates targets.
3. **Daily calorie target** = TDEE − deficit
   - Gentle pace: −300 kcal/day (about 0.3 kg/week)
   - Standard pace: −500 kcal/day (about 0.5 kg/week)
4. **Macros:**
   - **Protein:** 1.6 g per kg of *goal* weight. Using goal weight avoids unrealistically high numbers for people with a lot to lose.
   - **Fat:** 25–30% of calories (never below 20%)
   - **Carbs:** the remaining calories
   - **Fiber:** 14 g per 1,000 kcal, with a minimum of 25 g per day

**Output:** the targets, each with a one-line plain-English explanation, plus an estimated goal date.

### 7.2 Food preferences (v1)
- Free-text list of foods the user dislikes
- Checkbox list of common allergens (milk, eggs, peanuts, tree nuts, soy, wheat/gluten, fish, shellfish, sesame) plus an "other" field
- Diet type: no restriction / vegetarian / vegan / eggetarian / halal / other

### 7.3 Progress tracker (v1)
- Log a weight with a date (one entry per day; a new entry replaces that day's old one)
- Line chart of weight over time, with the goal weight shown as a line
- Show the **weekly trend** rather than day-to-day changes, because daily weight swings because of water and can be discouraging
- Recalculate targets after every 5 kg lost, because the body needs fewer calories as weight drops

### 7.4 Maintenance mode (v1)

**When it starts:** when the user's **7-day average** weight reaches their goal weight. Using the average rather than a single weigh-in stops a one-day dip from triggering it.

**What happens:**
1. A celebration screen: *"You reached your goal! 🎉 Now let's help you keep it."*
2. The calorie target rises **gradually over 2 weeks** (about +150 kcal per step) until it equals the user's TDEE, meaning no deficit. A sudden jump in calories often causes quick weight regain and can feel scary to users.
3. Protein stays at 1.6 g per kg of goal weight; fat, carbs and fiber are recalculated for the new calorie target.
4. The progress chart shows a **healthy range of ±2 kg around the goal weight** (±4.4 lb), instead of a downward target line.

**If weight moves out of range:**
- **More than 2 kg above the goal:** a gentle, optional message: *"Want to switch back to a gentle plan for a few weeks?"* The user chooses; nothing changes automatically.
- **More than 2 kg below the goal:** the app never celebrates this. It suggests raising calories slightly and checks in kindly (see S-8).

**Starting a new goal:** the user can set a new, lower goal only if it still meets S-3 (BMI ≥ 18.5).

### 7.5 Meal ideas from the fridge (v2.0)

v2 ships in two steps: **v2.0** uses a built-in recipe collection and fixed rules (no AI and no running costs). **v2.1** adds the AI chat on top.

- The user types what they have; the app matches it to ingredients and lists anything it doesn't recognise
- Recipes that use the most of the fridge come first, with "still need" shown for each one
- Each recipe shows estimated calories and macros, ingredients, steps, food-safety tips and the allergens it contains
- Allergens, diet type and nutrition are always calculated from the ingredients, never typed by hand on a recipe
- Allergies are matched cautiously ("milk" also hides yogurt and cheese); dislikes are matched narrowly (disliking olives doesn't hide olive oil)
- An allergy the app doesn't recognise shows a clear warning; it is never silently ignored

### 7.6 Weekly meal plan and grocery list (v2.0)
- 7 days of breakfast, lunch, dinner and snack, with a start date the user chooses
- "Plan my week for me" fills empty meals to match the calorie and protein targets, uses fridge food first and reuses ingredients. Meals the user picked are never changed
- Portions can be adjusted in steps of 0.25; every meal can be swapped or removed
- A fully planned day below the safe minimum (S-1) shows a warning with a one-tap fix
- The grocery list builds itself, grouped by store section, with amounts, the day each item is first needed, and what the user already has
- The Today tab reminds the user about items needed by tomorrow
- The list can be copied or shared, for example to WhatsApp

### 7.6a AI meal chat (v2.1, built, not published)
- The user describes what they have or fancy in their own words and gets up to 3 meals, which can be added to the week and grocery list
- **Two modes:** a free demo mode that answers from the built-in recipes, and a real AI mode that needs an API key. The screen always says which one is on
- **The AI's answer is never trusted.** It may only return ingredients from the app's table and gram amounts. The app calculates the nutrition, and drops any meal with a forbidden ingredient, or a forbidden food mentioned in its name or steps (S-6)
- **Some messages never reach the AI.** Self-harm, disordered eating, medical questions and very low-calorie requests get a fixed, supportive answer
- **It remembers preferences.** "I don't like mushrooms" offers to save it. "I'm allergic to fish" must be saved or dismissed before any meal is suggested. Nothing is saved silently
- **Cost control:** a daily message limit, a cost estimate printed per answer, and a monthly spending limit set in the AI account before real use
- Runs only on the PM's own computer for now. The published site has no chat server, so the tab is hidden there

### 7.7 Own recipes, calendar, food log and milestones (v3)

**Own recipes**
- The user adds a dish with its ingredients, servings, time and steps. The app estimates nutrition per serving and shows the allergens it contains
- Own recipes appear in meal ideas, "Plan my week", the grocery list and the calendar
- A food that isn't in the list can be added from its label. The user must confirm they checked the allergens
- A recipe that breaks the user's allergies, diet or dislikes can be saved, but it is marked and never used in their plan

**Calendar and reminders**
- "Add to my calendar" downloads a standard .ics file with meals at the user's chosen times, and shopping reminders the evening before
- Reminders list only what isn't bought or at home. Fresh meat and fish bought early come with a freezing tip
- Events never mention weight, calories or targets, and are marked private, because calendars are often shared at work

**Food log**
- Planned meals are logged with one tap; anything else with a name and a rough calorie guess. Logging is optional
- Going over target gets a kind message that says not to skip meals to make up for it
- Two very low days in the last three show a gentle check-in. Days with fewer than three entries are ignored

**Milestones**
- They reward habits only: planning, shopping, cooking and weekly check-ins. None depends on weight or calories
- The weekly streak forgives one missed week, and milestones are never taken away

---

## 8. Safety requirements (highest priority)

Safety requirements override every other feature. If a feature conflicts with one of these rules, the rule wins.

| # | Rule | Why |
|---|---|---|
| S-1 | Daily calories never go below **1,200 kcal (female) / 1,500 kcal (male)**, or below BMR, whichever is higher | Very low intake risks nutrient deficiency and muscle loss |
| S-2 | Planned weight loss is capped at **1% of body weight or 1 kg per week**, whichever is lower | Faster loss is linked to gallstones, muscle loss and weight regain |
| S-3 | Goal weight cannot be set below a **BMI of 18.5**. Users already below 18.5 cannot start a weight-loss plan and see a supportive message instead | Prevents setting unhealthy targets |
| S-4 | Users **under 18**, or who say they are **pregnant or breastfeeding**, are not given a deficit plan and are advised to speak to a doctor | These groups have different nutritional needs |
| S-5 | Onboarding asks about conditions such as diabetes, kidney disease, heart disease or a history of eating disorders. Diabetes, heart or kidney disease show a "please check with your doctor" message, and for kidney disease the high-protein target is replaced with standard guidance (0.8 g/kg). **A current or past eating disorder blocks the weight-loss plan entirely**, with a supportive message pointing to professional help | High protein can be harmful with kidney disease, and some medications change dietary needs. Calorie targets and weigh-ins can trigger relapse in eating disorders |
| S-6 | **Allergies are hard rules.** The AI must never suggest a meal containing a listed allergen, and the app re-checks AI output against the allergen list before showing it. The same check runs again whenever preferences change, so meals already in the plan are removed if they become unsafe | AI models can make mistakes, and people discover new allergies, so there needs to be a safety net |
| S-7 | All AI nutrition numbers are labelled **"estimate"**, and the AI does not give medical advice | AI can be wrong |
| S-8 | **Supportive language only:** no shame, no "bad food" labels, no punishing messages after a weight gain. If a user logs a sudden drop (more than 2 kg in a week), the app gently checks in instead of celebrating | Reduces eating-disorder risk |
| S-9 | A clear disclaimer on first launch and in the footer: *Fit Mentor is not medical advice.* | Sets honest expectations |
| S-10 | Once the goal is reached, the app **switches to maintenance mode** and stops the calorie deficit (see 7.4). It never pushes the user to keep losing weight past their goal | Stops "just a little more" weight loss from becoming unhealthy |
| S-11 | **Kidney disease turns meal ideas off**, with a message pointing to a doctor or renal dietitian | Kidney diets need personal limits on protein, potassium and salt that the app can't judge |

### Privacy
- **v1:** all data stays in the user's own browser (local storage). Nothing is sent to a server, and there are no accounts.
- **v2.1 AI chat:** the messages the user types, their daily calorie and protein targets, their fridge items and the foods they can eat are sent to the AI service, after they agree. Name, age, weight, health answers and the allergy list are never sent by the app. Chats aren't saved.
- The user can **delete all their data** with one button.

---

## 9. User flow (v1)

```
Welcome + disclaimer
      ↓
Safety check (age, pregnancy, conditions)
      ↓
Profile (body stats, activity, goal, pace)
      ↓
Food preferences (dislikes, allergies, diet type)
      ↓
Your plan: targets + explanations + estimated goal date
      ↓
Dashboard: log weight · progress chart · edit profile · units
      ↓ (when the 7-day average reaches the goal)
Celebration → Maintenance mode
```

---

## 10. Technical approach

| Area | Choice | Reason |
|---|---|---|
| App type | Website that also works well on a phone | One codebase, no app-store approval needed |
| Storage (v1) | Browser local storage | Free, private, no login needed |
| Hosting | Free static hosting (for example GitHub Pages or Vercel) | Free and gives a shareable live link |
| AI (v2) | An AI model API, called through a small server so the API key stays secret | Never put a secret key in website code |
| Calendar (v3) | Downloadable .ics file | Works with every calendar app; much simpler than a direct Google Calendar integration |

---

## 11. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Users treat estimates as medical advice | High | Disclaimers, "estimate" labels, doctor referral for conditions (S-4, S-5, S-7, S-9) |
| AI suggests an allergen or a disliked food | High | Hard allergen filter after the AI responds (S-6) |
| App encourages disordered eating | High | Calorie floor, BMI floor, supportive language, sudden-drop check-in (S-1, S-3, S-8) |
| AI costs grow with usage | Medium | Limit AI requests per user per day; keep prompts short |
| Users stop logging | Medium | Keep logging to one tap; calendar reminders in v3 |
| Browser data is lost if the user clears it | Low | "Export my data" button; cloud accounts considered later |

---

## 12. Roadmap

| Version | Theme | Key features |
|---|---|---|
| **v1** | Foundation | Calculator, safety rules, preferences, progress tracker, kg/lb toggle, maintenance mode |
| **v2.0** | Smart planner | Meal ideas from the fridge, weekly plan, grocery list with reminders |
| **v2.1** | AI chat | Ask for meals in your own words, checked by the same allergy rules |
| **v3** | Personal and connected | Own recipes, calendar + reminders, food log, streaks |

---

## 13. Open questions
- Which cuisines should the AI favour by default? Should the user pick one, such as Indian, Mediterranean or Asian?
- What is the daily limit on AI requests per user?

---

## 14. User research

Before building, the PM will interview **3–5 people who match the persona**, using [user-research-guide.md](user-research-guide.md). Findings will be added here and may change priorities.

| # | Who | Key finding | Impact on the PRD |
|---|---|---|---|
| 1 | *to be filled in* | | |

### User tests of v3

The PM will watch **3 people** use the live app, following [usability-test-guide.md](usability-test-guide.md). The results decide what gets fixed or built next.

| # | Tester (no names) | Where they got stuck | Best quote | What we changed |
|---|---|---|---|---|
| 1 | *to be filled in* | | | |

---

## 15. Decision log

| Date | Decision | Reason |
|---|---|---|
| 20 Dec 2026 | Product named **Meal Mentor** | Matches the AI-guide role of the app |
| 20 Dec 2026 | Target user: busy working professionals | Clear problem (no time to plan) that the AI features solve |
| 20 Dec 2026 | Support **kg/lb and cm/ft-in**, chosen by the user | Users think in different units; storing in metric keeps the data consistent |
| 20 Dec 2026 | **Maintenance mode** added to v1 as a safety requirement (S-10) | The app must never push users to keep losing weight after reaching their goal |
| 20 Dec 2026 | PM will run 3–5 user interviews before the build | Check that the problem is real before investing in the build |
| 20 Dec 2026 | Eating-disorder history **blocks** the plan instead of only warning (S-5 made stricter) | A warning alone isn't enough: calorie targets can be actively harmful for this group |
| 20 Dec 2026 | Protein capped at 35% of calories; fat drops from 30% to 20% (never lower) if carbs would fall under 100 g | Keeps the macro split balanced at low calorie targets |
| 20 Dec 2026 | Added an "I'm happy at my current weight" button that switches to maintenance at any time | Users should never feel pushed to keep losing weight |
| 20 Dec 2026 | Below the maintenance range, the app *suggests* +150 kcal and the user taps to accept (up to +450) | The user stays in control; no silent changes to their plan |
| 20 Dec 2026 | v1 built: 25 automated tests cover the formulas and the calculation and eligibility safety rules | Safety rules must be proven, not just written down |
| 21 Dec 2026 | Split v2 into **v2.0 (rules and recipes)** and **v2.1 (AI chat)** | Delivers most of the value now, with no running costs, and gives the AI a tested safety check to sit behind |
| 21 Dec 2026 | Allergens are stored on ingredients, not recipes | A hand-written "nut-free" label can be forgotten; a calculated one can't |
| 21 Dec 2026 | Kidney disease turns meal ideas off (new rule S-11) | The app can't judge potassium, salt or protein limits safely |
| 21 Dec 2026 | The planner reuses ingredients across the week | A test week needed 44 grocery items, too many for a busy person; now about 24 to 27 on average |
| 21 Dec 2026 | Tell the user when their plan is short on protein | Vegan plans average about 73 g against a 102 g target for Priya; better to be honest than hide it |
| 21 Dec 2026 | The AI chat runs locally with a free **demo mode** first | The project isn't launching the chat soon, so it can be built, tested and shown without paying |
| 21 Dec 2026 | Start real AI tests with the cheapest model (Claude Haiku 5.5) | Estimated at about $1 per 1,000 messages; move up only if its meal ideas aren't good enough. To be measured |
| 21 Dec 2026 | The app checks and calculates everything; the AI only suggests | An AI can miss an allergy or invent a calorie number; fixed rules with tests can't be talked out of it |
| 21 Dec 2026 | Weight, health answers and the allergy list are never sent to the AI | It only needs to know which foods are allowed. Users must agree before their first message is sent |
| 21 Dec 2026 | Milestones reward habits, never weight loss or eating less | Streaks can push people to extremes; an app about weight must not reward that (S-8) |
| 21 Dec 2026 | A missed week is forgiven in the streak | Losing a long streak because of illness or a holiday makes people quit |
| 21 Dec 2026 | Calendar events contain no health information | Colleagues may be able to see a work calendar |
| 21 Dec 2026 | Own ingredients need a "label checked" confirmation | An unchecked food would be a gap in the allergy filter (S-6) |
| 21 Dec 2026 | Calendar file instead of a Google Calendar connection | Works with every calendar, needs no login or permission, and costs nothing |
| 21 Dec 2026 | An empty grocery list can plan the week in place | Found by the PM while testing: "Plan my week" only opened the Week tab, which felt like a wrong redirect |
| 22 Dec 2026 | Food you say you have counts for **today and tomorrow only**; anything needed later goes on the grocery list | Found by the PM: typing "eggs" hid 18 eggs from the list. The fridge list has no amounts, so assuming a whole week's worth was too optimistic |
| 22 Dec 2026 | A day is "On target" only if protein is at least 90% of the target, as well as calories | Found by the PM: a day with 90 g of a 106 g protein target said "On target" |
| 22 Dec 2026 | Product renamed **Fit Mentor**. Repo and live site moved to `fit-mentor-prototype` | Chosen by the PM for the real (mobile) build. Saved data and calendar event IDs keep the old internal name so nobody loses data |
| 22 Dec 2026 | The real build is a mobile app (React Native with Expo) plus a Node.js backend, in a TypeScript Turborepo monorepo | Chosen with an experienced engineer. This web app stays as the prototype |
| 22 Dec 2026 | The real app will have **user accounts** | Data must follow the user across devices. Health data on a server brings GDPR duties (see the Fit Mentor accounts plan) |
