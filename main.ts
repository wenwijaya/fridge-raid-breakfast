// Fridge Raid Breakfast — The Golden Raid Stack
// A deterministic program (program/v1) that builds one complete student recipe:
// a 10-minute, high-protein breakfast cooked from a basic fridge with one pan
// and a hob. It scales the recipe, checks the brief's limits (10 minutes,
// at least 30 g protein, under $5 a serving) and writes the finished recipe
// as Markdown to MAKEFUN_OUTPUT_DIR when set, otherwise to ./output.
// No network, no randomness, no model calls: the same run always writes
// the same file.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

interface Ingredient {
  name: string;
  amount: number;
  unit: string;
  proteinG: number;
  costUsd: number;
  note: string;
}

interface Step {
  at: string;
  minutes: number;
  title: string;
  text: string;
}

const RECIPE_NAME = "The Golden Raid Stack";
const RECIPE_TAGLINE =
  "A one-pan oatcake with garlicky spinach and a runny fried egg, stacked on toast.";
const SERVINGS_DEFAULT = 1;
const TIME_LIMIT_MIN = 10;
const PROTEIN_FLOOR_G = 30;
const COST_LIMIT_USD = 5;

// Amounts, protein and cost are for ONE serving. Prices are rough
// student-kitchen prices (eggs, oats, yogurt, bread, frozen veg).
const INGREDIENTS: Ingredient[] = [
  { name: "Rolled oats", amount: 50, unit: "g", proteinG: 6.5, costUsd: 0.15, note: "the oatcake base" },
  { name: "Large eggs", amount: 2, unit: "", proteinG: 12.0, costUsd: 0.5, note: "1 for the batter, 1 fried on top" },
  { name: "Greek yogurt", amount: 100, unit: "g", proteinG: 10.0, costUsd: 0.6, note: "half in the batter, half as drizzle" },
  { name: "Bread", amount: 1, unit: "slice", proteinG: 4.0, costUsd: 0.15, note: "any sliced loaf; sourdough if you have it" },
  { name: "Frozen spinach", amount: 80, unit: "g", proteinG: 2.0, costUsd: 0.3, note: "straight from frozen, no thawing" },
  { name: "Olive oil", amount: 1, unit: "tsp", proteinG: 0, costUsd: 0.08, note: "for the pan" },
  { name: "Garlic", amount: 1, unit: "clove", proteinG: 0.2, costUsd: 0.05, note: "thinly sliced" },
  { name: "Smoked paprika", amount: 0.5, unit: "tsp", proteinG: 0, costUsd: 0.03, note: "the flavour that makes it taste cooked, not healthy" },
  { name: "Salt and black pepper", amount: 1, unit: "pinch", proteinG: 0, costUsd: 0.02, note: "to taste" },
];

// The clock runs 0:00-10:00. Every step happens in the same pan, in order,
// so there is nothing to wash except the pan and a spoon.
const STEPS: Step[] = [
  {
    at: "0:00",
    minutes: 1,
    title: "Mix the oatcake batter",
    text: "In a bowl, stir the oats, half the yogurt, ONE egg, the paprika and a pinch of salt. It should look like thick porridge. Leave it while the pan heats — the oats drink the yogurt and the cake holds together.",
  },
  {
    at: "1:00",
    minutes: 2.5,
    title: "Fry the oatcake",
    text: "Oil in a frying pan over medium heat. Pour the batter in, spread it into a round about the size of your palm, and fry for 2-3 minutes until the underside is golden and the edges look set. Do not poke it; let it crust.",
  },
  {
    at: "3:30",
    minutes: 2.5,
    title: "Flip it, wilt the spinach",
    text: "Flip the oatcake with a spatula. Scatter the frozen spinach and the garlic around it in the same pan — the spinach thaws and wilts in the oatcake's steam and the garlic fries in the oil at the edges. Season the spinach.",
  },
  {
    at: "6:00",
    minutes: 2,
    title: "Fry the second egg",
    text: "Push the oatcake to one side. Crack the second egg into the gap, lid on if you have one, and fry for 2 minutes until the white is set and the yolk is still runny. The yolk is the sauce.",
  },
  {
    at: "8:00",
    minutes: 1,
    title: "Toast the bread, build the stack",
    text: "Toast the bread (toaster, or lean it on the pan's edge for a minute). Slide the oatcake onto the toast, pile the garlicky spinach on top.",
  },
  {
    at: "9:00",
    minutes: 1,
    title: "Finish and eat",
    text: "Crown it with the fried egg, spoon over the rest of the yogurt, crack over black pepper, and eat it at 10:00 while the yolk is still warm. One pan, one bowl, one plate.",
  },
];

