// Meal Mentor: ingredients and recipes.
//
// SAFETY (S-6): allergens are written on INGREDIENTS only. A recipe's allergens, diet type and
// nutrition are always worked out from its ingredients (see planner.js), so they can't be
// forgotten or get out of date on a recipe.
//
// Nutrition is approximate, per 100 g as bought (rice, pasta and lentils are dry weights):
// [calories, protein, carbs, fat, fiber]

export const SECTIONS = {
  produce: '🥬 Fruit and vegetables',
  protein: '🍗 Meat and fish',
  dairy: '🥛 Dairy, eggs and tofu',
  grains: '🍞 Bread, grains and pasta',
  cans: '🥫 Cans, beans and lentils',
  nuts: '🥜 Nuts, seeds and spreads',
  frozen: '🧊 Frozen',
  pantry: '🧂 Pantry basics',
};

// kind: meat | fish | shellfish | dairy | egg | plant (default)
// each: grams in one item, so the list can say "3 onions" instead of "330 g"
// words: other names people use. mayContain: possible hidden parts of a mixed product.
export const INGREDIENTS = {
  // Fruit and vegetables
  spinach: { name: 'Spinach', section: 'produce', per100: [23, 2.9, 3.6, 0.4, 2.2], words: ['palak'] },
  tomato: { name: 'Tomatoes', section: 'produce', per100: [18, 0.9, 3.9, 0.2, 1.2], each: 120 },
  onion: { name: 'Onions', section: 'produce', per100: [40, 1.1, 9.3, 0.1, 1.7], each: 110 },
  garlic: { name: 'Garlic', section: 'produce', per100: [149, 6.4, 33, 0.5, 2.1], each: 4, eachName: 'clove' },
  ginger: { name: 'Ginger', section: 'produce', per100: [80, 1.8, 18, 0.8, 2] },
  bellPepper: { name: 'Bell peppers', section: 'produce', per100: [29, 1, 6, 0.3, 2], each: 150, words: ['pepper', 'capsicum', 'paprika pepper'] },
  broccoli: { name: 'Broccoli', section: 'produce', per100: [34, 2.8, 6.6, 0.4, 2.6] },
  cauliflower: { name: 'Cauliflower', section: 'produce', per100: [25, 1.9, 5, 0.3, 2], words: ['gobi'] },
  carrot: { name: 'Carrots', section: 'produce', per100: [41, 0.9, 9.6, 0.2, 2.8], each: 70 },
  cucumber: { name: 'Cucumber', section: 'produce', per100: [15, 0.7, 3.6, 0.1, 0.5], each: 300 },
  mushroom: { name: 'Mushrooms', section: 'produce', per100: [22, 3.1, 3.3, 0.3, 1] },
  greenBeans: { name: 'Green beans', section: 'produce', per100: [31, 1.8, 7, 0.2, 2.7] },
  lettuce: { name: 'Lettuce', section: 'produce', per100: [15, 1.4, 2.9, 0.2, 1.3], words: ['salad leaves'] },
  potato: { name: 'Potatoes', section: 'produce', per100: [77, 2, 17, 0.1, 2.2], each: 170, words: ['aloo'] },
  sweetPotato: { name: 'Sweet potatoes', section: 'produce', per100: [86, 1.6, 20, 0.1, 3], each: 150 },
  avocado: { name: 'Avocado', section: 'produce', per100: [160, 2, 8.5, 14.7, 6.7], each: 150 },
  lemon: { name: 'Lemons', section: 'produce', per100: [29, 1.1, 9.3, 0.3, 2.8], each: 60 },
  banana: { name: 'Bananas', section: 'produce', per100: [89, 1.1, 22.8, 0.3, 2.6], each: 120 },
  apple: { name: 'Apples', section: 'produce', per100: [52, 0.3, 13.8, 0.2, 2.4], each: 150 },

  // Meat and fish
  chicken: { name: 'Chicken breast', section: 'protein', per100: [120, 22.5, 0, 2.6, 0], kind: 'meat', perishable: true, words: ['chicken', 'poultry'] },
  beef: { name: 'Lean beef mince', section: 'protein', per100: [137, 21.4, 0, 5, 0], kind: 'meat', perishable: true, words: ['beef', 'ground beef', 'mince', 'red meat'] },
  salmon: { name: 'Salmon fillet', section: 'protein', per100: [208, 20, 0, 13, 0], kind: 'fish', perishable: true, allergens: ['fish'], words: ['salmon'] },
  prawns: { name: 'Prawns', section: 'protein', per100: [85, 20, 0, 0.5, 0], kind: 'shellfish', perishable: true, allergens: ['shellfish'], words: ['shrimp'] },

  // Dairy, eggs and tofu
  egg: { name: 'Eggs', section: 'dairy', per100: [143, 12.6, 0.7, 9.5, 0], kind: 'egg', allergens: ['eggs'], each: 50 },
  yogurt: { name: 'Greek yogurt (2%)', section: 'dairy', per100: [73, 10, 4, 2, 0], kind: 'dairy', allergens: ['milk'], words: ['yogurt', 'yoghurt', 'curd', 'dahi'] },
  milk: { name: 'Semi-skimmed milk', section: 'dairy', per100: [50, 3.4, 4.8, 1.9, 0], kind: 'dairy', allergens: ['milk'], words: ['milk'] },
  paneer: { name: 'Paneer', section: 'dairy', per100: [300, 19, 4, 23, 0], kind: 'dairy', allergens: ['milk'], words: ['cheese'] },
  feta: { name: 'Feta', section: 'dairy', per100: [265, 14, 4, 21, 0], kind: 'dairy', allergens: ['milk'], words: ['feta cheese', 'cheese'] },
  tofu: { name: 'Firm tofu', section: 'dairy', per100: [130, 14, 2.5, 7.5, 1.5], allergens: ['soy'], words: ['tofu'] },

  // Bread, grains and pasta. Oats are often processed with wheat, so they count as gluten here.
  oats: { name: 'Oats', section: 'grains', per100: [379, 13, 68, 6.5, 10], allergens: ['gluten'], words: ['porridge', 'oatmeal'] },
  bread: { name: 'Wholemeal bread', section: 'grains', per100: [247, 13, 41, 3.4, 7], allergens: ['gluten'], each: 40, eachName: 'slice', words: ['bread', 'toast'], mayContain: ['yeast', 'soy', 'milk', 'sesame'] },
  wrap: { name: 'Wholemeal wraps', section: 'grains', per100: [300, 9, 48, 8, 6], allergens: ['gluten'], each: 60, words: ['wrap', 'tortilla', 'roti', 'chapati'], mayContain: ['yeast', 'soy', 'milk'] },
  pasta: { name: 'Wholewheat pasta', section: 'grains', per100: [352, 14, 73, 2.5, 9], allergens: ['gluten'], words: ['pasta', 'spaghetti'] },
  rice: { name: 'Basmati rice', section: 'grains', per100: [360, 7.5, 79, 0.8, 1.3], words: ['rice'] },
  quinoa: { name: 'Quinoa', section: 'grains', per100: [368, 14, 64, 6, 7] },
  riceNoodles: { name: 'Rice noodles', section: 'grains', per100: [360, 6, 80, 0.6, 1.6], words: ['noodles'] },

  // Cans, beans and lentils (beans are drained weights)
  chickpeas: { name: 'Canned chickpeas', each: 240, eachName: 'can', section: 'cans', per100: [139, 7, 22.5, 2.6, 6.4], words: ['chickpeas', 'chana', 'garbanzo'] },
  kidneyBeans: { name: 'Canned kidney beans', each: 240, eachName: 'can', section: 'cans', per100: [124, 8, 21, 1, 6.5], words: ['kidney beans', 'rajma', 'beans'] },
  blackBeans: { name: 'Canned black beans', each: 240, eachName: 'can', section: 'cans', per100: [118, 7.5, 21, 0.5, 7.5], words: ['black beans', 'beans'] },
  lentils: { name: 'Red lentils', section: 'cans', per100: [358, 24, 63, 2.2, 10.8], words: ['lentils', 'dal', 'daal', 'masoor'] },
  cannedTomato: { name: 'Canned tomatoes', each: 400, eachName: 'can', section: 'cans', per100: [21, 1, 4, 0.2, 1.2], words: ['chopped tomatoes'] },
  tuna: { name: 'Canned tuna in water', each: 110, eachName: 'can', section: 'cans', per100: [116, 26, 0, 0.8, 0], kind: 'fish', allergens: ['fish'], words: ['tuna'] },

  // Nuts, seeds and spreads
  almonds: { name: 'Almonds', section: 'nuts', per100: [579, 21, 21.6, 50, 12.5], allergens: ['treeNuts'] },
  peanutButter: { name: 'Peanut butter', section: 'nuts', per100: [598, 22, 22, 51, 5], allergens: ['peanuts'], words: ['peanuts'], mayContain: ['tree nuts'] },
  chia: { name: 'Chia seeds', section: 'nuts', per100: [486, 16.5, 42, 31, 34], words: ['chia', 'seeds'] },
  pumpkinSeeds: { name: 'Pumpkin seeds', section: 'nuts', per100: [559, 30, 10.7, 49, 6], words: ['seeds'] },
  hummus: { name: 'Hummus', section: 'nuts', per100: [237, 7.5, 15, 17, 5], allergens: ['sesame'], words: ['tahini'], mayContain: ['chickpeas', 'garlic', 'lemon'] },

  // Frozen
  peas: { name: 'Frozen peas', section: 'frozen', per100: [77, 5.2, 13.6, 0.4, 4.5], words: ['peas', 'matar'] },
  berries: { name: 'Frozen mixed berries', section: 'frozen', per100: [50, 0.8, 12, 0.3, 4], words: ['berries', 'strawberries', 'blueberries', 'raspberries', 'blackberries'] },
  edamame: { name: 'Frozen edamame', section: 'frozen', per100: [121, 12, 9, 5, 5], allergens: ['soy'], words: ['edamame', 'soybeans'] },

  // Pantry basics
  oliveOil: { name: 'Olive oil', section: 'pantry', per100: [884, 0, 0, 100, 0], words: ['oil'] },
  soySauce: { name: 'Soy sauce', section: 'pantry', per100: [53, 8, 5, 0.6, 0.8], allergens: ['soy', 'gluten'] },
  cumin: { name: 'Ground cumin', section: 'pantry', per100: [375, 18, 44, 22, 11], words: ['cumin', 'jeera', 'spices'] },
  paprika: { name: 'Paprika', section: 'pantry', per100: [282, 14, 54, 13, 35], words: ['spices'] },
  turmeric: { name: 'Turmeric', section: 'pantry', per100: [312, 10, 67, 3, 23], words: ['haldi', 'spices'] },
  curryPowder: { name: 'Curry powder', section: 'pantry', per100: [325, 14, 56, 14, 53], words: ['spices'], mayContain: ['mustard', 'celery', 'chilli', 'coriander', 'fenugreek', 'black pepper', 'cumin', 'turmeric', 'garlic'] },
  oregano: { name: 'Dried oregano', section: 'pantry', per100: [265, 9, 69, 4, 43], words: ['oregano', 'herbs'] },
  cinnamon: { name: 'Cinnamon', section: 'pantry', per100: [247, 4, 81, 1.2, 53], words: ['spices'] },
};

