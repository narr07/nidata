import sys, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

FDIR = sys.argv[1]; OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
def font(w): return TTFont(f'{FDIR}/plus-jakarta-sans-latin-{w}-normal.woff2')
F800, F700 = font(800), font(700)

def text_path(f, s, size, x, y, tracking=0):
    gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
    sc = size / upm; d = []; cx = x
    for ch in s:
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        tp = TransformPen(pen, (sc, 0, 0, -sc, cx, y))
        gs[g].draw(tp)
        d.append(pen.getCommands())
        cx += gs[g].width * sc + tracking
    return ' '.join(d), cx - tracking

# Palet
TEAL='#0E6E66'; TEAL_D='#0A4F4A'; RED='#C8102E'; INK='#13232B'; CHALK='#F6F8F7'; PAPER='#FFFDF7'

def mark(x=0, y=0, s=1, board=TEAL, huruf='#FFFFFF', titik='#ADDFD6'):
    """Huruf N (sekeluarga dengan NILUJI dan NILAPOR) dengan tiga titik data. Grid 256, dirender ke 64."""
    k = s / 4
    return f'''<g transform="translate({x} {y}) scale({k})">
  <rect width="256" height="256" rx="56" fill="{board}"/>
  <path d="M54.5 70V186M54.5 70L121.5 186M201.5 70V186" fill="none" stroke="{huruf}" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/>
  <g fill="{titik}"><circle cx="161.5" cy="70" r="13"/><circle cx="161.5" cy="109" r="13"/><circle cx="161.5" cy="148" r="13"/></g>
</g>'''

def svg(w, h, body, title):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{title}"><title>{title}</title>{body}</svg>\n'

def wordmark(x, base, size, ink):
    d, end = text_path(F800, 'NIDATA', size, x, base, tracking=-size*0.02)
    return f'<path d="{d}" fill="{ink}"/>', end

files = {}
files['logo-mark.svg'] = svg(64, 64, mark(), 'NIDATA')
files['logo-mark-mono.svg'] = svg(64, 64, mark(board=INK, titik='#FFFFFF'), 'NIDATA')
files['logo-mark-reverse.svg'] = svg(64, 64, mark(board='#FFFFFF', huruf=TEAL, titik='#48A99C'), 'NIDATA')

wm, end = wordmark(78, 46, 40, INK)
W = int(end + 6)
files['logo-horizontal.svg'] = svg(W, 64, mark() + wm, 'NIDATA')
wm2, _ = wordmark(78, 46, 40, '#FFFFFF')
files['logo-horizontal-reverse.svg'] = svg(W, 64, mark(board='#FFFFFF', huruf=TEAL, titik='#48A99C') + wm2, 'NIDATA')
wm3, _ = wordmark(78, 46, 40, INK)
files['logo-horizontal-mono.svg'] = svg(W, 64, mark(board=INK, titik='#FFFFFF') + wm3, 'NIDATA')

# Stacked + tagline
wm4, e4 = wordmark(0, 0, 40, INK)
tag, te = text_path(F700, 'Checklist & template administrasi SD', 13, 0, 0)
sw = max(e4, te)
files['logo-stacked.svg'] = svg(int(sw)+20, 170, mark((sw+20)/2-40, 4, 1.25) + f'<g transform="translate({(sw+20-e4)/2:.1f} 128)">{wm4}</g><g transform="translate({(sw+20-te)/2:.1f} 158)"><path d="{tag}" fill="#4B5D66"/></g>', 'NIDATA')

# Favicon sama dengan simbol berwarna
files['favicon.svg'] = files['logo-mark.svg']

# OG image 1200x630
wm5, e5 = wordmark(0, 0, 96, '#FFFFFF')
t1, t1e = text_path(F700, 'Checklist & template administrasi', 40, 0, 0)
t2, _ = text_path(F700, 'untuk operator, kepala sekolah, dan bendahara SD', 30, 0, 0)
og = f'''<rect width="1200" height="630" fill="{TEAL}"/>
<g opacity="0.07" stroke="#FFFFFF" stroke-width="2">{''.join(f'<line x1="0" y1="{y}" x2="1200" y2="{y}"/>' for y in range(60, 630, 44))}</g>
<rect x="0" y="606" width="1200" height="24" fill="{RED}"/>
{mark(96, 120, 2.2, board='#FFFFFF', huruf=TEAL, titik='#48A99C')}
<g transform="translate(270 228)">{wm5}</g>
<g transform="translate(100 400)"><path d="{t1}" fill="#FFFFFF"/></g>
<g transform="translate(100 452)"><path d="{t2}" fill="#CFE7E3"/></g>'''
files['og-image.svg'] = svg(1200, 630, og, 'NIDATA')

for k, v in files.items():
    open(f'{OUT}/{k}', 'w', encoding='utf-8', newline='\n').write(v)
print('\n'.join(files))