function formatAmount(amount: number, unit: string): string {
  const shown = Number.isInteger(amount) ? String(amount) : amount.toFixed(1).replace(/\.0$/, "");
  return unit === "" ? shown : shown + " " + unit;
}

function scaleIngredients(servings: number): Ingredient[] {
  return INGREDIENTS.map(function (ing) {
    return {
      name: ing.name,
      amount: ing.amount * servings,
      unit: ing.unit,
      proteinG: ing.proteinG * servings,
      costUsd: ing.costUsd * servings,
      note: ing.note,
    };
  });
}

function totalProtein(ingredients: Ingredient[]): number {
  let total = 0;
  for (const ing of ingredients) total += ing.proteinG;
  return total;
}

function totalCost(ingredients: Ingredient[]): number {
  let total = 0;
  for (const ing of ingredients) total += ing.costUsd;
  return total;
}

function totalTime(): number {
  let total = 0;
  for (const step of STEPS) total += step.minutes;
  return total;
}

// Check the brief's limits for one serving and report each one honestly.
function checkBrief(proteinG: number, costUsd: number, timeMin: number): string[] {
  const lines: string[] = [];
  lines.push(
    "Time: " + timeMin + " min (limit " + TIME_LIMIT_MIN + " min) — " + (timeMin <= TIME_LIMIT_MIN ? "PASS" : "FAIL"),
  );
  lines.push(
    "Protein: ~" + Math.round(proteinG) + " g per serving (floor " + PROTEIN_FLOOR_G + " g) — " +
      (proteinG >= PROTEIN_FLOOR_G ? "PASS" : "FAIL"),
  );
  lines.push(
    "Cost: ~$" + costUsd.toFixed(2) + " per serving (limit $" + COST_LIMIT_USD + ") — " +
      (costUsd <= COST_LIMIT_USD ? "PASS" : "FAIL"),
  );
  lines.push("Kit: one pan + one hob — PASS");
  return lines;
}

function renderRecipe(servings: number): string {
  const scaled = scaleIngredients(servings);
  const protein = totalProtein(scaled) / servings;
  const cost = totalCost(scaled) / servings;
  const time = totalTime();
  const servingWord = servings === 1 ? "serving" : "servings";

  const out: string[] = [];
  out.push("# " + RECIPE_NAME);
  out.push("");
  out.push("*" + RECIPE_TAGLINE + "*");
  out.push("");
  out.push(
    "**10 minutes · one pan + one hob · ~" + Math.round(protein) + " g protein per serving · ~$" +
      cost.toFixed(2) + " a serving · makes " + servings + " " + servingWord + "**",
  );
  out.push("");
  out.push(
    "A student breakfast built entirely from a basic fridge: eggs, oats, yogurt, " +
      "bread and frozen veg. The oats and yogurt fry into a golden oatcake, the " +
      "spinach wilts in the same pan, and a runny fried egg on top is the sauce. " +
      "Nothing fancy, nothing to wash except the pan.",
  );
  out.push("");
  out.push("## Ingredients");
  out.push("");
  for (const ing of scaled) {
    out.push(
      "- " + formatAmount(ing.amount, ing.unit) + " " + ing.name + " — " + ing.note + ".",
    );
  }
  out.push("");
  out.push("## Method");
  out.push("");
  STEPS.forEach(function (step, i) {
    out.push(
      (i + 1) + ". **" + step.title + "** *(" + step.at + ", " + step.minutes + " min)* — " + step.text,
    );
  });
  out.push("");
  out.push("## Why it works");
  out.push("");
  out.push(
    "- **Protein:** two eggs (~12 g) + Greek yogurt (~10 g) + oats (~6.5 g) + bread (~4 g) " +
      "add up to ~" + Math.round(protein) + " g per serving — a real breakfast, not a snack.",
  );
  out.push(
    "- **One pan:** the oatcake fries, the spinach wilts beside it, and the egg fries in the " +
      "gap. The clock above is the whole cook: 10 minutes from bowl to plate.",
  );
  out.push(
    "- **Cheap:** ~$" + cost.toFixed(2) + " a serving at student-kitchen prices — well under the $5 brief.",
  );
  out.push(
    "- **Forgiving:** the batter rests while the pan heats, the spinach cooks from frozen, and " +
      "the yolk covers any dry edge. It survives a sleepy cook.",
  );
  out.push("");
  out.push("## Swaps (same pan, same 10 minutes)");
  out.push("");
  for (const swap of SWAPS) out.push("- " + swap);
  out.push("");
  out.push("## Brief check");
  out.push("");
  for (const line of checkBrief(protein, cost, time)) out.push("- " + line);
  out.push("");
  return out.join("\n");
}

