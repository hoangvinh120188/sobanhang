export type EntryStage = 'login' | 'setup' | 'app';

/** Quyết định người dùng đang ở bước nào: chưa đăng nhập thì đăng nhập trước, rồi mới thiết lập tiệm, rồi vào app. */
export function entryStage({ signedIn, onboarded }: { signedIn: boolean; onboarded: boolean }): EntryStage {
  if (!signedIn) return 'login';
  return onboarded ? 'app' : 'setup';
}
