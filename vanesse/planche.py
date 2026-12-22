"""Planche de cotes : la vue de dessus, une main et les mesures. python planche.py"""
import os, sys; from PIL import Image, ImageDraw, ImageFont
ICI = os.path.dirname(os.path.abspath(__file__)); a = Image.open(ICI + "/images/plan.png").convert("RGBA"); W, H = 1500, 1300; f = Image.new("RGBA", (W, H), (255, 255, 255, 255)); d = ImageDraw.Draw(f); pc = 1400 / 24      # pixels par cm
F = lambda t, g=False: ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if g else ''}.ttf", t)
cx, cy = 750, 660; M = [(-1.6, -10.4), (-1.75, -8), (-2.5, -6), (-3.7, -4), (-4.6, -1.6), (-6.4, 1), (-6.9, 2.0), (-6.1, 2.5), (-4.9, 1.7), (-3.9, .4), (-3.6, 1.8), (-4.0, 5), (-4.1, 7), (-3.3, 7.4), (-2.7, 6.6), (-2.1, 2.6), (-1.7, 2.6), (-1.6, 6.5), (-1.45, 8.5), (-.55, 8.8), (0, 8), (.1, 2.8), (.5, 2.8), (1.0, 6.4), (1.3, 7.9), (2.15, 7.9), (2.4, 7), (2.05, 2.3), (2.4, 2), (3.3, 4.3), (3.9, 5.5), (4.7, 5.2), (4.7, 4.2), (4.0, 1), (3.7, -2), (3.3, -4.5), (2.5, -6.6), (2.1, -8.4), (2.1, -10.4)]
def lis(P, n=10):
    o = []
    for i in range(len(P) - 1):
        p = [P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]]
        for k in range(n): t = k / n; o.append(tuple(.5 * (2 * p[1][q] + (p[2][q] - p[0][q]) * t + (2 * p[0][q] - 5 * p[1][q] + 4 * p[2][q] - p[3][q]) * t * t + (3 * p[1][q] - p[0][q] - 3 * p[2][q] + p[3][q]) * t ** 3) for q in (0, 1)))
    return o + [P[-1]]
m = [(cx + x * pc, cy - y * pc + 60) for x, y in lis(M)]; d.polygon(m, fill=(236, 232, 226)); d.line(m, fill=(178, 170, 160), width=5); d.rectangle([0, 1095, W, H], fill=(255, 255, 255)); f.alpha_composite(a, (cx - 700, cy - 700)); o = Image.new('RGBA', (W, H)); ImageDraw.Draw(o).line([q for q in m if q[1] < 1095], fill=(255, 255, 255, 150), width=4); o.putalpha(Image.composite(o.getchannel('A'), Image.new('L', (W, H)), Image.eval(a.getchannel('A'), lambda v: 255 if v > 128 else 0).crop((-50, 40, 1450, 1340)))); f.alpha_composite(o)
def cote(x0, y0, x1, y1, t, v=False): d.line([(x0, y0), (x1, y1)], fill=(200, 74, 11), width=4); [d.line([(x - (10 if v else 0), y - (0 if v else 10)), (x + (10 if v else 0), y + (0 if v else 10))], fill=(200, 74, 11), width=4) for x, y in ((x0, y0), (x1, y1))]; b = d.textbbox((0, 0), t, font=F(34, True)); d.text(((x0 + x1) / 2 - b[2] / 2, y0 - 56) if not v else (x0 - 128, (y0 + y1) / 2 + 60), t, font=F(34, True), fill=(23, 26, 56))
cote(cx - 10 * pc, 110, cx + 10 * pc, 110, "20 cm"); al = a.getchannel("A").getbbox(); cote(1375, cy - 700 + al[1], 1375, cy - 700 + al[3], f"{(al[3] - al[1]) / pc:.0f} cm", True)
for i, (g, t) in enumerate((("7,9 g", "en tout, dont 3,6 g de batterie"), ("133 cm²", "de cellules solaires en écailles"), ("0,2 W", "pour voler, 3 W reçus au soleil"))): x = 70 + i * 470; d.text((x, 1125), g, font=F(56, True), fill=(200, 74, 11)); d.text((x, 1200), t, font=F(24), fill=(60, 64, 95))
f.convert("RGB").save(ICI + "/images/planche.jpg", quality=90)
