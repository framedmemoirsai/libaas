"""Cuts the three sample photos into what the figure and wardrobe use.
Outlines are hand-traced per photo. Run: python3 -I cut-sample.py <gown> <top> <jeans> <heels> <outdir>"""
import sys
import cv2
import numpy as np

gown_src, top_src, jeans_src, heels_src, out = sys.argv[1:6]

def mask_of(shape, polys):
    m = np.zeros(shape[:2], np.uint8)
    for p in polys:
        cv2.fillPoly(m, [np.array(p, np.int32)], 255, cv2.LINE_AA)
    return m

def rows(img, mask, w, h, y0=None, y1=None):
    """Stretches every row of the outline to the full width, so it wraps the front of the body."""
    ys = np.where(mask.max(axis=1) > 127)[0]
    y0, y1 = ys[0] if y0 is None else y0, ys[-1] if y1 is None else y1
    res = np.zeros((h, w, 3), np.uint8)
    for j in range(h):
        y = int(round(y0 + (y1 - y0) * j / (h - 1)))
        xs = np.where(mask[y] > 127)[0]
        if len(xs) < 2:
            res[j] = res[j - 1] if j else 0
            continue
        line = img[y : y + 1, xs[0] + 1 : xs[-1]]
        res[j] = cv2.resize(line, (w, 1), interpolation=cv2.INTER_LINEAR)[0]
    return res

def patch(img, quad, w, h):
    """A straightened strip of cloth: corners top-left, top-right, bottom-right, bottom-left."""
    m = cv2.getPerspectiveTransform(np.float32(quad), np.float32([[0, 0], [w, 0], [w, h], [0, h]]))
    return cv2.warpPerspective(img, m, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)

def card(img, mask, size=600):
    """The garment alone on white, for the wardrobe."""
    x, y, w, h = cv2.boundingRect((mask > 127).astype(np.uint8))
    s = size * 0.92 / max(w, h)
    crop = cv2.resize(img[y : y + h, x : x + w], None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)
    a = cv2.resize(mask[y : y + h, x : x + w], (crop.shape[1], crop.shape[0])).astype(np.float32)[..., None] / 255
    canvas = np.full((size, size, 3), (255, 255, 255), np.float32)
    oy, ox = (size - crop.shape[0]) // 2, (size - crop.shape[1]) // 2
    roi = canvas[oy : oy + crop.shape[0], ox : ox + crop.shape[1]]
    roi[:] = crop * a + roi * (1 - a)
    return canvas.astype(np.uint8)

