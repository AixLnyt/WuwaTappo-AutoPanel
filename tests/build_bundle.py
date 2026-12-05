#!/usr/bin/env python3
"""把 src/*.js 與 src/style.css 組裝成單一腳本，行為與 inject.ps1 的 Build-Bundle 相同。

用法：python tests/build_bundle.py   -> 產生 dist/inject.bundle.js
"""
import glob
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent


def build() -> str:
    css = (ROOT / 'src' / 'style.css').read_text(encoding='utf-8')
    css = css.replace('\\', '\\\\').replace('`', '\\`').replace('${', '\\${')
    parts = ''.join(
        pathlib.Path(f).read_text(encoding='utf-8').rstrip('\r\n') + '\n'
        for f in sorted(glob.glob(str(ROOT / 'src' / '*.js')))
    )
    js = '(function(){\nvar CSS_TEXT = `' + css + '`;\n' + parts + '})();\n'
    out = ROOT / 'dist'
    out.mkdir(exist_ok=True)
    (out / 'inject.bundle.js').write_text(js, encoding='utf-8')
    return js


if __name__ == '__main__':
    print(len(build()), 'chars -> dist/inject.bundle.js')
