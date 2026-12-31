"""Desenha a marca da Vórtex 3D e grava todos os arquivos que o site usa.

Uso: python3 tools/marca/gerar.py  (precisa de rsvg-convert e magick)
"""
import math
import subprocess
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
WEB = RAIZ / "apps/web"
PRONTO = Path(__file__).resolve().parent / "pronto"

# Ciano, azul, violeta e magenta, da esquerda para a direita.
CORES = [(0, (45, 226, 247)), (0.32, (36, 140, 240)), (0.6, (104, 64, 226)), (1, (226, 72, 238))]
SEPARADOR = "#0b0a10"  # filete entre as lâminas, na cor do fundo do site
INCLINA = math.radians(-20)


def mistura(a, b, t):
    return a + (b - a) * t


def tom(i, escuro=1.0, branco=0.0):
    return "#%02x%02x%02x" % tuple(
        int(max(0, min(255, mistura(v * escuro, 255, branco)))) for v in CORES[i][1]
    )


def ponto(p):
    return "%.1f %.1f" % p


def anel(raio, ang, cx=258, cy=206, rx=232, ry=178):
    x, y = raio * rx * math.cos(ang), raio * ry * math.sin(ang)
    return (cx + x * math.cos(INCLINA) - y * math.sin(INCLINA), cy + x * math.sin(INCLINA) + y * math.cos(INCLINA))


def curva(ps):
    """Curva suave que passa por todos os pontos (Catmull-Rom em Bézier)."""
    s = ""
    for i in range(len(ps) - 1):
        a, b, c, d = ps[max(0, i - 1)], ps[i], ps[i + 1], ps[min(len(ps) - 1, i + 2)]
        c1 = (b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6)
        c2 = (c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6)
        s += f"C{ponto(c1)} {ponto(c2)} {ponto(c)}"
    return s


def lamina(inicio, giro, r0, r1, larg, n=8, pico=0.42):
    fora, meio, dentro = [], [], []
    for i in range(n + 1):
        t = i / n
        ang, r = inicio + giro * t, mistura(r0, r1, t**1.15)
        w = larg * ((t / pico) ** 0.8 if t < pico else ((1 - t) / (1 - pico)) ** 0.95)
        fora.append(anel(r + w * 0.5, ang))
        meio.append(anel(r + w * 0.04, ang))
        dentro.append(anel(r - w * 0.5, ang))
    return fora, meio, dentro


def faixa(a, b):
    return f"M{ponto(a[0])}{curva(a)}L{ponto(b[-1])}{curva(b[::-1])}Z"


def grad(id, x1, y1, x2, y2, paradas):
    s = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in paradas)
    return f'<linearGradient id="@{id}" gradientUnits="userSpaceOnUse" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'


def anel_da_cauda(a, b, prof):
    mx, my = a[0] * 0.42 + b[0] * 0.58, (a[1] + b[1]) / 2
    q = [ponto((mx, my + 2 * p)) for p in prof]
    a, b = ponto(a), ponto(b)
    return (
        f'<path fill="url(#@td)" d="M{a}Q{q[1]} {b}Q{q[2]} {a}Z"/>'
        f'<path fill="url(#@tl)" d="M{a}Q{q[0]} {b}Q{q[1]} {a}Z"/>'
    )


def simbolo(pequeno=False):
    """O redemoinho. `pequeno` é a versão de poucas lâminas, para a aba do navegador."""
    defs = ""
    for k, x1, x2 in (("v", 30, 480), ("t", 110, 410), ("p", 180, 350)):
        if pequeno and k == "p":
            k_tons = [("l", 1.04, 0.08)]
        else:
            k_tons = [("l", 1.04, 0.08), ("d", 0.6, 0)]
        if k == "v" and not pequeno:
            k_tons.append(("h", 1.05, 0.42))
        for nome, escuro, branco in k_tons:
            defs += grad(k + nome, x1, 250, x2, 200, [(o, tom(i, escuro, branco)) for i, (o, _) in enumerate(CORES)])

    n, larg, giro, r0, r1, rot = (4, 0.46, 200, 0.60, 1.05, 35) if pequeno else (6, 0.33, 175, 0.56, 1.09, 20)
    s = ""
    for i in range(n):
        f, m, d = lamina(math.radians(i * 360 / n + rot), math.radians(giro), r0, r1, larg)
        s += f'<path fill="none" stroke="{SEPARADOR}" stroke-width="7" d="{faixa(f, d)}"/>'
        s += f'<path fill="url(#@vd)" d="{faixa(m, d)}"/><path fill="url(#@vl)" d="{faixa(f, m)}"/>'
        if not pequeno:  # facetas de luz, como peça impressa em plano
            s += f'<path fill="url(#@vh)" d="M{ponto(f[3])}L{ponto(m[4])}L{ponto(f[5])}{curva([f[5], f[4], f[3]])}Z"/>'
            s += f'<path fill="url(#@vl)" opacity=".45" d="M{ponto(m[3])}L{ponto(d[4])}L{ponto(m[5])}{curva([m[5], m[4], m[3]])}Z"/>'
    if pequeno:
        s += anel_da_cauda((92, 392), (438, 300), (58, 80, 112))
        s += '<path fill="url(#@pl)" d="M160 452Q280 476 366 384Q330 480 206 512Q226 490 230 472Q196 470 160 452Z"/>'
    else:
        s += anel_da_cauda((84, 372), (446, 268), (66, 84, 104))
        s += anel_da_cauda((140, 430), (404, 340), (44, 60, 76))
        s += '<path fill="url(#@pl)" d="M178 470Q276 484 356 402Q318 452 252 478Q214 484 178 470Z"/>'
        s += '<path fill="url(#@pd)" d="M356 402Q318 482 206 512Q226 496 232 481Q300 470 356 402Z"/>'
    return f"<defs>{defs}</defs>{s}"