def save(name, img):
    cv2.imwrite(f"{out}/{name}.jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 90])

# --- blue gown (750x1000) ---
im = cv2.imread(gown_src)
hand = mask_of(im.shape, [[(70, 462), (105, 440), (130, 432), (150, 438), (182, 450), (178, 458), (150, 458), (140, 484), (112, 494), (80, 490)]])
im = cv2.inpaint(im, hand, 5, cv2.INPAINT_TELEA)
cv2.ellipse(im, (283, 130), (43, 25), 0, 0, 360, (225, 230, 233), -1, cv2.LINE_AA)
body = [(228, 120), (245, 128), (265, 150), (300, 156), (325, 140), (335, 125), (368, 140), (370, 200), (372, 320), (380, 400), (384, 500), (396, 600), (406, 720), (420, 800), (412, 830), (440, 930), (390, 940), (330, 915), (270, 930), (200, 905), (130, 900), (88, 878), (115, 800), (130, 690), (118, 670), (135, 580), (150, 500), (165, 420), (180, 330), (174, 300), (172, 225), (190, 135)]
sl = [(190, 135), (180, 135), (170, 180), (155, 290), (130, 370), (85, 390), (82, 440), (100, 455), (160, 430), (175, 380), (180, 330), (174, 300), (172, 225)]
sr = [(368, 130), (392, 145), (402, 240), (413, 350), (432, 420), (436, 445), (420, 495), (385, 498), (368, 440), (380, 380), (378, 320), (370, 260), (368, 190)]
bm = mask_of(im.shape, [body])
save("blue-gown-body", rows(im, bm, 512, 1024, 124, 925))
save("blue-gown-sleeve", patch(im, [(376, 165), (396, 165), (428, 492), (372, 492)], 128, 512))
save("blue-gown", card(im, mask_of(im.shape, [body, sl, sr])))

# --- pink top (194x259) ---
im = cv2.imread(top_src)
# price tag: covered with the cloth just below it, turned over
im[76:107, 91:108] = im[108:139, 91:108][::-1]
body = [(80, 56), (100, 70), (115, 58), (135, 72), (147, 95), (143, 130), (146, 180), (150, 215), (145, 243), (110, 240), (85, 232), (45, 244), (30, 222), (33, 175), (42, 130), (40, 88), (60, 68)]
sl = [(40, 80), (30, 90), (20, 140), (1, 222), (30, 226), (38, 170), (48, 110)]
sr = [(140, 82), (158, 96), (166, 150), (172, 230), (146, 232), (142, 160), (138, 110)]
big = cv2.resize(im, None, fx=4, fy=4, interpolation=cv2.INTER_LANCZOS4)
four = lambda p: [(x * 4, y * 4) for x, y in p]
bm = mask_of(big.shape, [four(body)])
save("pink-top-body", rows(big, bm, 512, 640, 64 * 4, 236 * 4))
save("pink-top-sleeve", patch(big, four([(146, 90), (160, 94), (170, 228), (147, 230)]), 128, 512))
save("pink-top", card(big, mask_of(big.shape, [four(body), four(sl), four(sr)])))

# --- ripped wide jeans (194x259) ---
im = cv2.imread(jeans_src)
# watermark: covered with the denim just above it
im[226:247, 148:182] = im[204:225, 146:180][::-1]
left = [(62, 24), (99, 27), (98, 90), (93, 125), (78, 190), (66, 249), (3, 232), (22, 160), (40, 100), (48, 55)]
right = [(99, 27), (138, 26), (149, 50), (158, 100), (173, 180), (184, 253), (106, 257), (101, 190), (96, 120), (98, 90)]
big = cv2.resize(im, None, fx=4, fy=4, interpolation=cv2.INTER_LANCZOS4)
for name, poly in (("l", left), ("r", right)):
    save(f"ripped-jeans-{name}", rows(big, mask_of(big.shape, [four(poly)]), 320, 1024, 30 * 4, 247 * 4))
save("ripped-jeans", card(big, mask_of(big.shape, [four(left), four(right)])))

# --- tan strappy heels: the wardrobe picture only (the sandals on the figure are modelled) ---
# rough hand-traced outlines, tightened by GrabCut
im = cv2.resize(cv2.imread(heels_src)[68:454, 0:386], (772, 772), interpolation=cv2.INTER_CUBIC)
P = lambda p: np.array(p, np.int32)
a = [(120,115),(160,103),(230,82),(300,12),(345,2),(420,18),(480,62),(500,110),(492,150),(450,182),(390,197),(330,188),(300,200),(262,232),(240,255),(252,300),(285,345),(268,362),(235,372),(212,420),(195,450),(170,480),(150,525),(128,528),(100,500),(82,440),(78,380),(68,330),(66,250),(85,222),(110,212),(160,165),(215,120),(160,135),(130,145)]
b = [(445,272),(490,275),(515,290),(560,318),(612,362),(625,385),(612,420),(622,480),(645,545),(668,615),(668,632),(645,636),(630,620),(595,545),(560,500),(520,520),(500,560),(500,610),(478,660),(470,690),(440,710),(395,735),(330,771),(215,771),(240,720),(275,690),(283,640),(300,590),(330,570),(380,560),(450,560),(470,500),(500,460),(470,465),(440,450),(408,390),(400,335),(415,295)]
holes = [ [(352,80),(420,75),(465,85),(482,110),(470,150),(440,168),(380,175),(335,160),(322,130),(330,100)],
          [(445,310),(466,318),(470,360),(470,420),(455,440),(430,400),(425,340)] ]
m = np.full(im.shape[:2], cv2.GC_BGD, np.uint8)
soft = np.zeros_like(m); cv2.fillPoly(soft, [P(a), P(b)], 1)
grow = cv2.dilate(soft, np.ones((9,9), np.uint8))
m[grow == 1] = cv2.GC_PR_BGD; m[soft == 1] = cv2.GC_PR_FGD
core = cv2.erode(soft, np.ones((21,21), np.uint8))
for h in holes: cv2.fillPoly(m, [P(h)], cv2.GC_PR_BGD)
bg, fg = np.zeros((1,65)), np.zeros((1,65))
cv2.grabCut(im, m, None, bg, fg, 8, cv2.GC_INIT_WITH_MASK)
mask = np.where((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3,3), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(mask)
mask = np.where(np.isin(lab, [i for i in range(1, n) if st[i, 4] > 4000]), 255, 0).astype(np.uint8)
mask = cv2.GaussianBlur(mask, (3,3), 0)
mask = cv2.GaussianBlur(cv2.erode(mask, np.ones((3, 3), np.uint8), iterations=2), (3, 3), 0)
al = mask.astype(np.float32)[..., None] / 255
save("strappy-heels", card(im, mask))
