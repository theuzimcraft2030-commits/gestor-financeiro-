#!/usr/bin/env python3
"""Junta os fontes em um único HTML: dist/gestor-casal.html"""
import pathlib
root = pathlib.Path(__file__).parent
src = root
css = (src / "style.css").read_text(encoding="utf-8")
import sys
cloud = "--cloud" in sys.argv
files = ["core.js", "parse.js", "engine.js", "charts.js", "app.js", "views1.js", "views2.js", "views3.js", "views4.js", "demo.js"] + (["cloud.js"] if cloud else []) + ["main.js"]
js = "\n".join((src / f).read_text(encoding="utf-8") for f in files)
if cloud: js += "\nACT.lock = () => lock();\n"
csp = ("default-src 'none'; script-src 'unsafe-inline' https://cdnjs.cloudflare.com; style-src 'unsafe-inline'; "
       "img-src data: blob:; worker-src blob: https://cdnjs.cloudflare.com; connect-src 'none'; form-action 'none'; base-uri 'none'")
html = f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#05060F">
<meta name="color-scheme" content="dark">
<meta name="referrer" content="no-referrer">
{"" if cloud else f'<meta http-equiv="Content-Security-Policy" content="{csp}">'}
{'<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icon-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Gestor Casal"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">' if cloud else ""}
<title>Gestor do Casal</title>
<style>
{css}
</style>
</head>
<body>
<div id="app"></div>
<noscript>Ative o JavaScript para usar o Gestor do Casal.</noscript>
<script>
{js}
</script>
</body>
</html>
"""
out = pathlib.Path(sys.argv[sys.argv.index("--out") + 1]) if "--out" in sys.argv else root / "dist" / "gestor-casal.html"
out.write_text(html, encoding="utf-8")
print(out, len(html), "bytes")
