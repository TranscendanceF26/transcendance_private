-- DropIndex
DROP INDEX "set_logs_workoutId_idx";

-- CreateIndex
CREATE UNIQUE INDEX "set_logs_workoutId_exerciseId_setNo_key" ON "set_logs"("workoutId", "exerciseId", "setNo");

