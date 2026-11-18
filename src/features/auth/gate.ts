export type EntryStage = 'kitchen' | 'login' | 'pin-setup' | 'setup' | 'app';

/** Quyết định người dùng đang ở bước nào: máy làm món chưa thiết lập tiệm vào thẳng màn làm món; còn lại qua đăng nhập, đặt PIN, thiết lập tiệm, rồi vào app. */
export function entryStage({
  signedIn,
  hasPin,
  onboarded,
  kitchen = false,
}: {
  signedIn: boolean;
  hasPin: boolean;
  onboarded: boolean;
  kitchen?: boolean;
}): EntryStage {
  if (!onboarded && kitchen) return 'kitchen';
  if (!signedIn) return 'login';
  if (!hasPin) return 'pin-setup';
  return onboarded ? 'app' : 'setup';
}
