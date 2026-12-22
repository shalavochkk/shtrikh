"""Рисует фирменные иконки «штриха» без внешних ассетов.

Запуск из папки проекта: python scripts/generate-icons.py
Нужен Pillow. Иконки рисуются с запасом и уменьшаются LANCZOS-фильтром.
"""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"

INK = "#151815"
LIME = "#D9FF58"
ORANGE = "#FF6B3D"


def draw_glyph(draw: ImageDraw.ImageDraw, size: int, scale: float, left: float, top: float,
               stroke: str = LIME, dot: str = ORANGE) -> None:
    """Три наклонных штриха и точка — тот же рисунок, что в LogoMark."""
    unit = size / 32 * scale

    def point(x: float, y: float) -> tuple[float, float]:
        return (left * size + x * unit, top * size + y * unit)

    width = max(1, round(3.4 * unit))
    radius = 3.4 * unit / 2
    for x1, x2 in ((8.5, 12.5), (15, 19), (21.5, 25.5)):
        start = point(x1, 22.5)
        end = point(x2, 9.5)
        draw.line([start, end], fill=stroke, width=width)
        for px, py in (start, end):
            draw.ellipse((px - radius, py - radius, px + radius, py + radius), fill=stroke)

    cx, cy = point(25.4, 22.1)
    r = 2.1 * unit
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=dot)


def render(size: int, mode: str) -> Image.Image:
    """mode: 'any' (скруглённый тёмный знак), 'apple' (без прозрачности), 'maskable' (лайм)."""
    ss = 4
    big = size * ss
    if mode == "apple":
        image = Image.new("RGB", (big, big), INK)
        draw = ImageDraw.Draw(image)
        draw_glyph(draw, big, 1.45, -0.225, -0.225)
    else:
        image = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        draw = ImageDraw.Draw(image)
        if mode == "maskable":
            draw.rectangle((0, 0, big, big), fill=LIME)
            draw_glyph(draw, big, 0.9, 0.05, 0.05, stroke=INK, dot=ORANGE)
        else:
            radius = round(big * 0.225)
            draw.rounded_rectangle((0, 0, big - 1, big - 1), radius=radius, fill=INK)
            draw_glyph(draw, big, 1.42, -0.21, -0.21)
    if mode == "apple":
        return image.resize((size, size), Image.Resampling.LANCZOS)
    return image.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    PUBLIC.mkdir(exist_ok=True)
    render(180, "apple").save(PUBLIC / "apple-touch-icon.png", optimize=True)
    render(192, "any").save(PUBLIC / "pwa-192x192.png", optimize=True)
    render(512, "any").save(PUBLIC / "pwa-512x512.png", optimize=True)
    render(512, "maskable").save(PUBLIC / "pwa-maskable-512x512.png", optimize=True)
    render(32, "any").save(PUBLIC / "favicon.ico", sizes=[(32, 32), (16, 16)])
    (PUBLIC / "favicon.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="none">'
        '<rect width="32" height="32" rx="10" fill="#151815"/>'
        '<path d="M8.5 22.5L12.5 9.5M15 22.5L19 9.5M21.5 22.5L25.5 9.5" stroke="#D9FF58" stroke-width="3.4" stroke-linecap="round"/>'
        '<circle cx="25.4" cy="22.1" r="2.1" fill="#FF6B3D"/></svg>\n',
        encoding="utf-8",
    )
    print("Иконки готовы:", ", ".join(sorted(p.name for p in PUBLIC.iterdir())))


if __name__ == "__main__":
    main()
