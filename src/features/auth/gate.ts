export type EntryStage = 'login' | 'pin-setup' | 'setup' | 'app';

/** Quyết định người dùng đang ở bước nào: chưa đăng nhập thì đăng nhập, chưa có PIN thì đặt PIN, rồi thiết lập tiệm, rồi vào app. */
export function entryStage({
  signedIn,
  hasPin,
  onboarded,
}: {
  signedIn: boolean;
  hasPin: boolean;
  onboarded: boolean;
}): EntryStage {
  if (!signedIn) return 'login';
  if (!hasPin) return 'pin-setup';
  return onboarded ? 'app' : 'setup';
}
