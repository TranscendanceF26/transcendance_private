-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('m', 'f');

-- CreateEnum
CREATE TYPE "Job" AS ENUM ('desk', 'stand', 'phys');

-- CreateEnum
CREATE TYPE "Goal" AS ENUM ('lose', 'muscle', 'fit', 'unsure');

-- CreateEnum
CREATE TYPE "Diet" AS ENUM ('omnivore', 'pescatarian', 'vegetarian', 'vegan', 'halal');

-- CreateEnum
CREATE TYPE "PhaseName" AS ENUM ('pre_prep', 'deficit_down', 'deficit_up', 'reverse', 'step_zero', 'lean_bulk', 'reset');

-- CreateEnum
CREATE TYPE "MealSlot" AS ENUM ('breakfast', 'lunch', 'dinner');

-- CreateEnum
CREATE TYPE "WorkoutType" AS ENUM ('gym', 'no_excuse');

-- CreateEnum
CREATE TYPE "WorkoutStatus" AS ENUM ('planned', 'done', 'missed');

-- CreateTable
CREATE TABLE "profiles" (
    "userId" UUID NOT NULL,
    "sex" "Sex" NOT NULL,
    "birthYear" INTEGER NOT NULL,
    "heightCm" INTEGER NOT NULL,
    "job" "Job" NOT NULL,
    "goal" "Goal" NOT NULL,
    "usualSteps" INTEGER NOT NULL,
    "stepCap" INTEGER NOT NULL,
    "diet" "Diet" NOT NULL DEFAULT 'omnivore',
    "allergens" TEXT[],
    "dislikes" TEXT[],
    "maxMinutes" INTEGER NOT NULL DEFAULT 30,
    "mealsPerDay" INTEGER NOT NULL DEFAULT 2,
    "weeklyBudgetEur" DECIMAL(6,2) NOT NULL,
    "store" TEXT,
    "trainingDays" INTEGER[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "daily_logs" (
    "userId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "weightKg" DECIMAL(5,2),
    "steps" INTEGER,
    "kcal" INTEGER,
    "fatigue" TEXT[],

    CONSTRAINT "daily_logs_pkey" PRIMARY KEY ("userId","date")
);

-- CreateTable
CREATE TABLE "phases" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "phase" "PhaseName" NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "maintenanceKcal" INTEGER,
    "compositionReached" BOOLEAN NOT NULL DEFAULT false,
    "fatToleranceReached" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "phases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nutrition_targets" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "validFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kcal" INTEGER NOT NULL,
    "proteinG" INTEGER NOT NULL,
    "fatG" INTEGER NOT NULL,
    "carbsG" INTEGER NOT NULL,
    "fibreG" INTEGER NOT NULL,
    "floorKcal" INTEGER NOT NULL,
    "kcalDelta" INTEGER NOT NULL DEFAULT 0,
    "reason" TEXT NOT NULL,

    CONSTRAINT "nutrition_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "engine_decisions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kind" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "applied" BOOLEAN NOT NULL DEFAULT true,
    "reason" TEXT NOT NULL,

    CONSTRAINT "engine_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "context_notes" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "source" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "payload" JSONB,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "context_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ingredients" (
    "id" TEXT NOT NULL,
    "ean" TEXT,
    "name" TEXT NOT NULL,
    "brand" TEXT,
    "label" TEXT NOT NULL,
    "noun" TEXT,
    "kind" TEXT NOT NULL,
    "animal" TEXT,
    "allergens" TEXT[],
    "kcal" DECIMAL(6,1) NOT NULL,
    "proteinG" DECIMAL(5,1) NOT NULL,
    "fatG" DECIMAL(5,1) NOT NULL,
    "carbsG" DECIMAL(5,1) NOT NULL,
    "fibreG" DECIMAL(5,1),
    "nutritionSource" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'catalog',
    "packaging" TEXT,
    "packG" INTEGER NOT NULL,
    "packEur" DECIMAL(6,2) NOT NULL,
    "priceAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pantry" BOOLEAN NOT NULL DEFAULT false,
    "cook" TEXT,

    CONSTRAINT "ingredients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_templates" (
    "id" TEXT NOT NULL,
    "meal" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "difficulty" TEXT NOT NULL,
    "slots" JSONB NOT NULL,
    "fixed" JSONB NOT NULL,
    "steps" JSONB NOT NULL,
    "utensils" TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "recipe_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipes" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "templateId" TEXT,
    "choices" JSONB,
    "name" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "steps" JSONB NOT NULL,
    "utensils" TEXT[],
    "tags" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recipes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_items" (
    "recipeId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "grams" INTEGER NOT NULL,
    "role" TEXT NOT NULL,

    CONSTRAINT "recipe_items_pkey" PRIMARY KEY ("recipeId","ingredientId")
);

-- CreateTable
CREATE TABLE "recipe_ratings" (
    "userId" UUID NOT NULL,
    "recipeId" TEXT NOT NULL,
    "stars" INTEGER NOT NULL,
    "ratedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recipe_ratings_pkey" PRIMARY KEY ("userId","recipeId")
);

-- CreateTable
CREATE TABLE "recipe_media" (
    "id" UUID NOT NULL,
    "templateId" TEXT NOT NULL,
    "proteinId" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "reviewedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recipe_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meals" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "slot" "MealSlot" NOT NULL,
    "recipeId" TEXT NOT NULL,
    "kcalTarget" INTEGER NOT NULL,
    "proteinTarget" INTEGER NOT NULL,
    "kcal" INTEGER NOT NULL,
    "proteinG" INTEGER NOT NULL,
    "pickedBy" TEXT NOT NULL DEFAULT 'engine',
    "eaten" BOOLEAN,
    "note" TEXT,

    CONSTRAINT "meals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meal_ingredients" (
    "mealId" UUID NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "grams" INTEGER NOT NULL,

    CONSTRAINT "meal_ingredients_pkey" PRIMARY KEY ("mealId","ingredientId")
);

-- CreateTable
CREATE TABLE "exercises" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "muscle" TEXT,
    "compound" BOOLEAN NOT NULL DEFAULT false,
    "home" BOOLEAN NOT NULL DEFAULT false,
    "areas" TEXT[],
    "cue" TEXT,

    CONSTRAINT "exercises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workout_templates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "WorkoutType" NOT NULL,
    "focus" TEXT,
    "minutes" INTEGER NOT NULL,
    "rounds" INTEGER,

    CONSTRAINT "workout_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workout_template_exercises" (
    "templateId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "sets" INTEGER,
    "repsMin" INTEGER,
    "repsMax" INTEGER,
    "loadKg" DECIMAL(6,2),
    "loadNote" TEXT,
    "restS" INTEGER NOT NULL,
    "rir" INTEGER,
    "workS" INTEGER,

    CONSTRAINT "workout_template_exercises_pkey" PRIMARY KEY ("templateId","order")
);

-- CreateTable
CREATE TABLE "workouts" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "type" "WorkoutType" NOT NULL,
    "templateId" TEXT,
    "name" TEXT NOT NULL,
    "status" "WorkoutStatus" NOT NULL DEFAULT 'planned',
    "note" TEXT,

    CONSTRAINT "workouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workout_exercises" (
    "workoutId" UUID NOT NULL,
    "order" INTEGER NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "sets" INTEGER NOT NULL,
    "repsMin" INTEGER NOT NULL,
    "repsMax" INTEGER NOT NULL,
    "loadKg" DECIMAL(6,2),
    "restS" INTEGER NOT NULL,
    "rir" INTEGER NOT NULL,
    "workS" INTEGER,

    CONSTRAINT "workout_exercises_pkey" PRIMARY KEY ("workoutId","order")
);

-- CreateTable
CREATE TABLE "set_logs" (
    "id" UUID NOT NULL,
    "workoutId" UUID NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "setNo" INTEGER NOT NULL,
    "repsTarget" INTEGER,
    "loadTarget" DECIMAL(6,2),
    "repsDone" INTEGER,
    "loadDone" DECIMAL(6,2),
    "rir" INTEGER,
    "done" BOOLEAN NOT NULL DEFAULT true,
    "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "set_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_videos" (
    "id" UUID NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "durationS" INTEGER NOT NULL,
    "reviewedBy" UUID,

    CONSTRAINT "exercise_videos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_messages" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "thread" TEXT NOT NULL,
    "refId" TEXT,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "phases_userId_startedAt_idx" ON "phases"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "nutrition_targets_userId_validFrom_idx" ON "nutrition_targets"("userId", "validFrom");

-- CreateIndex
CREATE INDEX "engine_decisions_userId_at_idx" ON "engine_decisions"("userId", "at");

-- CreateIndex
CREATE INDEX "context_notes_userId_active_idx" ON "context_notes"("userId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "ingredients_ean_key" ON "ingredients"("ean");

-- CreateIndex
CREATE UNIQUE INDEX "recipe_media_templateId_proteinId_key" ON "recipe_media"("templateId", "proteinId");

-- CreateIndex
CREATE UNIQUE INDEX "meals_userId_date_slot_key" ON "meals"("userId", "date", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "workouts_userId_date_type_key" ON "workouts"("userId", "date", "type");

-- CreateIndex
CREATE INDEX "set_logs_workoutId_idx" ON "set_logs"("workoutId");

-- CreateIndex
CREATE INDEX "chat_messages_userId_thread_createdAt_idx" ON "chat_messages"("userId", "thread", "createdAt");

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_logs" ADD CONSTRAINT "daily_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "profiles"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phases" ADD CONSTRAINT "phases_userId_fkey" FOREIGN KEY ("userId") REFERENCES "profiles"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nutrition_targets" ADD CONSTRAINT "nutrition_targets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "profiles"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "engine_decisions" ADD CONSTRAINT "engine_decisions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "profiles"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "context_notes" ADD CONSTRAINT "context_notes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "profiles"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "recipe_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_items" ADD CONSTRAINT "recipe_items_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "recipes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_items" ADD CONSTRAINT "recipe_items_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_ratings" ADD CONSTRAINT "recipe_ratings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "profiles"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_ratings" ADD CONSTRAINT "recipe_ratings_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "recipes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_media" ADD CONSTRAINT "recipe_media_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "recipe_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meals" ADD CONSTRAINT "meals_userId_fkey" FOREIGN KEY ("userId") REFERENCES "profiles"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meals" ADD CONSTRAINT "meals_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "recipes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_ingredients" ADD CONSTRAINT "meal_ingredients_mealId_fkey" FOREIGN KEY ("mealId") REFERENCES "meals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_ingredients" ADD CONSTRAINT "meal_ingredients_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workout_template_exercises" ADD CONSTRAINT "workout_template_exercises_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "workout_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workout_template_exercises" ADD CONSTRAINT "workout_template_exercises_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "profiles"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "workouts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "set_logs" ADD CONSTRAINT "set_logs_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "workouts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_videos" ADD CONSTRAINT "exercise_videos_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "profiles"("userId") ON DELETE CASCADE ON UPDATE CASCADE;
