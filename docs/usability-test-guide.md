# Meal Mentor: User Test Kit

**Goal:** find out where people get stuck in the app, before building anything new.

**Who:** 3 adults who work full time. At least 2 should not know your project well.

**Time:** about 25 minutes each: 5 minutes of questions, 15 minutes with the app, 5 minutes to finish.

**How this differs from the [interview guide](user-research-guide.md):** an interview asks *"is this a real problem?"* A user test asks *"can people use my solution?"* This kit does a little of the first and mostly the second.

---

## 1. Invite message (copy and send)

> Hi! I'm building a small app that helps busy people plan their meals, and I'd love your help. Could you try it for 25 minutes while I watch, in person or on a video call? I'm testing the app, not you, so you can't do anything wrong. You'd use a made-up person's details, so I won't ask for your weight or health information. If food or weight is a difficult topic for you, please feel free to say no, no reason needed. Would any evening this week work?

Don't send the app link yet. You want to see their first reaction.

---

## 2. Keep people safe

- Only test with adults.
- Everyone uses **Sam**, the made-up person below. Never ask for someone's real weight or health details.
- If someone seems uncomfortable, stop, thank them and change the subject.
- Tell them the numbers belong to Sam, and are not advice for them.
- Write no names in your notes. "Tester 1, works in sales" is enough.
- Don't record the call or the screen unless they say yes.

---

## 3. Before each test

1. Open the app: https://anjalisharmashah.github.io/meal-mentor/
2. If you see old data, open **Today**, scroll to **Settings** and choose **Delete all my data**.
3. Have Sam's card ready to show or send:

> **Sam's card**
> 32 years old, female, 165 cm, 74 kg. Wants to reach 66 kg.
> Has a desk job and doesn't exercise. No health conditions.
> **Allergic to milk.** Doesn't like mushrooms.

---

## 4. What to say at the start

> "Thank you for helping. I'm testing the app, not you. Please think out loud: tell me what you're looking at, what you expect and what confuses you. I'll stay quiet and may not answer questions until the end, because I want to see what happens without me. You can stop at any time. Is it okay if I take notes without your name?"

---

## 5. Three questions first (5 minutes)

1. What did you eat for dinner yesterday, and how did you decide?
2. How did you do your last grocery shop? Did you have a list?
3. Have you ever used an app for food? What made you keep it or stop?

---

## 6. The tasks (15 minutes)

Read each task aloud, then **stay quiet**. Don't say the name of a button or a tab.

| # | Say this | They did it if… |
|---|---|---|
| 1 | "Look at this page without tapping. What is this app for, and who is it for?" | They mention safe weight loss or meal planning |
| 2 | "You are Sam. Here are Sam's details. Set up the app." | They reach the daily targets |
| 3 | "How many calories should Sam eat each day? Would it be okay for Sam to eat much less, to go faster?" | They say 1,450, and that less is not a good idea |
| 4 | "You're home from work. You have eggs, spinach and rice. Find something for dinner tonight." | They choose a lunch or dinner that uses those foods |
| 5 | "Plan your meals for next week and get your shopping list ready." | They see the grocery list |
| 6 | "You don't fancy one of the dinners. Change it." | They swap the meal for another one |
| 7 | "Sam is allergic to milk. How sure are you that these meals are safe for Sam? What makes you say that?" | There's no right answer. Write down their exact words |

**If they get stuck,** count slowly to 10, then ask *"What would you try next?"* If they're still stuck after that, help them and mark the task ❌.

**If they ask "is this right?"** say *"What do you think?"*

---

## 7. Last questions (5 minutes)

1. What was the most confusing part?
2. What was the most useful part?
3. What would stop you from using this next week?

Then say thank you. If they used their own phone, show them **Delete all my data**.

---

## 8. Notes page (one for each person)

```
Tester number:
Date:
Who (no names, e.g. "works in sales, cooks twice a week"):
Phone or laptop:

Before the app: how they plan and shop now
-

Task results   ✅ did it alone   ⚠️ did it, but struggled   ❌ needed help
1 What is it for:
2 Set up:
3 Calories and safety:
4 Dinner from the fridge:
5 Week and shopping list:
6 Change a meal:
7 Trust with an allergy:

Where they stopped, hesitated or tapped the wrong thing:
-

Best quote (their exact words):
"..."

Most confusing:
Most useful:
What would stop them using it:
```

---

## 9. Write your guesses first

Before the first test, write down what you think will go wrong. Afterwards, compare. Being wrong is useful: it shows what you learned from users.

These two came from trying the tasks as Sam on the live site on 21 December 2026. They are guesses, **not findings**:

- **"I have eggs" can hide a big shop.** After typing eggs, spinach and rice, Sam's week needed 18 eggs and 690 g of spinach. The app listed them under "You said you have these", not in the shopping list. Will people notice they may need to buy more?
- **"On target" may be unclear.** A day with 90 g of protein says "On target", although Sam's protein target is 106 g. Will people ask why?

My own guesses:
-
-

---

## 10. After 3 tests: choose what to fix

List every problem, then sort it with this table:

| Problem | How many people? | How bad? (1 = annoying, 2 = slowed them down, 3 = stopped them) | People × bad |
|---|---|---|---|
| | | | |

- Fix the **top 3** scores first.
- **Safety jumps the queue.** If even one person misunderstands an allergy or thinks eating less than the target is fine, fix that first.
- Three people can show you what is confusing. They can't prove numbers, so write "2 of 3 testers", never "67% of users".

Then add your findings to section 14 of the [PRD](PRD.md).
