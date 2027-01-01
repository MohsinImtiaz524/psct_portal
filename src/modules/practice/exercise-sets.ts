import { EXERCISE_SIZE } from "./contracts";

type ExerciseSet = { number: number; questionIds: string[] };

export function nextExerciseSets(saved: ExerciseSet[], eligibleQuestionIds: string[]): ExerciseSet[] {
  const assigned = new Set(saved.flatMap(exercise => exercise.questionIds));
  const remaining = eligibleQuestionIds.filter(id => !assigned.has(id));
  const lastNumber = saved.at(-1)?.number ?? 0;
  const exercises: ExerciseSet[] = [];
  for (let offset = 0; offset + EXERCISE_SIZE <= remaining.length; offset += EXERCISE_SIZE) {
    exercises.push({
      number: lastNumber + exercises.length + 1,
      questionIds: remaining.slice(offset, offset + EXERCISE_SIZE),
    });
  }
  return exercises;
}
