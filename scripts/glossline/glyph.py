#!/usr/bin/env python3
"""GlossLine renderer v1.0. LOCKED: add icons as JSON, never edit materials.
Usage: python glyph.py icons.json [--out out] [--size 4096]"""
import argparse, json, os, shutil, subprocess, sys

THEMES = {
 "light": dict(back=("#55555C","#2E2E33","#141417"), front=("#FFFFFF","#E9E9ED","#C6C6CD"),
               mark="#26262B", line="#111114", edge="#000000", edge_op=0.10, bleed=0.34),
 "dark":  dict(back=("#B9B9C3","#8E8E99","#666670"), front=("#FFFFFF","#EDEDF2","#CFCFD8"),
               mark="#26262B", line="#F5F5F7", edge="#000000", edge_op=0.12, bleed=0.30),
}
ACCENT = ("#3D63FF","#0A32F5","#0526C4")

def paths(ds, **attrs):
    a = " ".join(f'{k.replace("_","-")}="{v}"' for k, v in attrs.items())
    return "".join(f'<path d="{d}" {a}/>' for d in ds)

def lg(i, stops, x2=0, y2=1):
    s = "".join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o, c, a in stops)
    return f'<linearGradient id="{i}" x1="0" y1="0" x2="{x2}" y2="{y2}">{s}</linearGradient>'

def marks(icon, color):
    out = ""
    for m in icon.get("marks", []):
        if m.get("type") == "fill":
            out += paths([m["d"]], fill=color)
        else:
            out += paths([m["d"]], fill="none", stroke=color, stroke_width=m.get("w", 8),
                         stroke_linecap="round", stroke_linejoin="round")
    return out

def glass_svg(icon, theme, accent):
    t = THEMES[theme]
    back, front = icon.get("back", []), icon.get("front", [])
    bc = ACCENT if accent else t["back"]
    d = lg("gb", [(0,bc[0],1),(0.45,bc[1],1),(1,bc[2],1)], 0.35, 1)
    d += lg("gf", [(0,t["front"][0],1),(0.5,t["front"][1],1),(1,t["front"][2],1)], 0.2, 1)
    d += lg("sheen", [(0,"#FFFFFF",0.26),(0.5,"#FFFFFF",0.04),(1,"#FFFFFF",0)])
    d += lg("rimB", [(0,"#FFFFFF",0.50),(0.4,"#FFFFFF",0.08),(1,"#FFFFFF",0.16)], 0.35, 1)
    d += lg("rimF", [(0,"#FFFFFF",1),(0.55,"#FFFFFF",0.35),(1,"#FFFFFF",0.85)], 0.35, 1)
    rule = icon.get("rule", "nonzero")
    if back:
        d += f'<clipPath id="cb">{paths(back, clip_rule=rule)}</clipPath>'
    if front:
        d += f'<clipPath id="cf">{paths(front, clip_rule=rule)}</clipPath>'
    d += ('<filter id="blur" filterUnits="userSpaceOnUse" x="-32" y="-32" width="192" height="192">'
          '<feGaussianBlur stdDeviation="5"/></filter>'
          '<filter id="soft" filterUnits="userSpaceOnUse" x="-32" y="-32" width="192" height="192">'
          '<feGaussianBlur stdDeviation="2.5"/></filter>')
    b = ""
    if back:                                   # LAYER 1: glossy solid
        b += paths(back, fill="url(#gb)", fill_rule=rule)
        b += (f'<g clip-path="url(#cb)">{paths(back, fill="url(#sheen)", fill_rule=rule)}'
              f'{paths(back, fill="none", stroke="url(#rimB)", stroke_width=3)}</g>')
    if front:                                  # LAYER 2: frosted glass
        if back:                               # contact shadow, only where it falls on the back
            b += (f'<g clip-path="url(#cb)"><g transform="translate(0 2)" opacity="0.28">'
                  f'<g filter="url(#soft)">{paths(front, fill="#000000", fill_rule=rule)}</g></g></g>')
        b += paths(front, fill="url(#gf)", fill_rule=rule)
        b += '<g clip-path="url(#cf)">'
        if back:                               # blurred backdrop seen through the glass
            b += f'<g opacity="{t["bleed"]}"><g filter="url(#blur)">{paths(back, fill="url(#gb)", fill_rule=rule)}</g></g>'
        b += paths(front, fill="none", stroke=t["edge"], stroke_opacity=t["edge_op"], stroke_width=4.5)
        b += paths(front, fill="none", stroke="url(#rimF)", stroke_width=3)
        b += '</g>'
    # LAYER 3: rounded ink marks. White when there is no glass underneath.
    b += marks(icon, t["mark"] if front else "#FFFFFF")
    return wrap(d, b)

