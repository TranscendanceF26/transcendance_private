# Engine defaults: our choices where the coach's guide gives no number

The engine (`packages/engine`) follows the coach's guide ("Rentrer dans le système fluide") and `docs/product.md` §3. Where the guide gives a rule but no number, we picked one. Each choice is listed here with why, and is marked `DEFAULT` in `packages/engine/src/rules.ts` (or in the file named). To change one, change it in `rules.ts` and update this file.

The coach's priority for food: **the daily calorie total is the goal; macros are an optimisation.** Every choice below respects that.

**Status:** to confirm with the coach. Owner: plan (Hugo).

## Weight trend and phases

| Choice | Value | What the guide says | Why this value |
|---|---|---|---|
| Weigh-ins needed to judge a trend | **5 in the last 7 days** | Weigh every morning, same conditions; judge the trend, never one value. | Daily weigh-ins are the rule, but people miss days. 5 of 7 still gives a reliable slope; fewer and one salty dinner can flip the verdict. Under 5, the engine waits instead of guessing. |
| How a trend is read | **least-squares slope over 7 days, × 7 = kg/week** | "Tendance de la courbe de poids". | A slope uses every weigh-in and is less noisy than first-vs-last. 7 days covers a full week of habits (weekends included). |
| "Stagnating" | **slope between −0.2 and +0.2 kg/week** | "Stagnation (~72 h)", no threshold. | Day-to-day water swings are 0.5–1 kg, so a weekly slope under 0.2 kg is within noise. A useful fat-loss rate is ~0.5 % of body weight a week (0.4 kg at 80 kg), clearly above it. |
| Wait after a change | **72 h** | 72 h (reverse diet), "~72 h" (stagnation), 3–5 days (pre-prep observation). | We take the shared low end so the plan never feels stuck; the 5-weigh-in rule already stops decisions on too little data. |
| Fatigue "too strong" in fat loss | **2 or more signals ticked this week** | Signals: food obsession, performance drop, fatigue, stall. Exit when they are "trop importants". | One signal alone is normal in a deficit (some hunger is expected). Two at once means the deficit is costing too much. A stall right after a −200 is handled on its own (it ends the descent without any ticked signal). |
| Fatigue in lean bulk | **1 signal → +200** | "Apparition de signaux de déficit → +200". | Not our choice: the guide says any signal. Listed so the two thresholds aren't confused. |
| Lean bulk start | **+5 % of maintenance** | +5–10 %. | The low end limits fat gain; if the weight goes down or fatigue appears, the engine adds +200 anyway, so starting low costs nothing. |
| Reset, deficit part | **at most 4 weeks** (or until the user says their body is back) | Reset = deficit + reverse diet in about 4–6 weeks. | Leaves about 2 weeks for the reverse diet so the whole reset fits in 6 weeks. |
| Reverse diet → Step Zero | **only after at least one +200 in the phase** | Stable weight: change nothing. No downward trend any more: maintenance reached. | On entry the weight is usually still dropping; a flat reading before any increase isn't "the increase stopped the drop", so we don't conclude yet. |

## Calories and meals

| Choice | Value | Why |
|---|---|---|
| Calorie accuracy per meal | **within 3 % of the meal's kcal** | Calories are king (the coach). 3 % is about what 5 g rounding on a kitchen scale allows; in practice meals land within 10 kcal. |
| How a meal reaches its kcal | Protein and carb sources are balanced towards the protein target (protein scale 0.6–1.6×, carbs 0.3–2.4× the recipe), **then scaled together until the kcal is hit**, whatever those scales say. Vegetables and oil stay as written. | The macro balance is the optimisation, the kcal is the rule. Scaling both sources keeps the dish looking like the dish. |
| Protein shortfall | **reported as `gap.proteinG`, never refused** | Dal, shakshuka and salmon can't reach a high protein target. The library should add a protein side or change quantities; the user still eats the right calories. |
| Meal split | 1 meal 100 %; 2 meals 45 / 55 %; 3 meals 25 / 35 / 40 % | From the prototype: a lighter first meal, the biggest at dinner. Protein split evenly. |
| Rounding | **5 g, or 1 g under 30 g** | Readable on a kitchen scale; small items (oil, spices) need precision. |
| Weekly calories | over or under one day is **spread over the days left**, never under the safe minimum (BMR) | The guide's FAQ: calories are a weekly total. The floor keeps it safe after a big day. |
| Activity factor | under 5k steps 1.3, under 8k 1.4, under 11k 1.5, else 1.6; +0.1 physical job, +0.05 standing job | The guide says to use a TDEE calculator; these are the usual calculator multipliers mapped to steps, so the starting point is close and pre-prep corrects it. |
| Starting calories | rounded to **50 kcal** | Easy to read; pre-prep adjusts by 200 anyway. |

