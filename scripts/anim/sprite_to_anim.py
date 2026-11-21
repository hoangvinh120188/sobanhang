"""Cắt bảng khung hình (sprite sheet) thành ảnh động WebP chạy tới lui.

Dùng: python scripts/anim/sprite_to_anim.py <sheet.jpg> <cột> <hàng> <out.webp> [--order 1,2,3] [--sort] [--pick N]
  --order : thứ tự khung (đánh số từ 1, đọc trái→phải, trên→dưới) nếu bảng vẽ lộn xộn
  --sort  : tự xếp khung theo độ cao đỉnh người (cao → thấp), dùng cho động tác hạ người
  --pick N: sau khi xếp, lấy N khung chia đều (bảng nhiều khung quá dài)
  --noscale: không chỉnh cỡ theo bề ngang (động tác làm người dài ra/ngắn lại, vd hít đất)
  --inset P: cắt mỗi ô lùi vào P px hai bên (bỏ mảnh ô bên cạnh dính mép)
Các bước: cắt ô → chỉ giữ hình chính (bỏ mảnh ô bên cạnh lấn sang) → chỉnh cỡ cho bằng khung đầu
→ căn khớp theo dải dưới (sàn, chân, ghế đứng yên) → chèn khung pha trộn → WebP động.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

SIZE = 320          # cạnh ảnh ra (px)
HOLD_END = 450      # ms dừng ở hai đầu động tác
STEP = 260          # ms mỗi khung vẽ ở giữa
BLENDS = 0          # không trộn mờ: trộn hai tư thế khác nhau ra hình ma chồng hình
WHITE = (255, 255, 255)


def ink(img, thr=235):
    a = np.asarray(img.convert('L'), dtype=np.float32)
    return a < thr


def main_subject(img):
    """Xóa mảnh vẽ không nối với hình lớn nhất (đầu/tay của ô bên cạnh lấn sang)."""
    m = ndimage.binary_dilation(ink(img, 245), iterations=6)
    lab, n = ndimage.label(m)
    if n <= 1:
        return img
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    keep_ids = [i + 1 for i, s in enumerate(sizes) if s >= sizes.max() * 0.08]
    keep = np.isin(lab, keep_ids)
    # mảnh nhỏ chạm mép ô coi là lấn sang, bỏ
    for i in keep_ids:
        ys, xs = np.where(lab == i)
        h, w = m.shape
        touches = xs.min() <= 2 or xs.max() >= w - 3 or ys.min() <= 2 or ys.max() >= h - 3
        if touches and sizes[i - 1] < sizes.max() * 0.3:
            keep &= lab != i
    a = np.asarray(img).copy()
    a[~keep] = 255
    return Image.fromarray(a)


def bbox(img):
    ys, xs = np.where(ink(img))
    return xs.min(), ys.min(), xs.max(), ys.max()


def place(img, scale, cx, by, canvas):
    """Đặt img (đã co theo scale) lên nền trắng, tâm ngang cx, đáy nội dung tại by."""
    x0, y0, x1, y1 = bbox(img)
    sub = img.crop((x0, y0, x1 + 1, y1 + 1))
    sub = sub.resize((max(1, round(sub.width * scale)), max(1, round(sub.height * scale))), Image.LANCZOS)
    out = Image.new('RGB', (canvas, canvas), WHITE)
    out.paste(sub, (round(cx - sub.width / 2), round(by - sub.height)))
    return out


def align_dx(ref, img, band=0.3, rng=30):
    r, m = ink(ref).astype(np.float32), ink(img).astype(np.float32)
    ys = np.where(r.sum(1) > 0)[0]
    y0 = int(ys.max() - (ys.max() - ys.min()) * band)
    best, bd = -1, 0
    for dx in range(-rng, rng + 1):
        s = (r[y0:] * np.roll(m, dx, 1)[y0:]).sum()
        if s > best:
            best, bd = s, dx
    return bd


def main():
    args = sys.argv[1:]
    src, cols, rows, out = args[0], int(args[1]), int(args[2]), args[3]
    sheet = Image.open(src).convert('RGB')
    w, h = sheet.size
    cw, ch = w // cols, h // rows
    ins = int(args[args.index('--inset') + 1]) if '--inset' in args else 0
    fr = [sheet.crop((c * cw + ins, r * ch, (c + 1) * cw - ins, (r + 1) * ch)) for r in range(rows) for c in range(cols)]
    fr = [main_subject(f) for f in fr]
    if '--order' in args:
        fr = [fr[int(x) - 1] for x in args[args.index('--order') + 1].split(',')]
    if '--sort' in args:
        fr.sort(key=lambda f: bbox(f)[1])
    if '--pick' in args:
        n = int(args[args.index('--pick') + 1])
        idx = np.linspace(0, len(fr) - 1, n).round().astype(int)
        fr = [fr[i] for i in idx]

    # chỉnh cỡ: bề ngang nội dung bằng khung đầu (tạ, ghế, thân người dài gần như không đổi)
    widths = [bbox(f)[2] - bbox(f)[0] for f in fr]
    canvas = 1024
    ref_w = widths[0]
    target = canvas * 0.84
    base = target / max(ref_w, max(bbox(f)[3] - bbox(f)[1] for f in fr) * 1.0)
    if '--noscale' in args:
        widths = [ref_w] * len(fr)
    placed = [place(f, base * ref_w / wd, canvas / 2, canvas * 0.94, canvas) for f, wd in zip(fr, widths)]
    ref = placed[0]
    placed = [ref] + [Image.fromarray(np.roll(np.asarray(p), align_dx(ref, p), 1)) for p in placed[1:]]
    # cắt chung, giữ vuông
    m = np.zeros((canvas, canvas), bool)
    for p in placed:
        m |= ink(p)
    ys, xs = np.where(m)
    side = max(xs.max() - xs.min(), ys.max() - ys.min()) + 40
    cx, cy = (xs.min() + xs.max()) // 2, (ys.min() + ys.max()) // 2
    box = (cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2)

    def crop(p):
        bg = Image.new('RGB', (canvas * 2, canvas * 2), WHITE)
        bg.paste(p, (canvas // 2, canvas // 2))
        b = tuple(v + canvas // 2 for v in box)
        return bg.crop(b).resize((SIZE, SIZE), Image.LANCZOS)

    fr = [crop(p) for p in placed]
    seq = fr + fr[-2:0:-1]
    frames, durs = [], []
    n = len(seq)
    for i in range(n):
        frames.append(seq[i])
        durs.append(HOLD_END if i in (0, len(fr) - 1) else STEP)
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=durs, loop=0, quality=65, method=6)
    half = sum(durs[: len(fr) - 1])
    print(f'{out}: {len(frames)} frames, cycle {sum(durs)} ms, down-phase {half} ms')


if __name__ == '__main__':
    main()
