from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
ICONS = PUBLIC / "icons"
ICONS.mkdir(parents=True, exist_ok=True)

FONT = "C:/Windows/Fonts/simsun.ttc"
PAPER = "#f4efe4"
CINNABAR = "#a63b2c"
CREAM = "#fbf8f1"


def draw_icon(size: int) -> Image.Image:
    scale = 4
    canvas = size * scale
    image = Image.new("RGB", (canvas, canvas), PAPER)
    draw = ImageDraw.Draw(image)

    # 淡淡的纸纹
    for y in range(0, canvas, 9 * scale):
        draw.line([(0, y), (canvas, y)], fill="#efe8da", width=1)

    pad = int(canvas * 0.15)
    radius = int(canvas * 0.12)
    draw.rounded_rectangle(
        [pad, pad, canvas - pad, canvas - pad],
        radius=radius,
        fill=CINNABAR,
    )
    inset = pad + int(canvas * 0.028)
    draw.rounded_rectangle(
        [inset, inset, canvas - inset, canvas - inset],
        radius=max(1, radius - int(canvas * 0.025)),
        outline=CREAM,
        width=max(2, int(canvas * 0.007)),
    )

    font_size = int(canvas * 0.43)
    font = ImageFont.truetype(FONT, font_size)
    draw.text(
        (canvas / 2, canvas / 2 + canvas * 0.012),
        "伤",
        font=font,
        fill=CREAM,
        anchor="mm",
    )

    return image.resize((size, size), Image.LANCZOS)


for name, size in [
    ("icon-192.png", 192),
    ("icon-512.png", 512),
    ("apple-touch-icon.png", 180),
]:
    draw_icon(size).save(ICONS / name, optimize=True)
    print(f"Wrote {ICONS / name}")

(PUBLIC / "favicon.svg").write_text(
    """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="10" fill="#f4efe4"/>
  <rect x="9" y="9" width="46" height="46" rx="7" fill="#a63b2c"/>
  <rect x="12.5" y="12.5" width="39" height="39" rx="5" fill="none" stroke="#fbf8f1" stroke-opacity=".55" stroke-width="1"/>
  <text x="32" y="45" text-anchor="middle" font-family="Songti SC, SimSun, serif" font-size="29" fill="#fbf8f1">伤</text>
</svg>
""",
    encoding="utf-8",
)
print("Wrote favicon.svg")