// Everyday group words, so "nuts" or "seafood" typed in a box is understood.
export const FOOD_GROUPS = {
  nut: { allergens: ['peanuts', 'treeNuts'] },
  'tree nut': { allergens: ['treeNuts'] },
  dairy: { allergens: ['milk'] },
  lactose: { allergens: ['milk'] },
  gluten: { allergens: ['gluten'] },
  wheat: { allergens: ['gluten'] },
  soy: { allergens: ['soy'] },
  soya: { allergens: ['soy'] },
  sesame: { allergens: ['sesame'] },
  fish: { allergens: ['fish'] },
  seafood: { allergens: ['fish', 'shellfish'] },
  shellfish: { allergens: ['shellfish'] },
  meat: { ids: ['chicken', 'beef'] },
  legume: { ids: ['chickpeas', 'kidneyBeans', 'blackBeans', 'lentils', 'peas', 'greenBeans', 'edamame', 'tofu', 'soySauce', 'peanutButter', 'hummus'] },
  pulse: { ids: ['chickpeas', 'kidneyBeans', 'blackBeans', 'lentils', 'peas', 'hummus'] },
  citrus: { ids: ['lemon', 'hummus'] },
  nightshade: { ids: ['tomato', 'cannedTomato', 'potato', 'bellPepper', 'paprika', 'curryPowder'] },
};

