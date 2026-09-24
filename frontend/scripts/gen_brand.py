from PIL import Image
import urllib.request, os

URL = "https://customer-assets-0z36b82j.emergentagent.net/job_ticker-phone-app/artifacts/gkdd300e_eventvexa.jpeg"
OUT = "/app/frontend/assets/images"
WHITE = (255, 255, 255)

src_path = "/tmp/eventvexa.jpeg"
urllib.request.urlretrieve(URL, src_path)
img = Image.open(src_path).convert("RGB")


def trim(im, bg=WHITE, tol=12):
    from PIL import ImageChops
    bgim = Image.new("RGB", im.size, bg)
    diff = ImageChops.difference(im, bgim).convert("L")
    mask = diff.point(lambda p: 255 if p > tol else 0)
    bbox = mask.getbbox()
    return im.crop(bbox) if bbox else im


def square_on_white(im, size, pad_frac):
    inner = int(size * (1 - pad_frac))
    w, h = im.size
    scale = min(inner / w, inner / h)
    nw, nh = max(1, int(w * scale)), max(1, int(h * scale))
    im2 = im.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGB", (size, size), WHITE)
    canvas.paste(im2, ((size - nw) // 2, (size - nh) // 2))
    return canvas


full = trim(img)
fw, fh = full.size

# EV mark = top portion of the logo (above the wordmark)
mark = trim(full.crop((0, 0, fw, int(fh * 0.63))))

# App icon (iOS/Android legacy): mark centered on white, modest padding
square_on_white(mark, 1024, 0.16).save(os.path.join(OUT, "icon.png"))

# Android adaptive foreground: mark with generous safe-zone padding on white
square_on_white(mark, 1024, 0.32).save(os.path.join(OUT, "adaptive-icon.png"))

# Splash: full logo (mark + wordmark) centered on white
square_on_white(full, 1200, 0.22).save(os.path.join(OUT, "splash-image.png"))

# Favicon
square_on_white(mark, 96, 0.12).save(os.path.join(OUT, "favicon.png"))

print("mark size", mark.size, "full size", full.size)
print("generated: icon.png, adaptive-icon.png, splash-image.png, favicon.png")
