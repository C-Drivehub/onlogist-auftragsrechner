"""Generates the app icons (green tile, orange accent bar, white euro sign)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

GREEN = (47, 154, 104)
ORANGE = (242, 138, 60)
WHITE = (255, 255, 255)
FONT_PATH = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
OUT_DIR = Path(__file__).resolve().parent.parent / "src" / "icons"
MASKABLE_SAFE_ZONE = 0.8   # Android crops maskable icons to the inner 80 %


def draw_icon(size: int, maskable: bool) -> Image.Image:
    image = Image.new("RGB", (size, size), GREEN)
    draw = ImageDraw.Draw(image)
    content = size * (MASKABLE_SAFE_ZONE if maskable else 1)
    offset = (size - content) / 2
    bar_height = content * 0.09
    draw.rectangle([offset + content * 0.2, offset + content * 0.78, offset + content * 0.8, offset + content * 0.78 + bar_height], fill=ORANGE)
    font = ImageFont.truetype(FONT_PATH, int(content * 0.55))
    draw.text((size / 2, offset + content * 0.44), "€", font=font, fill=WHITE, anchor="mm")
    return image


OUT_DIR.mkdir(parents=True, exist_ok=True)
draw_icon(192, False).save(OUT_DIR / "icon-192.png")
draw_icon(512, False).save(OUT_DIR / "icon-512.png")
draw_icon(512, True).save(OUT_DIR / "icon-maskable-512.png")
print("icons written")
