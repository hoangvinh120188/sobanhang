import { describe, expect, it } from 'vitest';
import { entryStage } from './gate';

describe('entryStage', () => {
  it('máy mới, chưa đăng nhập → đăng nhập', () => {
    expect(entryStage({ signedIn: false, hasPin: false, onboarded: false })).toBe('login');
  });
  it('tiệm cũ đã có dữ liệu nhưng chưa đăng nhập → đăng nhập', () => {
    expect(entryStage({ signedIn: false, hasPin: false, onboarded: true })).toBe('login');
  });
  it('đã có PIN nhưng đăng xuất → đăng nhập', () => {
    expect(entryStage({ signedIn: false, hasPin: true, onboarded: true })).toBe('login');
  });
  it('đã đăng nhập, chưa có PIN, chưa thiết lập tiệm → đặt PIN', () => {
    expect(entryStage({ signedIn: true, hasPin: false, onboarded: false })).toBe('pin-setup');
  });
  it('tiệm cũ đã đăng nhập, đã có dữ liệu nhưng chưa có PIN → đặt PIN', () => {
    expect(entryStage({ signedIn: true, hasPin: false, onboarded: true })).toBe('pin-setup');
  });
  it('đã đăng nhập, đã có PIN, chưa thiết lập tiệm → thiết lập', () => {
    expect(entryStage({ signedIn: true, hasPin: true, onboarded: false })).toBe('setup');
  });
  it('đã đăng nhập, đã có PIN, đã thiết lập → vào app', () => {
    expect(entryStage({ signedIn: true, hasPin: true, onboarded: true })).toBe('app');
  });
});
