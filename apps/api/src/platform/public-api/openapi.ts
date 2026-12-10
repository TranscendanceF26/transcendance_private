// Owned by platform. The OpenAPI 3.1 description of /api/v1, served at /api/v1/openapi.json and rendered at /api/docs.
// test/openapi.test.ts checks that it lists exactly the routes of PublicApiController.
const date = { type: 'string', format: 'date', example: '2026-12-10' };
const json = (schema: object, example?: unknown) => ({ 'application/json': { schema, ...(example === undefined ? {} : { example }) } });
const ok = (description: string, schema: object = { type: 'object' }, example?: unknown) => ({ description, content: json(schema, example) });
const errors = {
  '400': { $ref: '#/components/responses/BadRequest' },
  '401': { $ref: '#/components/responses/Unauthorized' },
  '429': { $ref: '#/components/responses/TooManyRequests' },
};
const query = (name: string, description: string, schema: object = date) => ({ name, in: 'query', required: false, description, schema });
const week = query('week', "Any day of the week (YYYY-MM-DD). Default: this week.");
const datePath = { name: 'date', in: 'path', required: true, description: 'The day (YYYY-MM-DD).', schema: date };

export const OPENAPI = {
  openapi: '3.1.0',
  info: {
    title: 'Stepzero API',
    version: '1.0.0',
    description:
      "Your Stepzero plan and logs, for your own scripts and apps. Every number comes from the same engine as the app. Create a key in Settings, API keys, and send it as `Authorization: Bearer <key>` (or `X-API-Key: <key>`). Each key may make 60 requests a minute by default: every answer carries `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset`, and a 429 carries `Retry-After`.",
  },
  servers: [{ url: '/api/v1' }],
  security: [{ bearer: [] }, { apiKeyHeader: [] }],
  paths: {
    '/today': {
      get: {
        summary: "Today's plan",
        description: 'Targets (kcal, protein, fat, carbs, fibre, steps), the workout with sets, reps and loads, and the meals with grams per ingredient.',
        parameters: [query('date', 'The day. Default: today.')],
        responses: { '200': ok('The plan for the day.', { $ref: '#/components/schemas/TodayPlan' }), '404': { $ref: '#/components/responses/NotFound' }, ...errors },
      },
    },
    '/progress': {
      get: {
        summary: 'Progress over a date range',
        description: "KPIs, the calorie journey, one row per day (weight, 7-day average, steps, calories) and the engine's decisions with their reasons.",
        parameters: [query('from', 'First day. Default: 29 days before `to`.'), query('to', 'Last day. Default: today.')],
        responses: { '200': ok('Progress for the range.'), ...errors },
      },
    },
    '/week-review': {
      get: {
        summary: 'Review of a week',
        description: 'Workouts done and missed, pain, skipped meals and why, weight trend, steps and money spent.',
        parameters: [week],
        responses: { '200': ok('The week in review.'), ...errors },
      },
    },
    '/shopping-list': {
      get: {
        summary: "The week's shopping list",
        description: 'Products with EAN, packaging, packs to buy and estimated price, against the weekly budget.',
        parameters: [week],
        responses: { '200': ok('The shopping list.', { $ref: '#/components/schemas/ShoppingList' }), ...errors },
      },
    },
    '/meals': {
      get: {
        summary: "The week's meal plan",
        description: 'Each day of the week with its meals (recipe, cooking time, calories, protein, eaten or not) and the basket. This week is planned on first open; another week stays empty until planned.',
        parameters: [week],
        responses: { '200': ok('The week of meals.'), ...errors },
      },
    },
    '/meal-brief': {
      get: {
        summary: 'What a planner needs for the week of meals',
        description: 'Calories and protein for each meal, diet, allergies, dislikes, cooking time, budget, store, recent dishes and ratings.',
        parameters: [week],
        responses: { '200': ok('The meal brief.'), ...errors },
      },
    },
    '/recipes': {
      get: {
        summary: 'Recipes that fit you',
        description: 'The recipe library filtered by your diet and allergies, best first, with the cost of a portion.',
        parameters: [
          query('maxMinutes', 'Longest cooking time, in minutes (5 to 180).', { type: 'integer', minimum: 5, maximum: 180 }),
          query('exclude', 'Ingredients to leave out, comma-separated.', { type: 'string', example: 'mushroom,coriander' }),
        ],
        responses: { '200': ok('The recipes.', { type: 'array', items: { $ref: '#/components/schemas/RecipeSummary' } }), ...errors },
      },
    },
    '/steps/{date}': {
      put: {
        summary: 'Log the steps of a day',
        description: 'Sets the step count of the day (logging again replaces it).',
        parameters: [datePath],
        requestBody: { required: true, content: json({ type: 'object', required: ['steps'], properties: { steps: { type: 'integer', minimum: 0, maximum: 100000 } } }, { steps: 8500 }) },
        responses: { '200': ok('Saved.', { type: 'object' }, { date: '2026-12-10', steps: 8500 }), ...errors },
      },
    },
    '/weight/{date}': {
      put: {
        summary: 'Log the morning weight of a day',
        description: 'Sets the weight of the day in kg (logging again replaces it). The engine judges the 7-day trend, never one weigh-in.',
        parameters: [datePath],
        requestBody: { required: true, content: json({ type: 'object', required: ['kg'], properties: { kg: { type: 'number', minimum: 30, maximum: 300 } } }, { kg: 79.4 }) },
        responses: { '200': ok('Saved.', { type: 'object' }, { date: '2026-12-10', kg: 79.4 }), ...errors },
      },
    },
    '/notes': {
      post: {
        summary: 'Tell the plan something to remember',
        description: 'One short sentence the plan should take into account: an injury, a food you dislike, a schedule limit.',
        requestBody: { required: true, content: json({ type: 'object', required: ['text'], properties: { text: { type: 'string', minLength: 3, maxLength: 500 } } }, { text: 'My left knee hurts on lunges.' }) },
        responses: { '201': ok('Saved.', { type: 'object' }, { text: 'My left knee hurts on lunges.' }), ...errors },
      },
    },
    '/key': {
      delete: {
        summary: 'Revoke the key making this call',
        description: 'Deletes the API key sent with the request: use it when a key leaks. Other keys are listed and revoked in Settings.',
        responses: { '204': { description: 'Revoked: the key no longer works.' }, '401': errors['401'], '429': errors['429'] },
      },
    },
  },
  components: {
    securitySchemes: {
      bearer: { type: 'http', scheme: 'bearer', description: 'Authorization: Bearer <key>' },
      apiKeyHeader: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
    },
    responses: {
      BadRequest: ok('A parameter or the body is not valid: `message` says which.', { $ref: '#/components/schemas/Error' }, { statusCode: 400, message: 'steps: Too big: expected number to be <=100000' }),
      Unauthorized: ok('No key, or a revoked or mistyped one.', { $ref: '#/components/schemas/Error' }, { statusCode: 401, message: 'This API key is not valid: it was revoked or mistyped.' }),
      NotFound: ok('Nothing to show yet, for example before the onboarding is finished.', { $ref: '#/components/schemas/Error' }),
      TooManyRequests: ok('More than 60 requests in a minute with this key.', { $ref: '#/components/schemas/Error' }, { statusCode: 429, message: 'Too many requests: 60 a minute. Try again in 42 s.' }),
    },
    schemas: {
      Error: { type: 'object', required: ['statusCode', 'message'], properties: { statusCode: { type: 'integer' }, message: { type: 'string' } } },
      TodayPlan: {
        type: 'object',
        properties: {
          date,
          targets: { type: 'object', properties: { kcal: { type: 'number' }, proteinG: { type: 'number' }, fatG: { type: 'number' }, carbsG: { type: 'number' }, fibreG: { type: 'number' }, steps: { type: 'integer' } } },
          workout: { type: ['object', 'null'], description: 'null on a rest day' },
          meals: { type: 'array', items: { type: 'object', properties: { slot: { type: 'string', enum: ['breakfast', 'lunch', 'dinner'] }, name: { type: 'string' }, kcal: { type: 'number' }, proteinG: { type: 'number' }, ingredients: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, grams: { type: 'number' } } } } } } },
        },
      },
      ShoppingList: {
        type: 'object',
        properties: {
          weekStart: date,
          budgetEur: { type: 'number' },
          totalEur: { type: 'number' },
          items: { type: 'array', items: { type: 'object', properties: { ean: { type: ['string', 'null'] }, name: { type: 'string' }, packs: { type: 'integer' }, estEur: { type: 'number' } } } },
        },
      },
      RecipeSummary: {
        type: 'object',
        properties: { id: { type: 'string' }, name: { type: 'string' }, minutes: { type: 'integer' }, tags: { type: 'array', items: { type: 'string' } }, costPerPortionEur: { type: 'number' } },
      },
    },
  },
} as const;

type Operation = { summary: string; description: string; parameters?: readonly { name: string; in: string; required: boolean; description: string }[]; requestBody?: unknown };

/** "GET /today", one per documented operation. */
export function documentedRoutes(): string[] {
  return Object.entries(OPENAPI.paths).flatMap(([path, ops]) => Object.keys(ops).map((m) => `${m.toUpperCase()} ${path}`));
}

/** Every operation with its method and path, in the document's order, for the docs page. */
export function operations(): ({ method: string; path: string } & Operation)[] {
  return Object.entries(OPENAPI.paths).flatMap(([path, ops]) =>
    Object.entries(ops as Record<string, Operation>).map(([method, op]) => ({ method: method.toUpperCase(), path, ...op })),
  );
}
