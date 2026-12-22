#!/usr/bin/env python3
"""Assemble the static site: src/ -> dist/.
Replaces <!--#include NAME--> with src/_partials/NAME.html. Everything else is copied as-is.
Usage: python3 build.py [--relative]   (--relative rewrites root links for a file/preview build)
"""
import os, re, shutil, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
SRC, DIST = os.path.join(ROOT, "src"), os.path.join(ROOT, "dist")
rel = "--relative" in sys.argv
if rel: DIST = os.path.join(ROOT, "preview")
parts = {f[:-5]: open(os.path.join(SRC, "_partials", f), encoding="utf-8").read()
         for f in os.listdir(os.path.join(SRC, "_partials")) if f.endswith(".html")}
inc = re.compile(r"<!--#include\s+([\w-]+)\s*-->")
shutil.rmtree(DIST, ignore_errors=True)
for d, dirs, files in os.walk(SRC):
    dirs[:] = [x for x in dirs if not x.startswith("_")]
    out_dir = os.path.join(DIST, os.path.relpath(d, SRC)); os.makedirs(out_dir, exist_ok=True)
    for f in files:
        s, o = os.path.join(d, f), os.path.join(out_dir, f)
        if f.endswith(".html"):
            html = open(s, encoding="utf-8").read()
            for _ in range(3):
                html = inc.sub(lambda m: parts[m.group(1)], html)
            if rel and f != "404.html":
                depth = os.path.relpath(s, SRC).count(os.sep)
                pre = "../" * depth or "./"
                def fix(m):
                    attr, q, url = m.group(1), m.group(2), m.group(3)
                    path, _, frag = url.partition("#")
                    if path.endswith("/") or path == "": path += "index.html"
                    elif "." not in path.rsplit("/",1)[-1]: path += "/index.html"
                    return f'{attr}={q}{pre}{path.lstrip("/")}{"#"+frag if frag else ""}{q}'
                html = re.sub(r'(href|src|data-link)=(["\'])/(?!/)([^"\']*)\2', fix, html)
            open(o, "w", encoding="utf-8").write(html)
        else:
            shutil.copy2(s, o)
print("built", DIST)
