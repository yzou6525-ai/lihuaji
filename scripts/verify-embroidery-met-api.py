#!/usr/bin/env python3
"""Verify our hand-curated Met accession records against the authoritative Collection API.
No copying of descriptions or image binaries, no blind record creation, no trained model.
The v1 OBJECT endpoint remains supported; v1 SEARCH was replaced by v1.1 in 2026.
"""
from __future__ import annotations
import argparse
import json
from pathlib import Path
import re
import time
from datetime import datetime, timezone
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "content" / "embroidery-world.json"
OUTPUT = ROOT / "docs" / "embroidery-encyclopedia" / "validation" / "met-api-audit.json"

def identity(text):
    return re.sub(r"[^a-z0-9]", "", str(text).casefold())

def check_record(row, payload):
    museum = row["museum"]
    want = int(row["source"]["url"].rstrip("/").rsplit("/", 1)[-1])
    errors = []
    if payload.get("objectID") != want:
        errors.append("object id mismatch")
    if identity(payload.get("accessionNumber")) != identity(museum["objectNumber"]):
        errors.append("accession number changed")
    if payload.get("classification") != "Textiles-Embroidered":
        errors.append("not classified as embroidered textile")
    if payload.get("isPublicDomain") is not True:
        errors.append("not Public Domain")
    # Verify image URLs only, do not mirror museum-controlled files or copy their text.
    picture = str(payload.get("primaryImageSmall") or "")
    if picture and not picture.startswith("https://images.metmuseum.org/"):
        errors.append("non-official image host")
    return {"id":row["id"], "objectID":want, "accession":museum["objectNumber"],
            "status":"verified" if not errors else "review", "errors":errors,
            "hasOfficialThumbnail":picture.startswith("https://images.metmuseum.org/")}

def fetch_object(object_id, timeout=14):
    url = f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{object_id}"
    for attempt in range(3):
        try:
            req = Request(url, headers={"User-Agent":"Lihuaji-Embroidery-Cultural-Archive/1.0 (GitHub Pages; public catalog audit)",
                                        "Accept":"application/json"})
            with urlopen(req, timeout=timeout) as response:
                return json.load(response)
        except (HTTPError, URLError, TimeoutError, OSError, json.JSONDecodeError):
            if attempt == 2:
                raise
            time.sleep(1 + attempt * 2)

def audit(limit=None, offline=False):
    rows = [x for x in json.loads(CATALOG.read_text(encoding="utf-8"))["records"] if x.get("museum")]
    if limit is not None:
        rows=rows[:limit]
    report=[]
    for row in rows:
        object_id = int(row["source"]["url"].rstrip("/").rsplit("/", 1)[-1])
        if offline:
            report.append({"id":row["id"],"objectID":object_id,"status":"not-checked","note":"Offline schema-only run"})
            continue
        try:
            report.append(check_record(row, fetch_object(object_id)))
        except Exception as exc:
            report.append({"id":row["id"],"objectID":object_id,"status":"unavailable",
                           "errors":[type(exc).__name__ + ": "+str(exc)[:130]]})
        time.sleep(0.38)
    return {"checkedAt":datetime.now(timezone.utc).isoformat(),
            "source":"https://collectionapi.metmuseum.org/public/collection/v1/objects/{objectID}",
            "purpose":"External change detection; requires editor decision for publication",
            "results":report,
            "verified":sum(1 for x in report if x["status"]=="verified"),
            "notVerified":sum(1 for x in report if x["status"]!="verified")}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--max",type=int,default=None,help="Audit only first N objects")
    p.add_argument("--offline",action="store_true",help="Do not use network; schema smoke test only")
    p.add_argument("--strict",action="store_true",help="Return failure if live checks are incomplete or mismatched")
    args=p.parse_args()
    report=audit(limit=args.max,offline=args.offline)
    OUTPUT.parent.mkdir(parents=True,exist_ok=True)
    OUTPUT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"verified":report["verified"],"notVerified":report["notVerified"],"total":len(report["results"]),
                      "report":str(OUTPUT.relative_to(ROOT))},ensure_ascii=False))
    if args.strict and report["notVerified"]:
        raise SystemExit(1)

if __name__=="__main__":
    main()