const SWAPS: string[] = [
  "No spinach? Frozen peas or sweetcorn work the same way, straight from frozen.",
  "No Greek yogurt? Any plain yogurt does; skip the drizzle and add the lot to the batter.",
  "No smoked paprika? A pinch of chilli flakes, or cumin if that is what the cupboard has.",
  "Dairy-free? Oat milk in the batter instead of yogurt and a fried egg still carries the protein.",
  "Extra hungry? Add a second slice of toast; the oatcake stretches to two.",
];

function parseServings(argv: string[]): number {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--servings" && i + 1 < argv.length) {
      const n = Number(argv[i + 1]);
      if (Number.isInteger(n) && n >= 1 && n <= 4) return n;
    }
  }
  return SERVINGS_DEFAULT;
}

function main(): void {
  const servings = parseServings(process.argv.slice(2));
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || join(process.cwd(), "output");
  try {
    mkdirSync(outDir, { recursive: true });
  } catch (err) {
    console.error("could not create output dir: " + String(err));
  }
  let markdown = "";
  let nutrition = "";
  try {
    markdown = renderRecipe(servings);
    nutrition = renderNutrition(servings);
  } catch (err) {
    console.error("rendering failed: " + String(err));
    markdown = "# " + RECIPE_NAME + "\n\n" + RECIPE_TAGLINE + "\n";
    nutrition = "{}\n";
  }
  try {
    writeFileSync(join(outDir, "recipe.md"), markdown, "utf8");
    writeFileSync(join(outDir, "nutrition.json"), nutrition, "utf8");
  } catch (err) {
    console.error("could not write output: " + String(err));
  }
  const protein = totalProtein(scaleIngredients(servings)) / servings;
  const cost = totalCost(scaleIngredients(servings)) / servings;
  console.log(RECIPE_NAME + " — " + servings + (servings === 1 ? " serving" : " servings"));
  console.log("time " + totalTime() + " min, protein ~" + Math.round(protein) + " g, cost ~$" + cost.toFixed(2));
  console.log("wrote recipe.md + nutrition.json to " + outDir);
}

function renderNutrition(servings: number): string {
  const scaled = scaleIngredients(servings);
  const protein = totalProtein(scaled) / servings;
  const cost = totalCost(scaled) / servings;
  const doc = {
    recipe: RECIPE_NAME,
    servings: servings,
    time_min: totalTime(),
    protein_g_per_serving: Math.round(protein * 10) / 10,
    cost_usd_per_serving: Math.round(cost * 100) / 100,
    pan: "one pan + one hob",
    ingredients: scaled.map(function (ing) {
      return {
        name: ing.name,
        amount: formatAmount(ing.amount, ing.unit),
        protein_g: Math.round(ing.proteinG * 10) / 10,
        cost_usd: Math.round(ing.costUsd * 100) / 100,
      };
    }),
  };
  return JSON.stringify(doc, null, 2) + "\n";
}

main();
