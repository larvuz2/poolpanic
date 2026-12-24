#!/usr/bin/python3 -I
"""sheet.py OUT.jpg COLS CELL_W file1 file2 …   a contact sheet (file name under each picture)."""
import sys
from PIL import Image, ImageDraw
out, cols, cw = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
files = sys.argv[4:]
ims = [Image.open(f).convert("RGB") for f in files]
ch = int(cw * ims[0].height / ims[0].width)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new("RGB", (cols * cw, rows * (ch + 16)), (20, 20, 20))
d = ImageDraw.Draw(sheet)
for i, (im, f) in enumerate(zip(ims, files)):
    x, y = (i % cols) * cw, (i // cols) * (ch + 16)
    sheet.paste(im.resize((cw, ch), Image.LANCZOS), (x, y + 16))
    d.text((x + 4, y + 2), f.split("/")[-1][:60], fill=(255, 255, 255))
sheet.save(out, quality=88)
