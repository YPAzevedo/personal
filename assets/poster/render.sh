#!/bin/sh
# Draws the poster and prints it on old paper, giving poster.webp.
# Needs: pip install fonttools brotli playwright pillow numpy, and Chrome.
set -e
cd "$(dirname "$0")"
for font in bangers luckiest-guy; do
  mkdir -p "x_$font" && tar xzf "$(npm pack --silent "@fontsource/$font")" -C "x_$font"
done
python3 art.py
python3 - <<'PY'
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width": 1000, "height": 1350})
    page.set_content('<body style="margin:0">' + open("art.svg").read())
    page.screenshot(path="art.png")
PY
python3 age.py
