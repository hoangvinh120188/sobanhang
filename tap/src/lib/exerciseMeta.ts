import type { Equipment, ExerciseKind, Muscle } from '../data/exercises';

export const MUSCLES: readonly Muscle[] = [
  'Ngực',
  'Lưng',
  'Vai',
  'Tay trước',
  'Tay sau',
  'Chân',
  'Mông',
  'Bụng',
  'Bắp chân',
  'Toàn thân',
  'Tim mạch',
];

export const EQUIPMENTS: readonly Equipment[] = [
  'Tạ đòn',
  'Tạ đơn',
  'Máy',
  'Cáp',
  'Không dụng cụ',
  'Khác',
];

export const KIND_LABELS: Record<ExerciseKind, string> = {
  weight: 'Tạ (kg × lần)',
  reps: 'Số lần (hít đất, xà...)',
  time: 'Thời gian (plank...)',
  cardio: 'Cardio (phút + km)',
};

export const KIND_SHORT_LABELS: Record<ExerciseKind, string> = {
  weight: 'kg × lần',
  reps: 'Số lần',
  time: 'Giây',
  cardio: 'Phút + km',
};
