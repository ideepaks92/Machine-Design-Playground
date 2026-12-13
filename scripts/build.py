#!/usr/bin/env python3
"""Build index.html: one self-contained page with the CSS and every script inlined.

    python3 scripts/build.py            write index.html
    python3 scripts/build.py --check    write nothing; exit 1 if index.html is not what src/ and vendor/ build

Needs Python 3.8+ and nothing else.
"""
import argparse
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHELL = 'src/shell.html'  # the page skeleton; holds the two placeholders below
CSS = 'src/style.css'
OUT = 'index.html'
CSS_MARK = '/*__CSS__*/'
SCRIPTS_MARK = '<!--__SCRIPTS__-->'

# Load order matters: a script may use the globals made by the scripts above it.
FILES = [
    'vendor/three.min.js',                  # three.js r128 (MIT)
    'vendor/OrbitControls.js',              # three.js r128 examples/js/controls (MIT)
    'src/js/math.js',                       # constraint analysis, plane-stress FEA, sections; no DOM
    'src/js/presets.js',                    # real machines for the constraint and load-path labs
    'src/js/core.js',                       # stage, G3 helpers, label layer, panel UI kit, router, home
    'src/js/scene-constraint.js',           # SCENES.constraint
    'src/js/scene-fea.js',                  # SCENES.fea
    'src/js/scenes-misc.js',                # the smaller animated scenes
    'src/js/lessons.js',                    # CHAPTERS (areas), LESSONS (studies), TAKEAWAYS, About
    'src/js/scene-coupling.js',             # SCENES.coupling
    'src/js/scene-hold.js',                 # SCENES.hold
    'src/js/practice.js',                   # PRACTICE ("In practice" cards), SCENES.locate
    'src/js/studies/lessons-flexure.js',    # self-contained study modules: each one adds its scenes,
    'src/js/studies/lessons-compliant.js',  # studies and practice cards to the globals above
    'src/js/studies/lessons-linkage.js',
    'src/js/studies/lessons-actuation.js',
    'src/js/studies/lessons-actuators.js',
    'src/js/studies/lessons-gears.js',
]


def read(path):
    """Read a repo-relative (or absolute) path as UTF-8 text, keeping its line endings."""
    with open(ROOT / path, encoding='utf-8', newline='') as f:
        return f.read()


def write(path, text):
    p = ROOT / path
    p.parent.mkdir(parents=True, exist_ok=True)
    with open(p, 'w', encoding='utf-8', newline='') as f:
        f.write(text)


def block(code):
    # '</script' inside a script would end the inline block early; '<\/script' means the same to JavaScript
    return '<script>\n' + code.replace('</script', '<\\/script') + '\n</script>'


def assemble(shell, css, scripts):
    """The page: the shell with the CSS and the script blocks in place of the two placeholders."""
    parts = shell.split(CSS_MARK)
    if len(parts) != 2 or parts[1].count(SCRIPTS_MARK) != 1:
        raise ValueError(f'{SHELL} must hold {CSS_MARK} once and, after it, {SCRIPTS_MARK} once')
    head, rest = parts
    mid, tail = rest.split(SCRIPTS_MARK)
    return head + css + mid + '\n'.join(block(s) for s in scripts) + tail


def build():
    return assemble(read(SHELL), read(CSS), [read(f) for f in FILES])


def main():
    ap = argparse.ArgumentParser(description='Build index.html from src/ and vendor/.')
    ap.add_argument('--check', action='store_true', help='write nothing; exit 1 if the output file is out of date')
    ap.add_argument('--out', default=OUT, help='output file (default: %(default)s)')
    args = ap.parse_args()
    missing = [p for p in [SHELL, CSS] + FILES if not (ROOT / p).is_file()]
    if missing:
        sys.exit('missing: ' + ', '.join(missing)
                 + '\nTo recreate src/ and vendor/ from a built page: python3 scripts/unpack.py page.html')
    try:
        html = build()
    except ValueError as e:
        sys.exit(str(e))
    kb = len(html.encode('utf-8')) // 1024
    if args.check:
        if not (ROOT / args.out).is_file() or read(args.out) != html:
            sys.exit(f'{args.out} is out of date: run python3 scripts/build.py and commit the result')
        print(f'{args.out} is up to date ({kb} KB, {len(FILES)} scripts)')
        return
    write(args.out, html)
    print(f'wrote {args.out} ({kb} KB, {len(FILES)} scripts)')


if __name__ == '__main__':
    main()
