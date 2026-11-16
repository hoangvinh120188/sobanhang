import { describe, expect, it } from 'vitest';
import { DEFAULT_DISPLAY, displayAttrs, parseDisplay } from './display';

describe('parseDisplay', () => {
  it('trả về mặc định khi giá trị là null', () => {
    expect(parseDisplay(null)).toEqual(DEFAULT_DISPLAY);
  });

  it('trả về mặc định khi chuỗi rỗng', () => {
    expect(parseDisplay('')).toEqual(DEFAULT_DISPLAY);
  });

  it('trả về mặc định khi JSON hỏng', () => {
    expect(parseDisplay('{size: "lon"')).toEqual(DEFAULT_DISPLAY);
  });

  it('trả về mặc định khi JSON không phải object', () => {
    expect(parseDisplay('null')).toEqual(DEFAULT_DISPLAY);
    expect(parseDisplay('123')).toEqual(DEFAULT_DISPLAY);
    expect(parseDisplay('["lon"]')).toEqual(DEFAULT_DISPLAY);
  });

  it('giữ nguyên khi đủ trường hợp lệ', () => {
    const raw = JSON.stringify({
      size: 'cuc-lon',
      weight: 'dam',
      font: 'be-vietnam',
      accent: 'xanh-duong',
      contrast: true,
    });
    expect(parseDisplay(raw)).toEqual({
      size: 'cuc-lon',
      weight: 'dam',
      font: 'be-vietnam',
      accent: 'xanh-duong',
      contrast: true,
    });
  });

  it('bù mặc định cho các trường bị thiếu', () => {
    expect(parseDisplay(JSON.stringify({ size: 'rat-lon' }))).toEqual({
      ...DEFAULT_DISPLAY,
      size: 'rat-lon',
    });
    expect(parseDisplay(JSON.stringify({ contrast: true }))).toEqual({
      ...DEFAULT_DISPLAY,
      contrast: true,
    });
  });

  it('thay giá trị lạ bằng mặc định nhưng giữ các trường hợp lệ khác', () => {
    const raw = JSON.stringify({
      size: 'khong-lo',
      weight: 'dam',
      font: 'arial',
      accent: 'cam',
      contrast: 'true',
    });
    expect(parseDisplay(raw)).toEqual({
      size: DEFAULT_DISPLAY.size,
      weight: 'dam',
      font: DEFAULT_DISPLAY.font,
      accent: 'cam',
      contrast: DEFAULT_DISPLAY.contrast,
    });
  });

  it('trả về bản sao mới không làm thay đổi DEFAULT_DISPLAY', () => {
    const parsed = parseDisplay(null);
    parsed.size = 'cuc-lon';
    expect(DEFAULT_DISPLAY.size).toBe('lon');
  });
});

describe('displayAttrs', () => {
  it('chuyển cấu hình mặc định thành các thuộc tính data-*', () => {
    expect(displayAttrs(DEFAULT_DISPLAY)).toEqual({
      'data-size': 'lon',
      'data-weight': 'thuong',
      'data-font': 'may',
      'data-accent': 'xanh-la',
      'data-contrast': '0',
    });
  });

  it('chuyển cấu hình tùy chỉnh và tương phản cao thành các thuộc tính data-*', () => {
    expect(
      displayAttrs({
        size: 'vua',
        weight: 'dam',
        font: 'be-vietnam',
        accent: 'tim',
        contrast: true,
      }),
    ).toEqual({
      'data-size': 'vua',
      'data-weight': 'dam',
      'data-font': 'be-vietnam',
      'data-accent': 'tim',
      'data-contrast': '1',
    });
  });
});
