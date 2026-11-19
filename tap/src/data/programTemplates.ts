/*
 * Program templates inspired by Repstack (https://github.com/wulfland/Repstack) - MIT License
 * Adapted with Vietnamese exercise IDs from free-exercise-db (Unlicense)
 */

import type { Program, ProgramDay } from '../db';

export type FitnessGoal = 'lose' | 'gain' | 'fit';

export interface ProgramTemplateDef {
  id: string;
  name: string;
  description: string;
  recommendedFor: FitnessGoal[];
  days: ProgramDay[];
}

export const PROGRAM_TEMPLATES: ProgramTemplateDef[] = [
  {
    id: 'tpl-full-body',
    name: 'Người mới – toàn thân 3 buổi/tuần',
    description: 'Tập toàn thân 3 buổi mỗi tuần, phù hợp người mới hoặc giữ sức khỏe đều đặn.',
    recommendedFor: ['fit', 'lose'],
    days: [
      {
        id: 'tpl-fb-a',
        name: 'Buổi A',
        exercises: [
          { exerciseId: 'Barbell_Bench_Press_-_Medium_Grip', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Bent_Over_Barbell_Row', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Barbell_Squat', targetSets: 3, targetReps: 8, restSeconds: 120 },
          { exerciseId: 'Dumbbell_Shoulder_Press', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Plank', targetSets: 3, targetSeconds: 45, restSeconds: 60 },
        ],
      },
      {
        id: 'tpl-fb-b',
        name: 'Buổi B',
        exercises: [
          { exerciseId: 'Incline_Dumbbell_Press', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Wide-Grip_Lat_Pulldown', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Romanian_Deadlift', targetSets: 3, targetReps: 10, restSeconds: 120 },
          { exerciseId: 'Dumbbell_Bicep_Curl', targetSets: 2, targetReps: 12, restSeconds: 60 },
          { exerciseId: 'Triceps_Pushdown_-_Rope_Attachment', targetSets: 2, targetReps: 12, restSeconds: 60 },
        ],
      },
      {
        id: 'tpl-fb-c',
        name: 'Buổi C',
        exercises: [
          { exerciseId: 'Dumbbell_Bench_Press', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Elevated_Cable_Rows', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Leg_Press', targetSets: 3, targetReps: 12, restSeconds: 90 },
          { exerciseId: 'Standing_Calf_Raises', targetSets: 3, targetReps: 15, restSeconds: 60 },
          { exerciseId: 'Reverse_Crunch', targetSets: 3, targetReps: 15, restSeconds: 60 },
        ],
      },
    ],
  },
  {
    id: 'tpl-push-pull-legs',
    name: 'Đẩy – Kéo – Chân',
    description: 'Chia 3 nhóm buổi Đẩy, Kéo, Chân giúp phục hồi tốt và tăng cơ bắp hiệu quả.',
    recommendedFor: ['gain'],
    days: [
      {
        id: 'tpl-ppl-push',
        name: 'Đẩy',
        exercises: [
          { exerciseId: 'Barbell_Bench_Press_-_Medium_Grip', targetSets: 3, targetReps: 8, restSeconds: 120 },
          { exerciseId: 'Incline_Dumbbell_Press', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Dumbbell_Flyes', targetSets: 3, targetReps: 12, restSeconds: 60 },
          { exerciseId: 'Dumbbell_Shoulder_Press', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Triceps_Pushdown_-_Rope_Attachment', targetSets: 3, targetReps: 12, restSeconds: 60 },
        ],
      },
      {
        id: 'tpl-ppl-pull',
        name: 'Kéo',
        exercises: [
          { exerciseId: 'Barbell_Deadlift', targetSets: 3, targetReps: 5, restSeconds: 150 },
          { exerciseId: 'Wide-Grip_Lat_Pulldown', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Elevated_Cable_Rows', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Cable_Rear_Delt_Fly', targetSets: 3, targetReps: 15, restSeconds: 60 },
          { exerciseId: 'Barbell_Curl', targetSets: 3, targetReps: 10, restSeconds: 60 },
        ],
      },
      {
        id: 'tpl-ppl-legs',
        name: 'Chân',
        exercises: [
          { exerciseId: 'Barbell_Squat', targetSets: 4, targetReps: 8, restSeconds: 120 },
          { exerciseId: 'Leg_Press', targetSets: 3, targetReps: 12, restSeconds: 90 },
          { exerciseId: 'Romanian_Deadlift', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Lying_Leg_Curls', targetSets: 3, targetReps: 12, restSeconds: 60 },
          { exerciseId: 'Standing_Calf_Raises', targetSets: 4, targetReps: 15, restSeconds: 60 },
        ],
      },
    ],
  },
  {
    id: 'tpl-chest-back-legs-arms',
    name: 'Ngực Lưng / Chân / Vai Tay',
    description: 'Lịch 3 buổi chia nhóm cơ đối kháng, phù hợp người đã quen tập tạ.',
    recommendedFor: [],
    days: [
      {
        id: 'tpl-cbla-1',
        name: 'Ngực – Lưng',
        exercises: [
          { exerciseId: 'Barbell_Bench_Press_-_Medium_Grip', targetSets: 3, targetReps: 8, restSeconds: 90 },
          { exerciseId: 'Bent_Over_Barbell_Row', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Incline_Dumbbell_Press', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Wide-Grip_Lat_Pulldown', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Plank', targetSets: 3, targetSeconds: 45, restSeconds: 60 },
        ],
      },
      {
        id: 'tpl-cbla-2',
        name: 'Chân – Mông',
        exercises: [
          { exerciseId: 'Barbell_Squat', targetSets: 3, targetReps: 8, restSeconds: 120 },
          { exerciseId: 'Romanian_Deadlift', targetSets: 3, targetReps: 10, restSeconds: 90 },
          { exerciseId: 'Leg_Extensions', targetSets: 3, targetReps: 12, restSeconds: 60 },
          { exerciseId: 'Lying_Leg_Curls', targetSets: 3, targetReps: 12, restSeconds: 60 },
          { exerciseId: 'Barbell_Hip_Thrust', targetSets: 3, targetReps: 12, restSeconds: 90 },
        ],
      },
      {
        id: 'tpl-cbla-3',
        name: 'Vai – Tay',
        exercises: [
          { exerciseId: 'Barbell_Shoulder_Press', targetSets: 3, targetReps: 8, restSeconds: 90 },
          { exerciseId: 'Alternating_Deltoid_Raise', targetSets: 3, targetReps: 12, restSeconds: 60 },
          { exerciseId: 'Dumbbell_Bicep_Curl', targetSets: 3, targetReps: 12, restSeconds: 60 },
          { exerciseId: 'EZ-Bar_Skullcrusher', targetSets: 3, targetReps: 12, restSeconds: 60 },
          { exerciseId: 'Alternate_Hammer_Curl', targetSets: 3, targetReps: 12, restSeconds: 60 },
        ],
      },
    ],
  },
];

export function buildTemplateProgramRows(now = Date.now()): Program[] {
  return PROGRAM_TEMPLATES.map((tpl) => ({
    id: tpl.id,
    createdAt: now,
    updatedAt: now,
    name: tpl.name,
    description: tpl.description,
    template: true,
    days: tpl.days.map((d) => ({
      id: d.id,
      name: d.name,
      exercises: d.exercises.map((e) => ({ ...e })),
    })),
  }));
}

export function recommendTemplateForGoal(goal: FitnessGoal): ProgramTemplateDef {
  return (
    PROGRAM_TEMPLATES.find((t) => t.recommendedFor.includes(goal)) ?? PROGRAM_TEMPLATES[0]
  );
}
