# Builds img/ (4K + 1920 webp, phone 9:16 crops at each focal point) and film/ (scroll frames) from the approved assets.
# Run: python tools/assets.py  (needs PIL + cv2; no ffmpeg)
import cv2, os, sys
from PIL import Image, ImageFilter
from concurrent.futures import ProcessPoolExecutor
A = 'C:/Users/uriya/fb-reels/wa/sites/cafe/assets/'
import numpy as np
C = 0.31640625  # a plain 9:16 crop of a 16:9 frame
# phone framing per hold: (focal x, visible width as a share of the source, vertical centre of the picture band)
# c1 and c5 sit on near-black, so the phone frame is pulled back to show the whole cup / bean, padded with roast black.
PHONE = {'c1': (.50, .54, .42), 'c2': (.52, C, .5), 'c3': (.62, C, .5), 'c4': (.45, C, .5), 'c5': (.50, .50, .42)}
CLIPS = {'k1': ('c1', 'c2'), 'k2': ('c4', 'c5')}
BG = np.array([13, 9, 6], np.float32)

def compose(im, cx, zw, by, OW, OH):
    S, H = im.size
    cw = zw * S; x0 = max(0, min(S - cw, cx * S - cw / 2))
    band = im.crop((round(x0), 0, round(x0 + cw), H))
    bh = round(H * OW / cw)
    if bh >= OH:  # plain crop fills the frame
        return band.resize((OW, bh), Image.LANCZOS).crop((0, (bh - OH) // 2, OW, (bh - OH) // 2 + OH))
    b = np.asarray(band.resize((OW, bh), Image.LANCZOS)).astype(np.float32)
    f = max(1, round(bh * .12)); a = np.ones(bh, np.float32)
    ramp = np.linspace(0, 1, f) ** 1.5; a[:f] = ramp; a[-f:] = ramp[::-1]
    b = b * a[:, None, None] + BG * (1 - a[:, None, None])
    out = np.tile(BG, (OH, OW, 1)); y = round(by * OH - bh / 2); y = max(0, min(OH - bh, y))
    out[y:y + bh] = b
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))

def still(n):
    im = Image.open(A + n + '.png').convert('RGB')
    assert im.size == (3840, 2160), im.size
    im.save(f'img/{n}-3840.webp', quality=86, method=6)
    im.resize((1920, 1080), Image.LANCZOS).save(f'img/{n}-1920.webp', quality=84, method=6)
    if n in PHONE:
        c = compose(im, *PHONE[n], 1215, 2160)
        c.save(f'img/{n}-m1215.webp', quality=86, method=6)
        c.resize((720, 1280), Image.LANCZOS).save(f'img/{n}-m720.webp', quality=84, method=6)
    if n == 'c1':
        og = im.resize((1200, 675), Image.LANCZOS).crop((0, 22, 1200, 652)); og.save('img/og.jpg', quality=86)
    return n

# Frames are packed into sprite atlases of PER frames (COLS x ROWS) so the film needs ~32 requests, not 242
# (GitHub Pages answers bursts of hundreds of small files with transient 503s). The page draws each frame by its source rect.
PER, COLS = 8, 4

def save_atlas(frames, path, q):
    w, h = frames[0].size; rows = (len(frames) + COLS - 1) // COLS
    at = Image.new('RGB', (w * COLS, h * rows))
    for j, fr in enumerate(frames): at.paste(fr, ((j % COLS) * w, (j // COLS) * h))
    at.save(path, quality=q, method=4)

def clip(k):
    cap = cv2.VideoCapture(A + k + '.mp4'); n = int(cap.get(7)); a, b = PHONE[CLIPS[k][0]], PHONE[CLIPS[k][1]]; i = 0
    D, M = [], []
    while True:
        ok, fr = cap.read()
        if not ok: break
        i += 1
        im = Image.fromarray(cv2.cvtColor(fr, cv2.COLOR_BGR2RGB))
        D.append(im.filter(ImageFilter.UnsharpMask(1.2, 40, 2)))
        t = (i - 1) / max(1, n - 1); t = t * t * (3 - 2 * t); p = [a[j] + (b[j] - a[j]) * t for j in range(3)]
        M.append(compose(im, *p, 608, 1080).filter(ImageFilter.UnsharpMask(1, 40, 2)))
    for x in range(0, i, PER):
        save_atlas(D[x:x + PER], f'film/d/{k}_a{x // PER:02d}.webp', 82)
        save_atlas(M[x:x + PER], f'film/m/{k}_a{x // PER:02d}.webp', 80)
    return k, i

if __name__ == '__main__':
    with ProcessPoolExecutor(6) as ex:
        print(list(ex.map(still, [a for a in sys.argv[1:] if a != 'clips'] or (['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'] if not sys.argv[1:] else []))))
        if not sys.argv[1:] or 'clips' in sys.argv: print(list(ex.map(clip, ['k1', 'k2'])))
