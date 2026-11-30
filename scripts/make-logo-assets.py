"""Gera os assets da marca SetTrack a partir da logo oficial (webp com alfa).

Requer Pillow:  python3 scripts/make-logo-assets.py
Fonte: public/brand/settrack-logo.webp (não é alterada).
Saídas: public/brand/logo-full.png, public/brand/logo-mark.png,
        public/icons/*.png e public/favicon.svg.
"""

import base64
import io
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = os.path.join(ROOT, "public", "brand", "settrack-logo.webp")
BRAND_DIR = os.path.join(ROOT, "public", "brand")
ICONS_DIR = os.path.join(ROOT, "public", "icons")

ALPHA_THRESHOLD = 16
INK = (13, 15, 16)


def load_source() -> Image.Image:
    image = Image.open(SOURCE).convert("RGBA")
    # Zera impurezas de compressão em pixels praticamente transparentes.
    cleaned = image.copy()
    alpha = image.getchannel("A")
    cleaned.putalpha(alpha.point(lambda value: 0 if value <= 8 else value))
    return cleaned


def content_bbox(image: Image.Image, box=None) -> tuple:
    alpha = image.getchannel("A")
    if box:
        alpha = alpha.crop(box)
        offset = (box[0], box[1])
    else:
        offset = (0, 0)
    mask = alpha.point(lambda value: 255 if value > ALPHA_THRESHOLD else 0)
    bbox = mask.getbbox()
    if not bbox:
        raise SystemExit("Nenhum pixel visível encontrado na logo.")
    return (bbox[0] + offset[0], bbox[1] + offset[1], bbox[2] + offset[0], bbox[3] + offset[1])


def alpha_rows(image: Image.Image, box) -> list:
    alpha = image.getchannel("A").crop(box)
    mask = alpha.point(lambda value: 255 if value > ALPHA_THRESHOLD else 0)
    return [mask.crop((0, y, mask.width, y + 1)).getbbox() is not None for y in range(mask.height)]


def bands(rows: list) -> list:
    result, start = [], None
    for index, filled in enumerate(rows):
        if filled and start is None:
            start = index
        elif not filled and start is not None:
            result.append((start, index - 1))
            start = None
    if start is not None:
        result.append((start, len(rows) - 1))
    return result


def trim(image: Image.Image, box: tuple) -> Image.Image:
    return image.crop(box)


def resize_alpha(image: Image.Image, width: int) -> Image.Image:
    height = max(1, round(image.height * width / image.width))
    # RGBa = premultiplicado: evita halos claros ao reduzir sobre fundo escuro.
    return image.convert("RGBa").resize((width, height), Image.LANCZOS).convert("RGBA")


def mark_icon(mark: Image.Image, size: int, coverage: float, rounded: bool) -> Image.Image:
    scale = 4
    canvas = Image.new("RGBA", (size * scale, size * scale), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    if rounded:
        draw.rounded_rectangle(
            (0, 0, size * scale - 1, size * scale - 1),
            radius=int(size * scale * 0.22),
            fill=INK + (255,),
        )
    else:
        draw.rectangle((0, 0, size * scale - 1, size * scale - 1), fill=INK + (255,))

    target_w = int(size * scale * coverage)
    logo = resize_alpha(mark, target_w)
    logo = logo.resize((target_w, logo.height), Image.LANCZOS) if logo.height > target_w else logo
    x = (size * scale - logo.width) // 2
    y = (size * scale - logo.height) // 2
    canvas.alpha_composite(logo, (x, y))
    return canvas.resize((size, size), Image.LANCZOS)


def main() -> None:
    source = load_source()
    full_bbox = content_bbox(source)
    rows = alpha_rows(source, full_bbox)
    found = bands(rows)

    full = trim(source, full_bbox)
    if len(found) >= 2:
        # Lockup com símbolo + wordmark: a primeira banda é o símbolo.
        mark_top, mark_bottom = found[0]
        mark = trim(source, (full_bbox[0], full_bbox[1] + mark_top, full_bbox[2], full_bbox[1] + mark_bottom + 1))
    else:
        # Arquivo só com o símbolo: ele mesmo é o recorte da marca.
        mark = full

    os.makedirs(BRAND_DIR, exist_ok=True)
    os.makedirs(ICONS_DIR, exist_ok=True)
    # Tamanho de exibição confortável (o lockup aparece com ~164 px de largura no máximo).
    resize_alpha(full, 760).save(os.path.join(BRAND_DIR, "logo-full.png"), optimize=True)
    resize_alpha(mark, 600).save(os.path.join(BRAND_DIR, "logo-mark.png"), optimize=True)

    mark_icon(mark, 192, 0.80, rounded=True).save(os.path.join(ICONS_DIR, "icon-192.png"), optimize=True)
    mark_icon(mark, 512, 0.80, rounded=True).save(os.path.join(ICONS_DIR, "icon-512.png"), optimize=True)
    mark_icon(mark, 512, 0.66, rounded=False).save(os.path.join(ICONS_DIR, "maskable-512.png"), optimize=True)
    mark_icon(mark, 180, 0.80, rounded=True).save(os.path.join(ICONS_DIR, "apple-touch-icon.png"), optimize=True)
    mark_icon(mark, 32, 0.80, rounded=True).save(os.path.join(ICONS_DIR, "favicon-32.png"), optimize=True)
    favicon64 = mark_icon(mark, 64, 0.80, rounded=True)
    favicon64.save(os.path.join(ICONS_DIR, "favicon-64.png"), optimize=True)

    buffer = io.BytesIO()
    favicon64.save(buffer, format="PNG", optimize=True)
    encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
    with open(os.path.join(ROOT, "public", "favicon.svg"), "w", encoding="utf-8") as handle:
        handle.write(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">\n'
            f'  <image width="64" height="64" href="data:image/png;base64,{encoded}"/>\n'
            "</svg>\n"
        )

    print(f"logo-full {full.size}  logo-mark {mark.size}  bandas={len(found)}")


if __name__ == "__main__":
    main()
