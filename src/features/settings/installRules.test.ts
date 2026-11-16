import { describe, expect, it } from 'vitest';
import {
  INSTALL_BAR_DISMISS_MS,
  isNonSafariIOSBrowser,
  shouldShowInAppReminder,
  shouldShowInstallBar,
} from './installRules';

const DAY = 24 * 3600 * 1000;
const BASE_TIME = 1_700_000_000_000;

describe('shouldShowInstallBar', () => {
  it('ẩn khi app đã được cài', () => {
    expect(shouldShowInstallBar({ installed: true, dismissedAt: null, now: BASE_TIME })).toBe(false);
  });

  it('ẩn khi app đã cài dù đã bấm Để sau quá 3 ngày', () => {
    expect(
      shouldShowInstallBar({ installed: true, dismissedAt: BASE_TIME - 5 * DAY, now: BASE_TIME }),
    ).toBe(false);
  });

  it('hiện khi chưa cài và chưa từng bấm Để sau', () => {
    expect(shouldShowInstallBar({ installed: false, dismissedAt: null, now: BASE_TIME })).toBe(true);
    expect(shouldShowInstallBar({ installed: false, dismissedAt: undefined, now: BASE_TIME })).toBe(true);
  });

  it('ẩn khi mới bấm Để sau trong vòng 3 ngày', () => {
    expect(
      shouldShowInstallBar({
        installed: false,
        dismissedAt: BASE_TIME - (3 * DAY - 1),
        now: BASE_TIME,
      }),
    ).toBe(false);
  });

  it('hiện lại tại mốc đúng 3 ngày kể từ lúc bấm Để sau', () => {
    expect(
      shouldShowInstallBar({
        installed: false,
        dismissedAt: BASE_TIME - INSTALL_BAR_DISMISS_MS,
        now: BASE_TIME,
      }),
    ).toBe(true);
  });

  it('hiện lại khi đã quá 3 ngày kể từ lúc bấm Để sau', () => {
    expect(
      shouldShowInstallBar({
        installed: false,
        dismissedAt: BASE_TIME - 4 * DAY,
        now: BASE_TIME,
      }),
    ).toBe(true);
  });
});

describe('shouldShowInAppReminder', () => {
  it('hiện chỉ khi chưa cài và chưa từng tắt', () => {
    expect(shouldShowInAppReminder({ installed: false, done: false })).toBe(true);
  });

  it('ẩn khi đã cài', () => {
    expect(shouldShowInAppReminder({ installed: true, done: false })).toBe(false);
  });

  it('ẩn khi người dùng đã tắt dải nhắc', () => {
    expect(shouldShowInAppReminder({ installed: false, done: true })).toBe(false);
  });

  it('ẩn khi vừa đã cài vừa đã tắt', () => {
    expect(shouldShowInAppReminder({ installed: true, done: true })).toBe(false);
  });
});

describe('isNonSafariIOSBrowser', () => {
  it('trả false với Safari chuẩn trên iPhone', () => {
    const safariUA =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
    expect(isNonSafariIOSBrowser(safariUA)).toBe(false);
  });

  it('nhận biết Zalo, Facebook, Chrome, Firefox, Instagram trên iPhone', () => {
    expect(isNonSafariIOSBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Zalo/24.0')).toBe(true);
    expect(isNonSafariIOSBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) FBAN/FBIOS')).toBe(true);
    expect(isNonSafariIOSBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) CriOS/120.0')).toBe(true);
    expect(isNonSafariIOSBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) FxiOS/120.0')).toBe(true);
    expect(isNonSafariIOSBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Instagram 300.0')).toBe(true);
  });
});
