# Draws the Originals card art (public/games/*.svg, 300x400). Run: python brand/games-art.py
# Each card: a coloured backdrop with light, one shaded object in the top 60% (the name covers the bottom).
import os
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'games')

def card(bg1, bg2, glow, body, defs=''):
    stars = ''.join(f'<circle cx="{(i*73)%300}" cy="{(i*41)%250}" r="{1 + i%2}" fill="#fff" opacity="{0.15 + (i%4)*0.08:.2f}"/>' for i in range(1, 26))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><defs>
<linearGradient id="bg" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="{bg1}"/><stop offset="1" stop-color="{bg2}"/></linearGradient>
<radialGradient id="gl" cx=".5" cy=".38" r=".55"><stop offset="0" stop-color="{glow}" stop-opacity=".75"/><stop offset="1" stop-color="{glow}" stop-opacity="0"/></radialGradient>
<linearGradient id="rays" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="10" stdDeviation="9" flood-color="#000" flood-opacity=".45"/></filter>{defs}</defs>
<rect width="300" height="400" fill="url(#bg)"/><rect width="300" height="400" fill="url(#gl)"/>
<path d="M150 -20 L60 400 H110 Z M150 -20 L190 400 H240 Z" fill="url(#rays)"/>{stars}
<g filter="url(#sh)">{body}</g></svg>'''

def cube(x, y, s, top, left, right, pips_top, pips_l, pips_r):
    h = s * .58
    T = f'M{x} {y} l{s} {h/2*1} l{-s} {h/2} l{-s} {-h/2} z'
    def face_pts(pts, ox, oy, ux, uy, vx, vy):
        return ''.join(f'<ellipse cx="{ox+ux*a+vx*b:.1f}" cy="{oy+uy*a+vy*b:.1f}" rx="{s*.09:.1f}" ry="{s*.06:.1f}" fill="#2a1460" transform="rotate({-30 if uy<0 else 30} {ox+ux*a+vx*b:.1f} {oy+uy*a+vy*b:.1f})"/>' for a, b in pts)
    L = f'M{x-s} {y+h/2} l{s} {h/2} v{s} l{-s} {-h/2} z'
    R = f'M{x} {y+h} l{s} {-h/2} v{s} l{-s} {h/2} z'
    out = f'<path d="{L}" fill="{left}"/><path d="{R}" fill="{right}"/><path d="{T}" fill="{top}"/>'
    out += f'<path d="{T} {L} {R}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5" stroke-linejoin="round"/>'
    # top face: origin = left corner, u -> top corner, v -> bottom corner
    out += face_pts(pips_top, x - s, y + h/2, s, -h/2, s, h/2).replace('#2a1460', '#2a1460')
    out += face_pts(pips_l, x - s, y + h/2, s, h/2, 0, s)
    out += face_pts(pips_r, x, y + h, s, -h/2, 0, s)
    return out

A = {}
# Dice: two shaded dice
A['dice'] = card('#2a1263', '#0f0a26', '#a77bff',
  cube(120, 78, 62, '#ffffff', '#d9cfff', '#b7a6f5', [(.5, .5)], [(.25, .25), (.75, .75)], [(.25, .25), (.5, .5), (.75, .75)]) +
  cube(205, 150, 46, '#ffffff', '#d9cfff', '#b7a6f5', [(.25, .25), (.75, .75), (.25, .75), (.75, .25)], [(.5, .5)], [(.25, .25), (.75, .75)]))
# Crash: rocket climbing a glowing curve
A['crash'] = card('#3a0f4f', '#110821', '#ff5fa2', '''
<path d="M20 250 C120 245 190 190 236 80" fill="none" stroke="#ff7ab8" stroke-width="7" stroke-linecap="round" opacity=".9"/>
<path d="M20 250 C120 245 190 190 236 80" fill="none" stroke="#ff7ab8" stroke-width="26" stroke-linecap="round" opacity=".14"/>
<g transform="translate(222 96) rotate(32) scale(1.55)">
<path d="M0 -46 C18 -30 20 0 14 22 H-14 C-20 0 -18 -30 0 -46Z" fill="url(#rk)"/>
<circle cx="0" cy="-12" r="8" fill="#7fd8ff" stroke="#2b2f6b" stroke-width="3"/>
<path d="M-14 6 L-28 28 L-12 22Z M14 6 L28 28 L12 22Z" fill="#ff4f7b"/>
<path d="M-9 24 Q0 62 9 24Z" fill="url(#fl)"/></g>''',
  '<linearGradient id="rk" x1="0" x2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#e4e0ff"/><stop offset="1" stop-color="#a89be8"/></linearGradient><linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#ffb347"/><stop offset="1" stop-color="#ff4f2e" stop-opacity="0"/></linearGradient>')
# Limbo: a rising target number with rings
A['limbo'] = card('#0c2b4f', '#081022', '#36c2ff', '''
<circle cx="150" cy="140" r="92" fill="none" stroke="#36c2ff" stroke-opacity=".25" stroke-width="10"/>
<circle cx="150" cy="140" r="66" fill="none" stroke="#36c2ff" stroke-opacity=".45" stroke-width="8"/>
<circle cx="150" cy="140" r="42" fill="#0e3d6b" stroke="#7fdcff" stroke-width="6"/>
<path d="M150 112 L172 142 H158 V170 H142 V142 H128Z" fill="#fff"/>
<text x="150" y="268" text-anchor="middle" font-family="Space Grotesk, Arial, sans-serif" font-weight="800" font-size="44" fill="#fff">100×</text>''')
# Plinko: peg pyramid with a ball and buckets
pegs = ''.join(f'<circle cx="{150 + (c - r/2)*34:.0f}" cy="{58 + r*30}" r="5" fill="#ffd9f6"/>' for r in range(6) for c in range(r+1))
buckets = ''.join(f'<rect x="{38 + i*32}" y="245" width="28" height="20" rx="6" fill="{col}"/>' for i, col in enumerate(['#ff4f7b', '#ff8a4f', '#ffc04f', '#7be07b', '#ffc04f', '#ff8a4f', '#ff4f7b']))
A['plinko'] = card('#4a0f5c', '#140822', '#ff63d8', pegs + buckets + '<circle cx="168" cy="150" r="13" fill="url(#bl)"/>',
  '<radialGradient id="bl" cx=".35" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ff63d8"/></radialGradient>')
# Mines: a gem tile and a bomb tile
gem = '''<g transform="translate(70 70) scale(3.4)">
<polygon points="3,18 14,7 12,18" fill="#7dfcc4"/><polygon points="14,7 24,18 12,18" fill="#c8ffe6"/><polygon points="14,7 24,7 24,18" fill="#a4ffd6"/>
<polygon points="24,7 34,7 24,18" fill="#4fe0a0"/><polygon points="34,7 36,18 24,18" fill="#2fbf80"/><polygon points="34,7 45,18 36,18" fill="#1a9a64"/>
<polygon points="3,18 12,18 24,44" fill="#3fd892"/><polygon points="12,18 24,18 24,44" fill="#8af5c3"/><polygon points="24,18 36,18 24,44" fill="#20a86c"/><polygon points="36,18 45,18 24,44" fill="#0d7a4b"/>
<polygon points="3,18 14,7 34,7 45,18 24,44" fill="none" stroke="#0a5c3c" stroke-width="1.2" stroke-linejoin="round"/></g>'''
bomb = '''<g transform="translate(176 178) scale(1.9)"><circle cx="22" cy="28" r="15.5" fill="url(#mb)"/>
<ellipse cx="16" cy="21" rx="5" ry="3.2" fill="#fff" opacity=".35" transform="rotate(-35 16 21)"/>
<rect x="26" y="9.5" width="9" height="7" rx="1.6" fill="#c9cde0" transform="rotate(38 30.5 13)"/>
<path d="M33.5 9.5c2-4 6.5-5 8.5-2.5" stroke="#a5713d" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="42.2" cy="6.6" r="5" fill="url(#sp)"/></g>'''
A['mines'] = card('#0b3a34', '#08131c', '#3dffb0', '<rect x="60" y="56" width="180" height="180" rx="30" fill="#123f37" stroke="#5ff0a8" stroke-width="4"/>' + gem + bomb,
  '<radialGradient id="mb" cx=".36" cy=".32" r=".75"><stop offset="0" stop-color="#5a5f7a"/><stop offset=".45" stop-color="#24263a"/><stop offset="1" stop-color="#08080f"/></radialGradient><radialGradient id="sp"><stop offset="0" stop-color="#fff6c2"/><stop offset=".4" stop-color="#ffb347"/><stop offset="1" stop-color="#ff5b2e" stop-opacity="0"/></radialGradient>')
# Towers: a stacked tower of doors climbing to a star
floors = ''.join(f'<rect x="{92 + i*6}" y="{236 - i*44}" width="{116 - i*12}" height="40" rx="8" fill="{c}"/>' +
  ''.join(f'<rect x="{102 + i*6 + d*((96 - i*12)/3)}" y="{244 - i*44}" width="{(96 - i*12)/3 - 8:.0f}" height="26" rx="5" fill="#0d1b3a" opacity=".55"/>' for d in range(3))
  for i, c in enumerate(['#3e7bff', '#4f8bff', '#6aa0ff', '#8ab6ff', '#b4d0ff']))
A['towers'] = card('#13235a', '#090d22', '#5d8bff', floors + '<path d="M150 24l9 18 20 3-14 14 3 20-18-9-18 9 3-20-14-14 20-3z" fill="#ffd166"/>')
# Duel: two blades crossing with a spark
blade = '<path d="M0 -112 L10 -96 V40 H-10 V-96Z" fill="url(#bd)"/><rect x="-28" y="40" width="56" height="10" rx="5" fill="#ffd166"/><rect x="-6" y="50" width="12" height="38" rx="4" fill="#6b3f1f"/><circle cx="0" cy="94" r="8" fill="#ffd166"/>'
A['duel'] = card('#3b1b74', '#0e0a24', '#b98cff', f'<g transform="translate(150 150) rotate(-38)">{blade}</g><g transform="translate(150 150) rotate(38)">{blade}</g>' +
  '<circle cx="150" cy="102" r="26" fill="url(#spk)"/><text x="150" y="262" text-anchor="middle" font-family="Space Grotesk, Arial, sans-serif" font-weight="800" font-size="40" fill="#fff" opacity=".9">VS</text>',
  '<linearGradient id="bd" x1="0" x2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#d7dcf0"/><stop offset="1" stop-color="#8a90b5"/></linearGradient><radialGradient id="spk"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#e6d4ff"/><stop offset="1" stop-color="#b98cff" stop-opacity="0"/></radialGradient>')
# Blackjack: fanned A and K with a chip stack
def pc(x, y, rot, rank, suit, col):
    return f'<g transform="translate({x} {y}) rotate({rot})"><rect x="-48" y="-68" width="96" height="136" rx="10" fill="#fff"/><text x="-36" y="-34" font-family="Space Grotesk, Arial, sans-serif" font-weight="800" font-size="30" fill="{col}">{rank}</text><text x="10" y="50" font-family="Arial, sans-serif" font-size="50" fill="{col}">{suit}</text></g>'
chips = ''.join(f'<ellipse cx="210" cy="{232 - i*9}" rx="34" ry="12" fill="{c}" stroke="#fff" stroke-width="3" stroke-dasharray="8 7"/>' for i, c in enumerate(['#6540D9', '#2FD6A0', '#6540D9', '#E8B64B']))
A['blackjack'] = card('#0f4a3e', '#071a1c', '#2fd6a0', pc(122, 132, -12, 'A', '♠', '#141A3A') + pc(178, 128, 10, 'K', '♥', '#E0364F') + chips)

for name, svg in A.items():
    with open(os.path.join(OUT, f'{name}.svg'), 'w', encoding='utf-8') as f: f.write(svg)
print('wrote', ', '.join(A))
