#!/usr/bin/env python3
"""Split a page made by build.py back into src/ and vendor/ (the reverse of build.py).

Use it when someone edited the single-file build directly, or to import a build made elsewhere:

    python3 scripts/unpack.py page.html                   write src/ and vendor/ from page.html
    python3 scripts/unpack.py --compare a.html b.html     list the parts that differ between two builds

Before writing anything it checks that build.py turns the parts back into the same page.
"""
import argparse
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build import CSS, CSS_MARK, FILES, SCRIPTS_MARK, SHELL, assemble, write  # noqa: E402

# Words each part must contain, so a script never lands in the wrong file.
SIGNATURES = {
    'vendor/three.min.js': 'Three.js Authors',
    'vendor/OrbitControls.js': 'THREE.OrbitControls = OrbitControls',
    'src/js/math.js': 'math core',
    'src/js/presets.js': 'Presets: real-world machine examples',
    'src/js/core.js': 'Core: three.js stage',
    'src/js/scene-constraint.js': 'SCENES.constraint =',
    'src/js/scene-fea.js': 'SCENES.fea =',
    'src/js/scenes-misc.js': 'SCENES.elastic =',
    'src/js/lessons.js': 'const LESSONS',
    'src/js/scene-coupling.js': 'SCENES.coupling =',
    'src/js/scene-hold.js': 'SCENES.hold =',
    'src/js/practice.js': 'const PRACTICE',
    'src/js/studies/lessons-flexure.js': 'SCENES.fxtrade =',
    'src/js/studies/lessons-compliant.js': 'SCENES.cmdist =',
    'src/js/studies/lessons-linkage.js': 'SCENES.fourbar =',
    'src/js/studies/lessons-actuation.js': 'SCENES.sea =',
    'src/js/studies/lessons-actuators.js': 'SCENES.actuators =',
    'src/js/studies/lessons-gears.js': 'SCENES.gears =',
}
BLOCK = re.compile(r'<script>\n(.*?)\n</script>', re.S)


def load(path):
    with open(path, encoding='utf-8', newline='') as f:
        return f.read()


def split(html):
    """(shell, css, scripts, tidy) of a page made by build.py.

    tidy is the page with exactly one newline between script blocks, which is what build.py writes.
    Raises ValueError if the page does not have the expected shape.
    """
    a = html.find('<style>')
    b = html.find('</style>', a + 1)
    if a < 0 or b < 0:
        raise ValueError('no <style>...</style> block')
    blocks = list(BLOCK.finditer(html, b))
    if len(blocks) != len(FILES):
        raise ValueError(f'expected {len(FILES)} <script> blocks, found {len(blocks)}')
    for m, n in zip(blocks, blocks[1:]):
        if html[m.end():n.start()].strip():
            raise ValueError(f'unexpected content between two <script> blocks at character {m.end()}')
    first, last = blocks[0].start(), blocks[-1].end()
    shell = html[:a] + '<style>' + CSS_MARK + html[b:first] + SCRIPTS_MARK + html[last:]
    css = html[a + len('<style>'):b]
    scripts = [m.group(1).replace('<\\/script', '</script') for m in blocks]
    tidy = html[:first] + '\n'.join(m.group(0) for m in blocks) + html[last:]
    return shell, css, scripts, tidy


def parts(html):
    shell, css, scripts, _ = split(html)
    return [(SHELL, shell), (CSS, css)] + list(zip(FILES, scripts))


def main():
    ap = argparse.ArgumentParser(description='Split a built page back into src/ and vendor/.')
    ap.add_argument('pages', nargs='+', metavar='page.html')
    ap.add_argument('--compare', action='store_true', help='compare two built pages part by part; write nothing')
    args = ap.parse_args()
    try:
        if args.compare:
            if len(args.pages) != 2:
                ap.error('--compare takes two pages')
            pa, pb = (parts(load(p)) for p in args.pages)
            diff = [name for (name, x), (_, y) in zip(pa, pb) if x != y]
            print('every part is the same' if not diff else 'these parts differ: ' + ', '.join(diff))
            sys.exit(1 if diff else 0)
        if len(args.pages) != 1:
            ap.error('give one page to unpack')
        html = load(args.pages[0])
        shell, css, scripts, tidy = split(html)
    except (OSError, ValueError) as e:
        sys.exit(f'unpack: {e}')
    wrong = [f for f, s in zip(FILES, scripts) if SIGNATURES[f] not in s]
    if wrong:
        sys.exit('unpack: these parts are not what build.py expects in their place: ' + ', '.join(wrong))
    rebuilt = assemble(shell, css, scripts)
    if rebuilt == html:
        note = 'build.py rebuilds the page byte for byte'
    elif rebuilt == tidy:
        note = 'build.py rebuilds the page, apart from blank lines between script blocks'
    else:
        sys.exit('unpack: build.py would not rebuild the same page from these parts; nothing written')
    write(SHELL, shell)
    write(CSS, css)
    for f, s in zip(FILES, scripts):
        write(f, s)
    print(f'wrote {SHELL}, {CSS} and {len(FILES)} scripts; {note}')


if __name__ == '__main__':
    main()