// Extra words used for ALLERGIES only. Someone allergic to "milk" must also avoid yogurt and
// cheese, while someone who just dislikes milk may still enjoy them.
export const ALLERGY_WORDS = {
  milk: ['milk'], cheese: ['milk'], butter: ['milk'], yogurt: ['milk'], yoghurt: ['milk'], paneer: ['milk'], whey: ['milk'], casein: ['milk'],
  egg: ['eggs'], peanut: ['peanuts'], groundnut: ['peanuts'],
  almond: ['treeNuts'], cashew: ['treeNuts'], walnut: ['treeNuts'], hazelnut: ['treeNuts'], pistachio: ['treeNuts'], pecan: ['treeNuts'], macadamia: ['treeNuts'],
  celiac: ['gluten'], coeliac: ['gluten'], barley: ['gluten'], rye: ['gluten'], oat: ['gluten'],
  tofu: ['soy'], soybean: ['soy'], soyabean: ['soy'], edamame: ['soy'], tahini: ['sesame'],
  salmon: ['fish'], tuna: ['fish'], cod: ['fish'],
  prawn: ['shellfish'], shrimp: ['shellfish'], crab: ['shellfish'], lobster: ['shellfish'], crustacean: ['shellfish'], mollusc: ['shellfish'], mussel: ['shellfish'],
};

