#!/usr/bin/env python3
"""作業中の画面を rxrwiki.com/test/ で試すための test/ を作る。
使い方: python3 tools/make-test.py <出力先（main を checkout したフォルダ）>
- index.html に <base href="/"> を入れ、データ・画像は本番（ルート）のものを使う
- js/ は test/js/ に写し、読み込み先を test/js/ に向ける
- 仕様書 tools/spec/ を test/spec/ に写す
- 検索に出ないよう noindex を付ける（robots.txt でも /test/ を除外する）"""
import os, re, shutil, sys
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.join(sys.argv[1], "test")
shutil.rmtree(out, ignore_errors=True)
shutil.copytree(os.path.join(src, "js"), os.path.join(out, "js"))
s = open(os.path.join(src, "index.html"), encoding="utf-8").read()
assert s.count("<head>") == 1
s = s.replace("<head>", '<head>\n<base href="/">\n<meta name="robots" content="noindex">', 1)
s = re.sub(r'(import\(\s*["\'])\./js/', r'\1./test/js/', s)
s = re.sub(r'(src=["\'])(\./)?js/', r'\1test/js/', s)
open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(s)
# 仕様書（tools/spec/make.py で作る）を test/spec/ に
sp = os.path.join(src, "tools", "spec")
if os.path.isdir(sp):
    shutil.copytree(sp, os.path.join(out, "spec"), ignore=shutil.ignore_patterns("*.py"))
rb = os.path.join(sys.argv[1], "robots.txt")
r = open(rb, encoding="utf-8").read()
if "Disallow: /test/" not in r:
    open(rb, "w", encoding="utf-8").write(r.replace("Disallow: /tools/", "Disallow: /tools/\nDisallow: /test/", 1))
print("ok", out)