## Steps

| Choice | Value | Why |
|---|---|---|
| Onboarding step cap | **usual steps + 2,000**, rounded to 500, kept between **8,000** and **20,000** | The guide: start from what the schedule allows and increase progressively; 12–20k recommended, too much loses the benefit. +2k is a reachable first step; the 8k floor keeps it meaningful; 20k is the guide's top. |

## Training

| Choice | Value | Why |
|---|---|---|
| Priority volume cap | **20 sets a week** | The guide says "12+". Above ~20 hard sets per muscle a week, recovery is the limit for most people. |
| Priority muscles | **at most 3** | The guide: putting every muscle on priority is unrealistic (recovery). 3 lets a user target e.g. chest, back and shoulders. |
| Volume progression | start at the low end, **+1 set a week** up to the top of the range (`training.ts`) | The guide: start at the low end. +1 a week is the smallest step. |
| Load increase | **+2.5 kg upper body, +5 kg lower body** when every set reaches the top of the rep range at ≤ 2 RIR | Usual double progression; the smallest common plate jumps. |
| Sets per exercise | **1 to 6** (`validate.ts`, for changes Claude proposes) | Beyond 6 sets of one exercise, adding another exercise is better; 0 isn't a set. |
| No-excuse progression | **+5 s of work** when it felt easy, up to 60 s; then the harder variant **restarts 15 s shorter** (min 20 s) (`training.ts`) | Small steps keep the form; the harder variant needs a lower start. |

## Recipe generator and the week plan (`generator.ts`)

| Choice | Value | Why |
|---|---|---|
| Halal | meat and poultry allowed (bought halal), **never pork** | The catalog doesn't track certification; the user buys halal meat. |
| "High protein" label | **30 %+ of the dish's kcal from protein** | A common threshold for "high protein" meals; meal kits label similar dishes "fit & wholesome". |
| Ranking: protein | under the meal's protein target costs; over it is free **up to +25 %** | Calories come first and are always hit; protein is the optimisation. +25 % keeps a 1.8 g/kg target under the guide's 2.2 g/kg. |
| Ranking: cost | cost of the portion ÷ (weekly budget ÷ meals in the week) | Keeps the week under budget without always picking the cheapest dish. |
| Ranking: fat loss | lower kcal per gram ranks higher | Bigger plates for the same calories help with hunger in a deficit. |
| Ratings | 1 star = never shown again; each star above or below 3 moves a dish | Like a meal kit's recipe scores, per user. |
| Weekly rotation | small stable noise per week and dish | The menu changes every week but stays the same within a week. |
| Menu size | **24 dishes, at most 3 per template and 3 per protein** | Enough choice without endless scrolling; varied proteins. |
| Week plan | never the same template two days running, a template or a protein **at most twice**, never the same template + protein twice; rules relax in that order if the user's preferences leave too few dishes | Variety first, but a plan is always produced. |
| Shared ingredients | each new (non-pantry) ingredient adds a small cost to a dish's rank | Fewer packs to buy, less waste, cheaper basket. |
| Over budget | re-planned with cost weighing 3× then 8× more; then the plan says how much it's over | Budget is a hard limit for the user; a week picked by the user or Claude over budget is refused with a reason. |
| Breakfasts (3 meals a day) | **two breakfasts alternating**; a savoury main dish if no breakfast template fits | Breakfast is a habit; a narrow diet still gets a breakfast. |