def line_svg(icon, theme, accent):
    color = ACCENT[1] if accent else THEMES[theme]["line"]
    b = paths(icon["line"], fill="none", stroke=color, stroke_width=9,
              stroke_linecap="round", stroke_linejoin="round")
    for dot in icon.get("line_fill", []):
        b += paths([dot], fill=color)
    return wrap("", b)

def wrap(defs, body):
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">'
            f'<defs>{defs}</defs>{body}</svg>')

def rasterize(svg_path, png_path, size):
    if shutil.which("rsvg-convert"):
        subprocess.run(["rsvg-convert","-w",str(size),"-h",str(size),svg_path,"-o",png_path], check=True)
        return
    # fallback: headless Chromium (do not use cairosvg: it ignores blur filters)
    from playwright.sync_api import sync_playwright
    svg = open(svg_path).read().replace('width="128" height="128"', f'width="{size}" height="{size}"', 1)
    with sync_playwright() as p:
        br = p.chromium.launch()
        pg = br.new_page(viewport={"width": size, "height": size})
        pg.set_content(f'<style>html,body{{margin:0;background:transparent}}svg{{display:block}}</style>{svg}')
        pg.screenshot(path=png_path, omit_background=True)
        br.close()

def qa(png, size):
    try:
        from PIL import Image
    except ImportError:
        return "QA skipped (Pillow missing)"
    im = Image.open(png)
    if im.mode != "RGBA" or im.size != (size, size):
        return f"FAIL: got {im.mode} {im.size}"
    a = im.getchannel("A")
    box = a.point(lambda v: 255 if v > 8 else 0).getbbox()
    if not box:
        return "FAIL: empty image"
    u = size / 128
    x0, y0, x1, y1 = [v / u for v in box]
    errs = []
    if min(x0, y0) < 11.5 or max(x1, y1) > 116.5: errs.append("outside safe area 12..116")
    if abs((x0+x1)/2 - 64) > 3 or abs((y0+y1)/2 - 64) > 3: errs.append("off centre >3u")
    if max(x1-x0, y1-y0) < 84: errs.append("too small (<84u)")
    info = f"box=({x0:.1f},{y0:.1f})-({x1:.1f},{y1:.1f})"
    return ("FAIL: " + "; ".join(errs) + " " + info) if errs else "PASS " + info

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("spec"); ap.add_argument("--out", default="out")
    ap.add_argument("--size", type=int, default=4096)
    ap.add_argument("--variants", default="glass")
    ap.add_argument("--themes", default="light")
    ap.add_argument("--accent", action="store_true")
    args = ap.parse_args()
    data = json.load(open(args.spec))
    os.makedirs(args.out, exist_ok=True)
    failed = False
    for icon in (data if isinstance(data, list) else [data]):
        for variant in args.variants.split(","):
            for theme in args.themes.split(","):
                fn = {"glass": glass_svg, "line": line_svg}[variant]
                stem = f'{icon["name"]}-{variant}-{theme}' + ("-accent" if args.accent else "")
                svg = os.path.join(args.out, stem + ".svg")
                png = os.path.join(args.out, f"{stem}-{args.size}.png")
                open(svg, "w").write(fn(icon, theme, args.accent))
                rasterize(svg, png, args.size)
                result = qa(png, args.size)
                failed |= result.startswith("FAIL")
                print(stem, result)
    sys.exit(1 if failed else 0)

if __name__ == "__main__":
    main()
