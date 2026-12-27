// Built-in food list. Values are per serving and rounded.
// Single ingredients use typical values from standard food composition tables;
// restaurant dishes (marked `estimate`) vary a lot by recipe and portion, so the
// app always lets users adjust any number before or after logging.
import { NUTRIENT_KEYS } from "./nutrients.js";

// Column order for the numbers below:
// calories, protein g, carbs g, fat g, fiber g, sugar g, sodium mg, potassium mg, calcium mg, iron mg, vitamin C mg
const food = (id, name, category, serving, values, extra = {}) => ({
  id: `b:${id}`,
  name,
  category,
  serving, // { amount, unit, label }
  nutrients: Object.fromEntries(NUTRIENT_KEYS.map((k, i) => [k, values[i] ?? 0])),
  source: "builtin",
  ...extra,
});

const s = (amount, unit, label) => ({ amount, unit, label });

export const FOOD_CATEGORIES = [
  "Grains & staples",
  "Protein",
  "Dairy & alternatives",
  "Fruit",
  "Vegetables",
  "Thai dishes",
  "Filipino dishes",
  "Fast food",
  "Snacks & sweets",
  "Drinks",
  "Fats & oils",
];

export const FOODS = [
  // Grains & staples
  food("jasmine-rice", "Jasmine rice, cooked", "Grains & staples", s(1, "cup", "1 cup (158 g)"), [205, 4.3, 44.5, 0.4, 0.6, 0.1, 2, 55, 16, 0.3, 0], { aliases: ["white rice", "khao suay"] }),
  food("brown-rice", "Brown rice, cooked", "Grains & staples", s(1, "cup", "1 cup (195 g)"), [216, 5, 44.8, 1.8, 3.5, 0.7, 10, 84, 20, 0.8, 0]),
  food("sticky-rice", "Sticky rice, cooked", "Grains & staples", s(1, "cup", "1 cup (174 g)"), [169, 3.5, 36.7, 0.3, 1.7, 0.1, 9, 17, 3, 0.2, 0], { aliases: ["glutinous rice", "khao niao"] }),
  food("oats", "Rolled oats, dry", "Grains & staples", s(40, "g", "½ cup (40 g)"), [150, 5.3, 27, 2.6, 4, 0.4, 2, 147, 21, 1.7, 0], { aliases: ["oatmeal", "porridge"] }),
  food("wholewheat-bread", "Whole-wheat bread", "Grains & staples", s(1, "slice", "1 slice (32 g)"), [81, 4, 13.8, 1.1, 1.9, 1.4, 146, 81, 52, 0.8, 0], { aliases: ["toast"] }),
  food("white-bread", "White bread", "Grains & staples", s(1, "slice", "1 slice (25 g)"), [67, 1.9, 12.7, 0.8, 0.6, 1.4, 120, 25, 36, 0.9, 0], { aliases: ["toast", "pandesal"] }),
  food("spaghetti", "Spaghetti, cooked", "Grains & staples", s(1, "cup", "1 cup (140 g)"), [221, 8.1, 43.2, 1.3, 2.5, 0.8, 1, 63, 10, 1.8, 0], { aliases: ["pasta"] }),
  food("rice-noodles", "Rice noodles, cooked", "Grains & staples", s(1, "cup", "1 cup (176 g)"), [190, 1.6, 42.2, 0.4, 1.8, 0, 33, 7, 7, 0.2, 0], { aliases: ["sen lek", "bihon"] }),
  food("quinoa", "Quinoa, cooked", "Grains & staples", s(1, "cup", "1 cup (185 g)"), [222, 8.1, 39.4, 3.6, 5.2, 1.6, 13, 318, 31, 2.8, 0]),
  food("sweet-potato", "Sweet potato, baked", "Grains & staples", s(1, "piece", "1 medium (114 g)"), [103, 2.3, 23.6, 0.2, 3.8, 7.4, 41, 542, 43, 0.8, 22.3], { aliases: ["kamote"] }),
  food("potato", "Potato, baked with skin", "Grains & staples", s(1, "piece", "1 medium (173 g)"), [161, 4.3, 36.6, 0.2, 3.8, 2, 17, 926, 26, 1.9, 16.6]),

  // Protein
  food("chicken-breast", "Chicken breast, grilled", "Protein", s(100, "g", "100 g"), [165, 31, 0, 3.6, 0, 0, 74, 256, 15, 1, 0]),
  food("chicken-thigh", "Chicken thigh, roasted (no skin)", "Protein", s(100, "g", "100 g"), [209, 26, 0, 10.9, 0, 0, 95, 269, 12, 1.3, 0]),
  food("egg-boiled", "Egg, boiled", "Protein", s(1, "piece", "1 large (50 g)"), [78, 6.3, 0.6, 5.3, 0, 0.6, 62, 63, 25, 0.6, 0], { aliases: ["hard-boiled egg", "khai tom"] }),
  food("egg-fried", "Egg, fried", "Protein", s(1, "piece", "1 large (46 g)"), [90, 6.3, 0.4, 6.8, 0, 0.2, 95, 70, 28, 0.9, 0], { aliases: ["khai dao", "sunny side up"] }),
  food("salmon", "Salmon, cooked", "Protein", s(100, "g", "100 g"), [206, 22.1, 0, 12.4, 0, 0, 61, 384, 15, 0.3, 3.7]),
  food("tuna-canned", "Tuna, canned in water (drained)", "Protein", s(100, "g", "100 g"), [116, 25.5, 0, 0.8, 0, 0, 338, 237, 14, 1.5, 0]),
  food("beef-lean", "Lean ground beef 90%, cooked", "Protein", s(100, "g", "100 g"), [217, 26.1, 0, 11.7, 0, 0, 76, 382, 12, 2.7, 0]),
  food("pork-tenderloin", "Pork tenderloin, roasted", "Protein", s(100, "g", "100 g"), [143, 26.2, 0, 3.5, 0, 0, 57, 421, 6, 1, 0]),
  food("shrimp", "Shrimp, cooked", "Protein", s(100, "g", "100 g"), [99, 24, 0.2, 0.3, 0, 0, 224, 259, 70, 0.5, 0], { aliases: ["prawns", "goong", "hipon"] }),
  food("tofu-firm", "Tofu, firm", "Protein", s(100, "g", "100 g"), [144, 17.3, 2.8, 8.7, 2.3, 0.6, 14, 237, 683, 2.7, 0], { aliases: ["tokwa", "tao hu"] }),
  food("lentils", "Lentils, cooked", "Protein", s(1, "cup", "1 cup (198 g)"), [230, 17.9, 39.9, 0.8, 15.6, 3.6, 4, 731, 38, 6.6, 3]),
  food("black-beans", "Black beans, cooked", "Protein", s(1, "cup", "1 cup (172 g)"), [227, 15.2, 40.8, 0.9, 15, 0.6, 2, 611, 46, 3.6, 0]),
  food("chickpeas", "Chickpeas, cooked", "Protein", s(1, "cup", "1 cup (164 g)"), [269, 14.5, 45, 4.2, 12.5, 7.9, 11, 477, 80, 4.7, 2.1], { aliases: ["garbanzo"] }),
  food("whey", "Whey protein powder", "Protein", s(1, "scoop", "1 scoop (30 g)"), [120, 24, 3, 1.5, 0, 2, 60, 150, 120, 0.5, 0], { aliases: ["protein shake"], estimate: true }),
  food("peanut-butter", "Peanut butter", "Protein", s(2, "tbsp", "2 tbsp (32 g)"), [191, 7.1, 7.7, 16.4, 1.6, 3, 152, 179, 15, 0.6, 0]),
  food("almonds", "Almonds", "Protein", s(28, "g", "1 oz (28 g)"), [164, 6, 6.1, 14.2, 3.5, 1.2, 0, 208, 76, 1, 0], { aliases: ["nuts"] }),

  // Dairy & alternatives
  food("greek-yogurt", "Greek yogurt, plain nonfat", "Dairy & alternatives", s(170, "g", "1 cup (170 g)"), [100, 17.3, 6.1, 0.7, 0, 5.5, 61, 240, 187, 0.1, 0]),
  food("milk-2", "Milk, 2% fat", "Dairy & alternatives", s(1, "cup", "1 cup (244 ml)"), [122, 8.1, 11.7, 4.8, 0, 12.3, 115, 342, 293, 0, 0]),
  food("soy-milk", "Soy milk, unsweetened", "Dairy & alternatives", s(1, "cup", "1 cup (243 ml)"), [80, 7, 4, 4, 1, 1, 90, 300, 300, 1.1, 0], { estimate: true }),
  food("cheddar", "Cheddar cheese", "Dairy & alternatives", s(28, "g", "1 slice (28 g)"), [115, 6.5, 0.4, 9.5, 0, 0.1, 180, 21, 199, 0.2, 0], { aliases: ["cheese"] }),

  // Fruit
  food("banana", "Banana", "Fruit", s(1, "piece", "1 medium (118 g)"), [105, 1.3, 27, 0.4, 3.1, 14.4, 1, 422, 6, 0.3, 10.3], { aliases: ["kluay", "saging"] }),
  food("apple", "Apple", "Fruit", s(1, "piece", "1 medium (182 g)"), [95, 0.5, 25.1, 0.3, 4.4, 18.9, 2, 195, 11, 0.2, 8.4]),
  food("orange", "Orange", "Fruit", s(1, "piece", "1 medium (131 g)"), [62, 1.2, 15.4, 0.2, 3.1, 12.2, 0, 237, 52, 0.1, 69.7]),
  food("mango", "Mango", "Fruit", s(1, "cup", "1 cup sliced (165 g)"), [99, 1.4, 24.7, 0.6, 2.6, 22.5, 2, 277, 18, 0.3, 60.1], { aliases: ["mamuang", "mangga"] }),
  food("papaya", "Papaya", "Fruit", s(1, "cup", "1 cup cubes (145 g)"), [62, 0.7, 15.7, 0.4, 2.5, 11.3, 12, 264, 29, 0.4, 88.3]),
  food("pineapple", "Pineapple", "Fruit", s(1, "cup", "1 cup chunks (165 g)"), [82, 0.9, 21.6, 0.2, 2.3, 16.3, 2, 180, 21, 0.5, 78.9]),
  food("watermelon", "Watermelon", "Fruit", s(1, "cup", "1 cup diced (152 g)"), [46, 0.9, 11.5, 0.2, 0.6, 9.4, 2, 170, 11, 0.4, 12.3]),
  food("strawberries", "Strawberries", "Fruit", s(1, "cup", "1 cup halves (152 g)"), [49, 1, 11.7, 0.5, 3, 7.4, 2, 233, 24, 0.6, 89.4]),
  food("blueberries", "Blueberries", "Fruit", s(1, "cup", "1 cup (148 g)"), [84, 1.1, 21.4, 0.5, 3.6, 14.7, 1, 114, 9, 0.4, 14.4]),
  food("avocado", "Avocado", "Fruit", s(100, "g", "½ fruit (100 g)"), [160, 2, 8.5, 14.7, 6.7, 0.7, 7, 485, 12, 0.6, 10]),
  food("guava", "Guava", "Fruit", s(1, "piece", "1 fruit (55 g)"), [37, 1.4, 7.9, 0.5, 3, 4.9, 1, 229, 10, 0.1, 126], { aliases: ["farang", "bayabas"] }),

  // Vegetables
  food("broccoli", "Broccoli, steamed", "Vegetables", s(1, "cup", "1 cup (156 g)"), [55, 3.7, 11.2, 0.6, 5.1, 2.2, 64, 457, 62, 1, 101]),
  food("spinach", "Spinach, raw", "Vegetables", s(1, "cup", "1 cup (30 g)"), [7, 0.9, 1.1, 0.1, 0.7, 0.1, 24, 167, 30, 0.8, 8.4]),
  food("garden-salad", "Garden salad, no dressing", "Vegetables", s(1, "bowl", "1 bowl (100 g)"), [20, 1.2, 3.6, 0.2, 1.8, 1.8, 25, 250, 30, 0.7, 15], { estimate: true }),
  food("carrot", "Carrot, raw", "Vegetables", s(1, "piece", "1 medium (61 g)"), [25, 0.6, 5.8, 0.1, 1.7, 2.9, 42, 195, 20, 0.2, 3.6]),
  food("cucumber", "Cucumber", "Vegetables", s(1, "cup", "1 cup sliced (104 g)"), [16, 0.7, 3.8, 0.1, 0.5, 1.7, 2, 152, 17, 0.3, 2.9]),
  food("tomato", "Tomato", "Vegetables", s(1, "piece", "1 medium (123 g)"), [22, 1.1, 4.8, 0.2, 1.5, 3.2, 6, 292, 12, 0.3, 16.9]),

  // Thai dishes (typical restaurant portions)
  food("pad-thai", "Pad Thai with shrimp", "Thai dishes", s(1, "plate", "1 plate (~300 g)"), [600, 24, 75, 22, 3, 20, 1300, 300, 100, 3, 5], { estimate: true }),
  food("pad-kra-pao", "Pad kra pao chicken with rice", "Thai dishes", s(1, "plate", "1 plate (~400 g)"), [650, 30, 80, 22, 2, 8, 1400, 450, 50, 3, 5], { estimate: true, aliases: ["kaprao", "krapao", "holy basil chicken"] }),
  food("green-curry", "Green curry with chicken (no rice)", "Thai dishes", s(1, "bowl", "1 bowl (~250 g)"), [350, 20, 10, 26, 2, 6, 1000, 400, 50, 2, 5], { estimate: true, aliases: ["kaeng khiao wan"] }),
  food("tom-yum", "Tom yum goong (clear)", "Thai dishes", s(1, "bowl", "1 bowl (~300 g)"), [120, 14, 8, 3.5, 1, 4, 1400, 400, 60, 1, 15], { estimate: true, aliases: ["tom yam"] }),
  food("som-tam", "Som tam (green papaya salad)", "Thai dishes", s(1, "plate", "1 plate (~150 g)"), [150, 4, 25, 4, 4, 15, 1100, 350, 60, 1, 60], { estimate: true, aliases: ["papaya salad"] }),
  food("khao-man-gai", "Khao man gai (chicken rice)", "Thai dishes", s(1, "plate", "1 plate (~350 g)"), [600, 30, 70, 22, 1, 3, 1200, 350, 30, 2, 2], { estimate: true, aliases: ["hainanese chicken rice"] }),
  food("khao-pad", "Fried rice with chicken", "Thai dishes", s(1, "plate", "1 plate (~300 g)"), [550, 20, 75, 18, 2, 3, 1100, 250, 40, 2, 5], { estimate: true, aliases: ["khao pad gai"] }),
  food("massaman", "Massaman curry with chicken", "Thai dishes", s(1, "bowl", "1 bowl (~250 g)"), [450, 22, 25, 30, 3, 10, 900, 600, 50, 2, 10], { estimate: true }),
  food("larb-gai", "Larb gai (minced chicken salad)", "Thai dishes", s(1, "plate", "1 plate (~200 g)"), [250, 25, 10, 12, 2, 3, 900, 400, 40, 2, 10], { estimate: true, aliases: ["laab"] }),
  food("moo-ping", "Moo ping (grilled pork skewers)", "Thai dishes", s(3, "piece", "3 skewers (~90 g)"), [250, 18, 8, 16, 0, 7, 500, 250, 10, 1, 0], { estimate: true }),
  food("mango-sticky-rice", "Mango sticky rice", "Thai dishes", s(1, "serving", "1 serving (~250 g)"), [450, 6, 80, 14, 3, 40, 200, 300, 20, 1, 40], { estimate: true, aliases: ["khao niao mamuang"] }),

  // Filipino dishes
  food("chicken-adobo", "Chicken adobo (no rice)", "Filipino dishes", s(1, "serving", "1 serving (~200 g)"), [400, 30, 5, 28, 0, 2, 1300, 350, 30, 2, 2], { estimate: true }),
  food("sinigang", "Sinigang na baboy", "Filipino dishes", s(1, "bowl", "1 bowl (~400 g)"), [300, 20, 15, 18, 3, 5, 1100, 600, 60, 2, 30], { estimate: true }),
  food("pancit-canton", "Pancit canton", "Filipino dishes", s(1, "plate", "1 plate (~250 g)"), [450, 18, 60, 15, 3, 6, 1300, 300, 40, 2, 10], { estimate: true }),
  food("tapsilog", "Tapsilog (beef, garlic rice, egg)", "Filipino dishes", s(1, "plate", "1 plate"), [750, 35, 80, 30, 1, 8, 1500, 450, 50, 4, 2], { estimate: true }),
  food("lumpia", "Lumpia shanghai", "Filipino dishes", s(5, "piece", "5 pieces (~100 g)"), [300, 10, 20, 20, 1, 2, 450, 200, 20, 1, 1], { estimate: true, aliases: ["spring rolls"] }),

  // Fast food
  food("cheeseburger", "Cheeseburger, single patty", "Fast food", s(1, "piece", "1 burger"), [300, 15, 33, 13, 2, 7, 720, 230, 150, 2.7, 0], { estimate: true, aliases: ["burger"] }),
  food("pizza", "Cheese pizza", "Fast food", s(1, "slice", "1 slice (107 g)"), [285, 12.2, 35.7, 10.4, 2.5, 3.8, 640, 184, 201, 2.6, 0]),
  food("fries", "French fries", "Fast food", s(1, "serving", "Medium (~117 g)"), [365, 4, 48, 17, 4.5, 0.3, 246, 680, 20, 1, 5], { estimate: true }),
  food("instant-noodles", "Instant noodles with seasoning", "Fast food", s(1, "pack", "1 pack"), [380, 8, 52, 15, 2, 2, 1600, 120, 20, 3, 0], { estimate: true, aliases: ["mama", "ramen"] }),

  // Snacks & sweets
  food("dark-chocolate", "Dark chocolate 70–85%", "Snacks & sweets", s(28, "g", "1 oz (28 g)"), [170, 2.2, 13, 12.1, 3.1, 6.8, 6, 203, 20, 3.4, 0]),
  food("potato-chips", "Potato chips", "Snacks & sweets", s(28, "g", "1 oz (28 g)"), [152, 2, 15, 9.8, 1.3, 0.1, 147, 465, 7, 0.5, 5.3], { aliases: ["crisps"] }),
  food("granola-bar", "Granola bar", "Snacks & sweets", s(1, "piece", "1 bar (24 g)"), [110, 2, 18, 4, 1.5, 7, 75, 70, 10, 0.6, 0], { estimate: true }),

  // Drinks
  food("coffee", "Coffee, black", "Drinks", s(1, "cup", "1 cup (240 ml)"), [2, 0.3, 0, 0, 0, 0, 5, 116, 5, 0, 0], { aliases: ["americano"] }),
  food("latte", "Latte with whole milk", "Drinks", s(1, "cup", "12 oz (355 ml)"), [180, 10, 15, 9, 0, 15, 140, 400, 340, 0.1, 0], { estimate: true }),
  food("thai-iced-tea", "Thai iced tea", "Drinks", s(1, "glass", "1 glass (350 ml)"), [240, 3, 40, 8, 0, 38, 80, 150, 120, 0, 0], { estimate: true, aliases: ["cha yen"] }),
  food("orange-juice", "Orange juice", "Drinks", s(1, "cup", "1 cup (248 ml)"), [112, 1.7, 25.8, 0.5, 0.5, 20.8, 2, 496, 27, 0.5, 124]),
  food("cola", "Cola", "Drinks", s(1, "can", "1 can (355 ml)"), [140, 0, 39, 0, 0, 39, 45, 0, 0, 0, 0], { aliases: ["soda", "coke"] }),
  food("beer", "Beer, regular", "Drinks", s(1, "can", "1 can (355 ml)"), [153, 1.6, 12.6, 0, 0, 0, 14, 96, 14, 0.1, 0]),
  food("coconut-water", "Coconut water", "Drinks", s(1, "cup", "1 cup (240 ml)"), [46, 1.7, 8.9, 0.5, 2.6, 6.3, 252, 600, 58, 0.7, 5.8], { aliases: ["buko juice"] }),

  // Fats & oils
  food("olive-oil", "Olive oil", "Fats & oils", s(1, "tbsp", "1 tbsp (13.5 g)"), [119, 0, 0, 13.5, 0, 0, 0, 0, 0, 0.1, 0], { aliases: ["oil"] }),
];

export const foodById = new Map(FOODS.map((f) => [f.id, f]));

/** Case-insensitive search over names and aliases; prefix matches rank first. */
export function searchBuiltinFoods(query = "", category, limit = 30) {
  const q = query.trim().toLowerCase();
  let list = category ? FOODS.filter((f) => f.category === category) : FOODS;
  if (!q) return list.slice(0, limit);
  const scored = [];
  for (const f of list) {
    const names = [f.name, ...(f.aliases || [])].map((n) => n.toLowerCase());
    let score = -1;
    for (const n of names) {
      if (n.startsWith(q)) score = Math.max(score, 3);
      else if (n.split(/[\s,()–-]+/).some((w) => w.startsWith(q))) score = Math.max(score, 2);
      else if (n.includes(q)) score = Math.max(score, 1);
    }
    if (score > 0) scored.push({ f, score });
  }
  scored.sort((a, b) => b.score - a.score || a.f.name.localeCompare(b.f.name));
  list = scored.map((x) => x.f);
  return list.slice(0, limit);
}