| Lunch (engine's week) | yesterday's dinner | Batch cooking: one cooking session a day. |

## Meals with Claude and real products (`products.ts`, `apps/api/src/plan/shop-products.ts`)

| Choice | Value | Why |
|---|---|---|
| Who writes recipes | **the user's Claude**; the template generator is the fallback | Claude can write any dish with the exact products the user's store sells; the generator keeps the app useful without Claude. The engine still sets every gram. |
| Nutrition source, in order | **Open Food Facts by EAN** → the pack as read by Claude → refused | Carrefour's connector shows no nutrition. Open Food Facts is open data keyed by the same EAN; it had usable values for 34 of the 47 products of the fallback catalog (most of the others are fresh produce sold loose; 2 failed the check below). Claude's values are a fallback, never preferred over the product's own label. |
| Plausibility check | kcal within **15 % or 15 kcal** of 4 × protein + 4 × carbs + 9 × fat + 2 × fibre; macros ≤ 100 g | Labels round, so exact matches are rare; 15 % still catches what we met: a minced beef at 0 kcal, a feta with another product's kcal, per-portion values. |
| Products are a cache | a product checked once is kept (by EAN); only its price and packaging are updated | One Open Food Facts call per product, ever; the nightly re-sizing reads stored values. |
| Diet check | Claude's `animal` (null = plant) **and** Open Food Facts' "not vegan" / "not vegetarian" tags; allergens = Claude's ∪ Open Food Facts' | Two sources: a sauce with hidden meat or a pesto with egg is caught even if Claude missed it. |
| Dislikes | a disliked word anywhere in the product name ("tofu") | Users type words, not ids. |
| Pack weight | parsed from the packaging text: total of a multipack, **drained weight** for tins, the last weight when there are two ("de 4 - 400g") | What goes in the recipe is the drained food; the shop's text is the only size we get. |
| An egg | **60 g** | French "moyen" eggs are 53–63 g. |
| Liquids | **1 ml = 1 g**, unless `packG` is sent (olive oil: 915 g per litre in the catalog) | Close enough for sauces, milks and stocks; oil is the one exception that matters. |
| Recipe id | `c:` + a hash of its name, steps and items | The same recipe sent twice is stored once; ratings follow it. |
| Missing slot, unknown product, too long a recipe | refused with what to fix | Claude fixes and resends; the user never gets a half plan. |

### The fallback catalog (Carrefour Market Paris Saint-Marcel, 2026-12-08)

| Choice | Why |
|---|---|
| The cheapest product with Open Food Facts values, when several fit | Real nutrition beats an estimate; the price keeps the generated weeks under budget. |
| Generic values (CIQUAL / USDA) for fresh produce sold loose, cod, the beef steak, and minced beef and honey (their Open Food Facts values failed the check) | Loose produce has no barcode data; these are marked `reference`. |
| No pork, chicken thigh or gluten-free oats | Not found at this store (only bone-in thighs and chops, whose grams would include the bone). |
| Black beans → red kidney beans | Black beans aren't sold there. |

## Tracking (set logs, meals, My data, crew events)

| Choice | Default | Why |
|---|---|---|
| A set logged twice | the second one **corrects** the first (unique workout + exercise + set number) | Typos happen; the progression reads the last value. |
| Extra sets | up to **planned + 2** | A back-off set is fine; 12 sets of 3 is a typo. |
| Logging a future workout | refused | The progression must read what was done, not what was planned. |
| Past workouts left open | closed every night: sets logged → **done**, nothing → **missed** | Forgetting to press "finish" must not cost the progression; a missed day must still reach the weekly review. |
| A skipped workout | no progression change; the reason is kept for the weekly review | Missing isn't failing a load. |
| Calories eaten | the sum of the meals marked eaten | We count meals, not food weighed; the weekly total reads it. |
| Meals event | sent once, when every meal of the day is marked: "followed all 3 meals" or "followed 1 of 3 meals" | One item per day in the feed, not three. |
| Crew labels | checked: no number with kg, kcal, g or %, and no words about weight or calories; the phase event says "started a new phase of the plan" without naming it | Friends see effort, never body or food data. |
| "Planned the week's meals" | only when the user or Claude picked the week, not the engine's fallback | The engine's fallback isn't an action of the user. |
| My data range | the last **30 days** by default, at most **366** | One year of daily rows is the largest chart we draw. |

## Onboarding (`apps/api/src/plan/onboarding.ts`)

| Choice | Default | Why |
|---|---|---|
| Eating-disorder "yes" | **nothing changes in the plan**: the same numbers, phases and screens as everyone. The screen shows a message (not medical advice, see a professional) and asks to tick "I understand, and I choose to follow the program" | product decision, December 2026: the program is the same for everyone. The answer is not stored. Older accounts flagged `noNumbers` keep their old behaviour until the column is removed. |
| "Prefer not to say" | treated as no | We only change the plan on an explicit answer; the user can redo onboarding. |
| "Anything to avoid" | allergen names: Gluten, Milk, Eggs, Fish, Crustaceans + Molluscs (shellfish), Nuts, Peanuts; pork → disliked products | The names the catalog and Open Food Facts use. |
| Thumbs down on a protein | every catalog product of that family becomes a dislike (beef → minced beef and steak; fish → salmon, cod, tuna; lentils & beans → lentils, chickpeas, kidney beans) | The generator filters by product id. |
| Likes, dinner styles, flavours, pain, "fresh every day" | saved as context notes (`source: onboarding`) | Claude reads them in the meal brief and the coach; the generator doesn't rank by them yet. |
| Where you train, session length, experience, priorities, household | saved on the profile | My trainings and the basket will use them; the first plan uses the default program and one person's portions. |
| Time per meal "45 min+" | `maxMinutes` 60 | The prototype's top choice has no upper bound. |
| The first week | planned at the end of onboarding (this week, from Monday) | The results page shows the real dinners and basket, and today's plan works at once. |

## Trainings (`packages/engine/src/training.ts` adaptSession, `apps/api/src/plan/plan-engine.ts` workoutFor)

| Choice | Default | Why |
|---|---|---|
| Session length estimate | 40 s per set + its rest, + 5 min warm-up; no-excuse: rounds × (work + rest) + 90 s between rounds | Matches the templates' own minutes |
| Too long for the time chosen | Drop the last isolation exercise that isn't a priority (keep at least 3), then a set off the biggest exercise (min 2); no-excuse: a round less (min 2) | Compounds and priorities carry the results |
| Priority muscle | +1 set on its exercises, never above 5 | Volume is what grows a muscle; recovery caps it |
| Pain | Swap for a same-muscle exercise that doesn't load the area (same place: gym or home), else remove it. back → lower_back | Train around pain, never through it |
| Body areas | By exercise name in the seed (knee, lower_back, shoulder, elbow, wrist, hip) | To be reviewed by the team |
| Home version of a gym day | Upper → home-u, Lower → home-l, Full body / rest day → home-f | Same split away from the gym |
| Default session | No-excuse when the user trains at home, gym otherwise | The onboarding "where" answer |
| No-excuse progression | +5 s of work after "felt easy"; at 60 s, harder variant 15 s shorter | §3.6 |
| Future days | A preview, not saved: loads are fixed on the day | So they use the latest results |
| Night | Sets logged → done; else missed once per training day; an option not taken, or an optional rest-day session, is deleted. Only last night's miss reaches the crew feed | No fake misses |
| Demo clips | One clip per movement, shared by its variants (push-ups, Bulgarian split squat) | The two AI clips we have |

## Meals for a household (`packages/engine/src/meals.ts`, `generator.ts`)

| Choice | Default | Why |
|---|---|---|
| Household portions | adults + 0.6 × children (at least 1), rounded to 0.1 | A child eats about 60% of an adult portion |
| What scales | The groceries and the budget check; the grams on the recipe page stay the user's own portion | The plan is sized for the user's targets |
| "Fresh every day" (batch cooking off) | 14 different dishes: 7 dinners, 7 lunches, never yesterday's dinner | The onboarding answer |
| Next week | Empty until the user plans it (Claude or the quick plan); this week is filled on first open | Nothing is made, or paid for, before it's asked |

## Weekly total (`packages/engine/src/energy.ts`, `apps/api/src/plan/plan-engine.ts` `balanceWeek`)

| Choice | Default | Why |
|---|---|---|
| What a past day counts | Cooked meals at their kcal, skipped ones at what was eaten instead; a meal not marked, or skipped without a number, as planned; a day with no meal planned as on target | An unknown is not a gap to make up |
| When the days left change | Each night, when the weekly total moves them by 30 kcal or more (`weeklyBalanceMinKcal`) | No churn for a rounding |
| How | The days left this week share the difference (`kcalPerRemainingDay`), never under the floor; protein stays, the grams are re-sized | Guide FAQ: calories are a weekly total, regulate on the next days |
| Next week | Starts from the daily target again | The target only moves on the weight trend |

