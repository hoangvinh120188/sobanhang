import { describe, expect, it } from 'vitest';
import { entryStage } from './gate';

describe('entryStage', () => {
  it('máy mới, chưa đăng nhập → đăng nhập', () => {
    expect(entryStage({ signedIn: false, onboarded: false })).toBe('login');
  });
  it('tiệm cũ đã có dữ liệu nhưng chưa đăng nhập → đăng nhập', () => {
    expect(entryStage({ signedIn: false, onboarded: true })).toBe('login');
  });
  it('đã đăng nhập, chưa thiết lập tiệm → thiết lập', () => {
    expect(entryStage({ signedIn: true, onboarded: false })).toBe('setup');
  });
  it('đã đăng nhập, đã thiết lập → vào app', () => {
    expect(entryStage({ signedIn: true, onboarded: true })).toBe('app');
  });
});