// Amounts are grams for ONE serving. slots: where the meal fits in the day.
export const RECIPES = [
  // Breakfast
  { id: 'berry-oats', name: 'Berry overnight oats', emoji: '🫐', slots: ['breakfast'], minutes: 5,
    items: { oats: 50, yogurt: 150, milk: 100, berries: 100, chia: 10 },
    steps: ['Mix the oats, yogurt, milk and chia in a jar.', 'Top with the berries and chill overnight.'] },
  { id: 'spinach-omelette', name: 'Spinach and tomato omelette', emoji: '🍳', slots: ['breakfast'], minutes: 10,
    items: { egg: 150, spinach: 60, tomato: 100, oliveOil: 5, bread: 40 },
    steps: ['Soften the tomato and spinach in the oil for 2 minutes.', 'Pour in the beaten eggs and cook until fully set.', 'Serve with the toast.'] },
  { id: 'pb-banana-toast', name: 'Peanut butter banana toast', emoji: '🍌', slots: ['breakfast'], minutes: 5,
    items: { bread: 80, peanutButter: 25, banana: 120 },
    steps: ['Toast the bread.', 'Spread with peanut butter and top with sliced banana.'] },
  { id: 'berry-quinoa', name: 'Warm berry quinoa bowl', emoji: '🥣', slots: ['breakfast'], minutes: 18,
    items: { quinoa: 50, banana: 100, berries: 80, chia: 10, pumpkinSeeds: 15 },
    steps: ['Rinse the quinoa, then simmer in water for 15 minutes.', 'Stir in the mashed banana and chia.', 'Top with berries and seeds.'] },
  { id: 'black-bean-hash', name: 'Black bean and pepper hash', emoji: '🥔', slots: ['breakfast'], minutes: 20,
    items: { potato: 200, blackBeans: 120, bellPepper: 80, onion: 50, oliveOil: 7, paprika: 2 },
    steps: ['Dice the potato small and fry in the oil for 10 minutes.', 'Add the onion, pepper and paprika for 5 minutes.', 'Stir in the beans until hot.'] },
  { id: 'tofu-scramble', name: 'Tofu scramble on toast', emoji: '🍞', slots: ['breakfast'], minutes: 10,
    items: { tofu: 150, tomato: 80, spinach: 50, bread: 40, oliveOil: 5, turmeric: 1, cumin: 1 },
    steps: ['Crumble the tofu into the hot oil with the spices for 4 minutes.', 'Add the tomato and spinach until soft.', 'Serve on the toast.'] },
  { id: 'apple-almond-yogurt', name: 'Yogurt with apple and almonds', emoji: '🍎', slots: ['breakfast'], minutes: 5,
    items: { yogurt: 200, apple: 150, almonds: 20, cinnamon: 1 },
    steps: ['Chop the apple and almonds.', 'Stir into the yogurt with the cinnamon.'] },
  { id: 'paneer-bhurji', name: 'Paneer bhurji with toast', emoji: '🧀', slots: ['breakfast'], minutes: 12,
    items: { paneer: 70, tomato: 100, onion: 60, bread: 40, oliveOil: 3, turmeric: 1, cumin: 1 },
    steps: ['Fry the onion, tomato and spices for 5 minutes.', 'Crumble in the paneer and heat through.', 'Serve with the toast.'] },

  // Lunch and dinner
  { id: 'chicken-quinoa', name: 'Lemon chicken quinoa bowl', emoji: '🥗', slots: ['lunch', 'dinner'], minutes: 25,
    items: { chicken: 150, quinoa: 60, cucumber: 100, tomato: 100, lemon: 20, oliveOil: 8 },
    steps: ['Simmer the quinoa for 15 minutes.', 'Fry the sliced chicken in half the oil until cooked through.', 'Toss everything with the lemon and remaining oil.'] },
  { id: 'chicken-curry', name: 'Chicken and spinach curry with rice', emoji: '🍛', slots: ['lunch', 'dinner'], minutes: 30,
    items: { chicken: 150, rice: 60, cannedTomato: 200, onion: 80, spinach: 80, garlic: 4, ginger: 5, oliveOil: 8, curryPowder: 5 },
    steps: ['Fry the onion, garlic, ginger and curry powder for 5 minutes.', 'Add the diced chicken, then the tomatoes. Simmer for 15 minutes.', 'Stir in the spinach and serve with the cooked rice.'] },
  { id: 'chicken-traybake', name: 'Paprika chicken traybake', emoji: '🍗', slots: ['lunch', 'dinner'], minutes: 35,
    items: { chicken: 160, sweetPotato: 200, broccoli: 120, bellPepper: 80, garlic: 4, oliveOil: 8, paprika: 2 },
    steps: ['Heat the oven to 200°C (390°F).', 'Roast the diced sweet potato in half the oil for 10 minutes.', 'Add everything else and roast for 20 minutes.'] },
  { id: 'chicken-wrap', name: 'Chicken hummus wrap', emoji: '🌯', slots: ['lunch', 'dinner'], minutes: 12,
    items: { chicken: 120, wrap: 60, hummus: 40, lettuce: 40, cucumber: 80, tomato: 60 },
    steps: ['Fry the sliced chicken until cooked through.', 'Spread the wrap with hummus, fill and roll.'] },
  { id: 'salmon-potatoes', name: 'Lemon salmon with potatoes and beans', emoji: '🐟', slots: ['lunch', 'dinner'], minutes: 25,
    items: { salmon: 130, potato: 250, greenBeans: 120, lemon: 20, oliveOil: 5 },
    steps: ['Boil the potatoes for 15 minutes, adding the beans for the last 5.', 'Fry the salmon in the oil for about 4 minutes a side.', 'Finish with the lemon.'] },
  { id: 'tuna-bean-salad', name: 'Tuna and bean salad', emoji: '🥗', slots: ['lunch', 'dinner'], minutes: 8,
    items: { tuna: 110, kidneyBeans: 150, onion: 30, tomato: 100, lettuce: 60, lemon: 20, oliveOil: 10 },
    steps: ['Drain the tuna and beans.', 'Toss with the chopped vegetables, lemon and oil.'] },
  { id: 'prawn-noodles', name: 'Prawn and broccoli noodles', emoji: '🍜', slots: ['lunch', 'dinner'], minutes: 15,
    items: { prawns: 160, riceNoodles: 60, bellPepper: 100, broccoli: 100, garlic: 4, ginger: 5, soySauce: 12, oliveOil: 8 },
    steps: ['Soak the noodles in hot water.', 'Stir-fry the vegetables, garlic and ginger for 4 minutes.', 'Add the prawns until pink, then the noodles and soy sauce.'] },
  { id: 'beef-chilli', name: 'Beef and bean chilli with rice', emoji: '🌶️', slots: ['lunch', 'dinner'], minutes: 35,
    items: { beef: 120, kidneyBeans: 80, cannedTomato: 200, onion: 80, rice: 50, cumin: 2, paprika: 2, oliveOil: 5 },
    steps: ['Brown the beef with the onion and spices.', 'Add the tomatoes and beans. Simmer for 20 minutes.', 'Serve with the cooked rice.'] },
  { id: 'egg-fried-rice', name: 'Egg fried rice with peas', emoji: '🍚', slots: ['lunch', 'dinner'], minutes: 20,
    items: { egg: 100, rice: 60, peas: 80, carrot: 60, soySauce: 10, garlic: 4, oliveOil: 6 },
    steps: ['Cook the rice and drain well.', 'Fry the carrot, peas and garlic for 4 minutes, then add the rice.', 'Push aside, scramble the eggs until set, then mix with the soy sauce.'] },
  { id: 'dal-rice', name: 'Red lentil dal with rice', emoji: '🍲', slots: ['lunch', 'dinner'], minutes: 30,
    items: { lentils: 70, rice: 50, cannedTomato: 150, onion: 80, spinach: 80, garlic: 4, ginger: 5, turmeric: 1, cumin: 2, oliveOil: 8 },
    steps: ['Fry the onion, garlic, ginger and spices for 5 minutes.', 'Add the rinsed lentils, tomatoes and water. Simmer for 20 minutes.', 'Stir in the spinach and serve with the cooked rice.'] },
  { id: 'chana-masala', name: 'Chana masala with rice', emoji: '🍛', slots: ['lunch', 'dinner'], minutes: 25,
    items: { chickpeas: 180, cannedTomato: 200, onion: 80, spinach: 60, rice: 50, garlic: 4, ginger: 5, cumin: 2, turmeric: 1, oliveOil: 8 },
    steps: ['Fry the onion, garlic, ginger and spices for 5 minutes.', 'Add the tomatoes and chickpeas. Simmer for 15 minutes.', 'Stir in the spinach and serve with the cooked rice.'] },
  { id: 'palak-paneer', name: 'Palak paneer with rice', emoji: '🥬', slots: ['lunch', 'dinner'], minutes: 25,
    items: { paneer: 90, spinach: 200, onion: 80, tomato: 80, garlic: 4, rice: 45, cumin: 2, oliveOil: 3 },
    steps: ['Fry the onion, garlic and cumin, then add the tomato and spinach.', 'Blend or mash to a sauce.', 'Add the paneer to warm through and serve with the cooked rice.'] },
  { id: 'paneer-wrap', name: 'Paneer and pepper wrap', emoji: '🌯', slots: ['lunch', 'dinner'], minutes: 15,
    items: { paneer: 80, wrap: 60, bellPepper: 100, onion: 60, yogurt: 40, lettuce: 30, paprika: 2, oliveOil: 2 },
    steps: ['Fry the paneer, pepper, onion and paprika for 8 minutes.', 'Fill the wrap with lettuce, yogurt and the paneer mix.'] },
  { id: 'feta-quinoa', name: 'Chickpea, feta and quinoa salad', emoji: '🥙', slots: ['lunch', 'dinner'], minutes: 20,
    items: { quinoa: 50, chickpeas: 120, feta: 40, cucumber: 100, tomato: 100, lemon: 20, oliveOil: 5 },
    steps: ['Simmer the quinoa for 15 minutes and cool.', 'Toss with everything else.'] },
  { id: 'tofu-stir-fry', name: 'Tofu and broccoli stir-fry', emoji: '🥦', slots: ['lunch', 'dinner'], minutes: 20,
    items: { tofu: 180, broccoli: 150, carrot: 70, rice: 55, soySauce: 15, garlic: 4, ginger: 5, oliveOil: 5 },
    steps: ['Fry the cubed tofu in the oil until golden.', 'Add the vegetables, garlic and ginger for 5 minutes.', 'Stir in the soy sauce and serve with the cooked rice.'] },
  { id: 'sweet-potato-bowl', name: 'Black bean and sweet potato bowl', emoji: '🍠', slots: ['lunch', 'dinner'], minutes: 30,
    items: { blackBeans: 160, sweetPotato: 200, avocado: 50, lettuce: 50, tomato: 80, lemon: 20, paprika: 2, oliveOil: 4 },
    steps: ['Roast the diced sweet potato with the oil and paprika for 25 minutes at 200°C (390°F).', 'Warm the beans and build the bowl.', 'Top with avocado and lemon.'] },
  { id: 'lentil-bolognese', name: 'Lentil bolognese', emoji: '🍝', slots: ['lunch', 'dinner'], minutes: 30,
    items: { pasta: 65, lentils: 45, cannedTomato: 200, onion: 60, carrot: 60, mushroom: 60, garlic: 4, oregano: 1, oliveOil: 6 },
    steps: ['Fry the chopped vegetables and garlic for 6 minutes.', 'Add the lentils, tomatoes, oregano and a little water. Simmer for 20 minutes.', 'Serve over the cooked pasta.'] },
  { id: 'aloo-gobi', name: 'Cauliflower, potato and pea curry', emoji: '🥘', slots: ['lunch', 'dinner'], minutes: 30,
    items: { cauliflower: 200, potato: 200, peas: 100, onion: 80, cannedTomato: 100, ginger: 5, curryPowder: 5, oliveOil: 8 },
    steps: ['Fry the onion, ginger and curry powder for 5 minutes.', 'Add the potato, tomatoes and a little water. Cover for 10 minutes.', 'Add the cauliflower and peas for 10 minutes.'] },

  // Snacks
  { id: 'apple-almonds', name: 'Apple and almonds', emoji: '🍏', slots: ['snack'], minutes: 2,
    items: { apple: 150, almonds: 15 }, steps: ['Slice the apple and eat with the almonds.'] },
  { id: 'yogurt-berries', name: 'Greek yogurt and berries', emoji: '🍓', slots: ['snack'], minutes: 2,
    items: { yogurt: 150, berries: 80 }, steps: ['Top the yogurt with the berries.'] },
  { id: 'hummus-carrots', name: 'Carrot sticks and hummus', emoji: '🥕', slots: ['snack'], minutes: 5,
    items: { hummus: 45, carrot: 100 }, steps: ['Cut the carrots into sticks and dip.'] },
  { id: 'banana-seeds', name: 'Banana and pumpkin seeds', emoji: '🍌', slots: ['snack'], minutes: 1,
    items: { banana: 100, pumpkinSeeds: 12 }, steps: ['Eat the banana with a small handful of seeds.'] },
  { id: 'edamame', name: 'Lemon edamame', emoji: '🫛', slots: ['snack'], minutes: 5,
    items: { edamame: 120, lemon: 10 }, steps: ['Boil the edamame for 4 minutes and squeeze over the lemon.'] },
  { id: 'egg-cucumber', name: 'Boiled eggs and cucumber', emoji: '🥚', slots: ['snack'], minutes: 10,
    items: { egg: 100, cucumber: 100 }, steps: ['Boil the eggs for 9 to 10 minutes, until firm.', 'Serve with sliced cucumber.'] },
  { id: 'roast-chickpeas', name: 'Crunchy paprika chickpeas', emoji: '🥜', slots: ['snack'], minutes: 25,
    items: { chickpeas: 100, oliveOil: 3, paprika: 1 }, steps: ['Dry the chickpeas and toss with the oil and paprika.', 'Roast for 25 minutes at 200°C (390°F).'] },
  { id: 'apple-pb', name: 'Apple with peanut butter', emoji: '🍎', slots: ['snack'], minutes: 2,
    items: { apple: 150, peanutButter: 12 }, steps: ['Slice the apple and dip.'] },
];
