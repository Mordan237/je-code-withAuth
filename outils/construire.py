"""Construit je-code.html : un seul fichier autonome (tout le code intégré).
Usage : python3 outils/construire.py   (depuis le dossier du projet)"""
import re, pathlib
racine = pathlib.Path(__file__).resolve().parent.parent
html = (racine / 'index.html').read_text(encoding='utf-8')
css = (racine / 'css/app.css').read_text(encoding='utf-8')
html = html.replace('<link rel="stylesheet" href="css/app.css">', '<style>\n' + css + '\n</style>')
html = re.sub(r'<link rel="manifest"[^>]*>\n', '', html)
html = re.sub(r'<link rel="apple-touch-icon"[^>]*>\n', '', html)
def bloc(m):
    out = ['<script>window.JC = window.JC || {}; window.JC.MEDIA_BLOCKLY = null;</script>']
    for src in re.findall(r'<script src="([^"]+)"></script>', m.group(1)):
        code = (racine / src).read_text(encoding='utf-8').replace('</script', '<\\/script')
        out.append('<script>/* ' + src + ' */\n' + code + '\n</script>')
    return '\n'.join(out)
html = re.sub(r'<!--SCRIPTS-->(.*?)<!--/SCRIPTS-->', bloc, html, flags=re.S)
# Le logo est intégré EN DERNIER, pour atteindre aussi les <img> écrits dans les scripts
# (l'écran de connexion et l'espace enseignant sont rendus par js/espace.js).
import base64
icone = (racine / 'icons/icone.svg').read_text(encoding='utf-8')
uri = 'data:image/svg+xml;base64,' + base64.b64encode(icone.encode()).decode()
avant = html.count('icons/icone.svg')
html = html.replace('href="icons/icone.svg"', 'href="' + uri + '"').replace('src="icons/icone.svg"', 'src="' + uri + '"')
reste = html.count('icons/icone.svg')
assert reste == 0, 'logo non intégré : ' + str(reste) + ' référence(s) restante(s)'
print('logo intégré :', avant, 'référence(s)')
(racine / 'je-code.html').write_text(html, encoding='utf-8')
print('je-code.html :', round(len(html.encode()) / 1024), 'Ko')
