"""Derive reproducible digital palettes from locally mirrored Cleveland Museum CC0 images.

Only records with explicit license == CC0 and Cleveland Museum attribution qualify.
Input images are already present in the repo; no web scraping or external API.
The result is OUR algorithmic extraction, NOT a museum-approved color standard.

Requirements: Python 3.11+, Pillow.
"""
from __future__ import annotations
import hashlib
import json
import math
import re
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "content/patterns.json"
OUT_JSON = ROOT / "content/color-atlas-museum.json"
OUT_JS = ROOT / "assets/museum-palette-presets.js"
TARGET = 100

def hexcolor(rgb):
    return "#" + "".join(f"{int(x):02X}" for x in rgb)

def distance(c1, c2):
    return math.sqrt(sum((a-b)**2 for a, b in zip(c1,c2)))

def select_colors(filename):
    image=ImageOps.exif_transpose(Image.open(filename))
    image.thumbnail((180,180))
    image=image.convert("RGB")
    quant=image.quantize(colors=28, method=Image.Quantize.MEDIANCUT)
    pal=quant.getpalette()
    counts=quant.getcolors() or []
    ranked=[]
    for count,index in counts:
        rgb=tuple(pal[index*3:index*3+3])
        brightest=max(rgb); darkest=min(rgb)
        chroma=brightest-darkest
        light=sum(rgb)/3
        # Reject near-white museum photograph mats and extreme dark photographic voids.
        if light>245 and chroma<12 or light<10:
            continue
        score=count*(1.05 + min(0.45,chroma/340))
        ranked.append((score,rgb))
    ranked.sort(reverse=True)
    output=[]
    for _,rgb in ranked:
        if all(distance(rgb,c)>=44 for c in output):
            output.append(rgb)
        if len(output)>=6:
            break
    return [hexcolor(v) for v in output] if len(output)>=6 else []

def main():
    patterns=json.loads(CATALOG.read_text(encoding="utf-8-sig"))
    eligible=[]
    for p in patterns:
        source=str(p.get("source") or "")
        if p.get("license","").lower()!="cc0" or not ("克利夫兰" in source or "Cleveland" in source):
            continue
        img=p.get("thumbnail") or p.get("image")
        if not isinstance(img,str) or img.startswith("/") or ".." in img:
            continue
        file=ROOT/img
        if not file.is_file():
            continue
        try:
            hexes=select_colors(file)
        except Exception as e:
            print(f"Skip invalid source image {img}: {type(e).__name__}")
            continue
        if len(hexes)<6:
            continue
        # prefer visually differentiated schemes over washed out palettes
        spread=len(set(hexes))
        if spread<6:
            continue
        mean_chroma=sum(max(int(h[i:i+2],16) for i in [1,3,5])-min(int(h[i:i+2],16) for i in [1,3,5]) for h in hexes)
        eligible.append((mean_chroma,p,hexes))
    # A deterministic, balanced selection of 100 distinct works: prioritize chromatic
    # color variety, then interleave brighter and muted examples, stable by ID.
    eligible.sort(key=lambda item:(-item[0],str(item[1].get("id"))))
    if len(eligible)<TARGET:
        raise RuntimeError(f"Only {len(eligible)} valid Cleveland CC0 candidate artworks, require {TARGET}")
    by_bands=[eligible[i::4] for i in range(4)]
    ordered=[]
    for rank in range(max(map(len,by_bands))):
        for band in by_bands:
            if rank<len(band):
                ordered.append(band[rank])
    schemes=[];colors=[]
    for k,(_,p,swatches) in enumerate(ordered[:TARGET]):
        title=str(p.get("title") or p.get("originalTitle") or p["id"]).strip()
        url=p.get("sourceUrl") or p.get("sourceApiUrl") or ""
        if not str(url).startswith("https://"):
            continue
        source={
            "institution":"Cleveland Museum of Art",
            "workId":p["id"],
            "accession":p.get("accession",""),
            "title":title,
            "url":url,
            "imagePath":p.get("thumbnail") or p.get("image"),
            "license":"CC0",
            "rightsPolicy":"https://www.clevelandart.org/open-access",
            "derivation":"Pillow local image color quantization; independent digital sample, not museum official palette or calibrated object color."
        }
        s_id="cma-derived-"+str(p["id"]).replace(" ","-")
        schemes.append({"id":s_id,"name":title[:26]+" · 馆藏取色","colors":swatches,"source":"museum-derivative",
                        "sourceUrl":url,"license":"CC0 source image; colors derived by Lihuaji",
                        "description":"基于克利夫兰艺术博物馆开放藏品图像计算提取，非馆方官方配色或文物实物测色。",
                        "artwork":source})
        for n,hex_value in enumerate(swatches):
            colors.append({"id":s_id+"-"+str(n+1),"name":title[:18]+" · 色阶 "+str(n+1),
                           "hex":hex_value,"group":"馆藏取色","source":"museum-derivative",
                           "sourceUrl":url,"license":"CC0 source image","artworkId":p["id"]})
    if len(schemes)!=TARGET:
        raise RuntimeError(f"Only {len(schemes)} artworks have valid source URLs, require {TARGET}")
    result={"version":"2026-10-20","method":"Deterministic Pillow MEDIANCUT on local licensed preview images; six separated RGB colors per work",
            "notice":"These are newly calculated digital reference colors based on CMA CC0 images; they are NOT official museum swatches or measured historical pigments.",
            "sources":[{"name":"Cleveland Museum of Art Open Access","url":"https://www.clevelandart.org/open-access","license":"CC0"}],
            "stats":{"schemes":len(schemes),"colorEntries":len(colors),"uniqueHex":len(set(x["hex"] for x in colors))},
            "colors":colors,"schemes":schemes}
    OUT_JSON.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    js=[{"name":s["name"],"colors":s["colors"],"source":"CMA CC0 digital extraction, not museum-certified"} for s in schemes]
    OUT_JS.write_text("// Algorithmically sampled from public-domain Cleveland Museum images (CC0).\n"
                      "// NOT official museum palettes, and not measured silk thread shades.\n"
                      "export const museumPalettes = "+json.dumps(js,ensure_ascii=False,indent=1)+";\n",encoding="utf-8")
    print(json.dumps({"museumRecords":len(schemes),"museumColors":len(colors),
                      "uniqueMuseumHex":result["stats"]["uniqueHex"],
                      "eligibleArtworks":len(eligible),
                      "examples":[{"name":s["name"],"source":s["sourceUrl"]} for s in schemes[:3]]},ensure_ascii=False))
if __name__=="__main__":
    main()