# Letras em caixa de 100 de altura: (preenchida ou traço, desenho, posição).
LETRAS = [
    ("f", "M0 0H27L72 74 117 0H144L87 100H57Z", 0),
    ("t", "M35 10.5H105A24 24 0 0 1 129 34.5V65.5A24 24 0 0 1 105 89.5H35A24 24 0 0 1 11 65.5V34.5A24 24 0 0 1 35 10.5Z", 154),
    ("f", "M58-14 80-46H108L82-14Z", 154),
    ("t", "M10.5 100V10.5H100A19 19 0 0 1 119 29.5V44A19 19 0 0 1 100 63H10.5", 316),
    ("f", "M62 60H91L132 100H101Z", 316),
    ("f", "M0 0H132V21H76.5V100H55.5V21H0Z", 460),
    ("t", "M126 10.5H35A24 24 0 0 0 11 34.5V65.5A24 24 0 0 0 35 89.5H126M11 50H120", 604),
    ("f", "M0 0H30L64 36 49 52ZM80 53 95 37 156 100H125Z", 750),
    ("t", "M0 10.5H92A19 19 0 0 1 111 29.5V70.5A19 19 0 0 1 92 89.5H0M14 50H108", 972),
    ("t", "M10.5 10.5H92A28 28 0 0 1 120 38.5V61.5A28 28 0 0 1 92 89.5H10.5Z", 1112),
]
CAIXA_SIMBOLO = "0 0 512 516"
CAIXA_NOME = "0 -54 1244 202"


def nome():
    """VÓRTEX 3D na cor do texto em volta (`currentColor`), com o risco do X em seta."""
    x = 750
    defs = grad("x1", x - 32, 140, x + 118, -10, [(0, "#c43df0"), (0.28, "#a86bf5"), (0.55, "currentColor"), (1, "currentColor")])
    defs += grad("x2", x + 84, 0, x + 190, -52, [(0, "#2fd3f5"), (1, "#5cf0ff")])
    defs += grad("x3", x + 128, 20, x + 190, -52, [(0, "#1f5fe0"), (1, "#36b4f6")])
    s = ""
    for tipo, d, px in LETRAS:
        tinta = 'fill="currentColor"' if tipo == "f" else 'fill="none" stroke="currentColor" stroke-width="21"'
        s += f'<path {tinta} transform="translate({px})" d="{d}"/>'
    risco = lambda g, ps: f'<path fill="url(#@{g})" d="M{" ".join(f"{px + x} {py}" for px, py in ps)}Z"/>'
    s += risco("x1", [(-42, 146), (2, 98), (108, -14), (126, 6), (40, 98), (56, 102)])
    s += risco("x2", [(190, -52), (142, 28), (126, 6), (108, -14), (84, -14)])
    s += risco("x3", [(190, -52), (142, 28), (126, 6)])
    return f"<defs>{defs}</defs>{s}"


def svg(caixa, corpo, cor=None):
    c = f' color="{cor}"' if cor else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{caixa}"{c}>{corpo.replace("@", "v")}</svg>\n'


def png(origem, destino, *opcoes):
    subprocess.run(["rsvg-convert", *opcoes, str(origem), "-o", str(destino)], check=True)


def main():
    PRONTO.mkdir(exist_ok=True)
    (WEB / "src/lib/brand-mark.ts").write_text(
        "// Gerado por tools/marca/gerar.py. Não editar à mão.\n"
        "// `@` marca os ids de cor: troque por um prefixo único a cada uso na página.\n"
        f'export const SYMBOL_BOX = "{CAIXA_SIMBOLO}";\n'
        f"export const SYMBOL_MARKUP =\n  '{simbolo()}';\n"
        f'export const WORD_BOX = "{CAIXA_NOME}";\n'
        f"export const WORD_MARKUP =\n  '{nome()}';\n"
    )

    # Aba do navegador e atalho no celular.
    pub = WEB / "public"
    (pub / "favicon.svg").write_text(svg("-6 -4 524 524", simbolo(pequeno=True)))
    lados = []
    for lado in (16, 32, 48):
        alvo = PRONTO / f".aba-{lado}.png"
        png(pub / "favicon.svg", alvo, "-w", str(lado))
        lados.append(alvo)
    subprocess.run(["magick", *map(str, lados), str(pub / "favicon.ico")], check=True)
    for alvo in lados:
        alvo.unlink()

    # Para usar fora do site.
    (PRONTO / "simbolo.svg").write_text(svg(CAIXA_SIMBOLO, simbolo()))
    for arquivo, cor in (("logo-fundo-escuro", "#f6f5fb"), ("logo-fundo-claro", "#14121c")):
        corpo = f'<g transform="scale(.5)">{simbolo()}</g><g transform="translate(296 96) scale(.8)">{nome()}</g>'
        (PRONTO / f"{arquivo}.svg").write_text(svg("-8 -8 1308 274", corpo, cor))
        png(PRONTO / f"{arquivo}.svg", PRONTO / f"{arquivo}.png", "-w", "2400")
    png(PRONTO / "simbolo.svg", PRONTO / "simbolo.png", "-w", "1024")
    subprocess.run(
        ["magick", str(PRONTO / "simbolo.png"), "-resize", "138x138", "-background", SEPARADOR, "-gravity", "center",
         "-extent", "180x180", "-flatten", str(pub / "apple-touch-icon.png")],
        check=True,
    )


if __name__ == "__main__":
    main()
