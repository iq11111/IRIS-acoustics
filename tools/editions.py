"""Static, offline stage 3A profiles. Local, reviewed JS only. No package resolution."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import build
from products import AUTHOR_SUPPORT_URL, locale_files

ROOT = build.ROOT
SRC = ROOT / 'src'
ENTRY = {
    'geometry.rect': ('modules/kit.cjs', 'ModuleKit3.rect()'),
    'box.sealed': ('modules/box-sealed.cjs', 'SealedModule3.builtIn()'),
    'box.vented': ('modules/box-vented.cjs', 'VentedModule3.builtIn()'),
    'environment.axial': ('modules/axial.cjs', 'AxialModule3.builtIn()')
}
STATIC = re.compile(r"""require\(['"]([./a-z0-9-]+\.cjs)['"]\)""")
def profiles():
    info = json.loads((ROOT / 'contracts/editions.json').read_text(encoding='utf-8'))
    if info.get('format') != 'iris.builtin-editions/1' or info.get('api') != 'iris.ema/1':
        raise ValueError('Edition format or API')
    data = info['profiles']
    if data['Full'] != list(ENTRY):
        raise ValueError('Full editor has its own static host')
    for name, ids in data.items():
        if not re.fullmatch('[A-Z][A-Za-z0-9]{1,25}', name) or not isinstance(ids, list):
            raise ValueError('Unexpected profile')
        if len(set(ids)) != len(ids) or set(ids) - set(ENTRY):
            raise ValueError('Unknown or duplicate built-in')
        if 'geometry.rect' not in ids or not set(ids) & {'box.sealed', 'box.vented'}:
            raise ValueError('Missing required roots')
    return data

def plan(ids):
    included = {}
    pending = set()
    allowed = set(json.loads((ROOT / 'layout.json').read_bytes())['previewOnly'])
    def walk(path):
        real = path.resolve(strict=True)
        if path.is_symlink() or not real.is_relative_to(SRC):
            raise ValueError('Link or non-source dependency')
        key = real.relative_to(ROOT).as_posix()
        if key not in allowed:
            raise ValueError('Unapproved source '+key)
        if key in pending:
            raise ValueError('Cyclic source graph '+key)
        if key in included:
            return
        pending.add(key)
        code = real.read_text(encoding='utf-8')
        if len(STATIC.findall(code)) != len(re.findall(r'\brequire\s*\(',code)):
            raise ValueError('Non-literal import '+key)
        if re.search(r'\b(?:import|eval|Function)\s*\(|</script',code,re.I):
            raise ValueError('Unexpected dynamic code '+key)
        for ref in STATIC.findall(code):
            if not ref.startswith(('./','../')):
                raise ValueError('Non-local import')
            walk(real.parent / ref)
        pending.remove(key)
        included[key] = code
    for module_id in ids:
        walk(SRC / ENTRY[module_id][0])
    walk(SRC / 'ui/curve3a.cjs')
    walk(SRC / 'ui/workbench3a.inc.js')
    return included

def small(name, ids, *, public=False):
    graph = plan(ids)
    roots = ','.join(ENTRY[i][1] for i in ids)
    code = "(()=>{\n'use strict';\n"+'\n;\n'.join(graph.values())+"\n;\n"
    title = 'IRIS Wavecraft · 3A · '+name
    if public:
        if name!='Compact' or ids!=profiles()['Compact']:
            raise ValueError('Public compact profile only')
        locale = locale_files()
        graph.update(locale)
        code += ''.join(locale.values())
        host = ROOT/'tools/compact-host.js'
        if host.resolve()!=host or not host.is_file():
            raise ValueError('Unreviewed compact host')
        version = f'{build.VERSION} Preview №{build.BUILD}'
        title = 'IRIS Wavecraft · '+version+' · IRIS Compact · 3A'
        view = host.read_text(encoding='utf-8')
        if re.search(r"\b(?:require|import|eval|Function|fetch)\s*\(|</script", view, re.I):
            raise ValueError('Unexpected dynamic code in host')
        code += view.replace('@IRIS_RELEASE@',version).replace('@IRIS_BRANCH@',f'{build.VERSION}-{build.BUILD}')
        code += "\nWorkbench3A.mount(document.getElementById('iris3'),["+roots+"],compactHost);\n})();\n"
        graph['tools/compact-host.js'] = view
    else:
        code += "Workbench3A.mount(document.getElementById('iris3'),["+roots+"]);\n})();\n"
    code = code.replace("@IRIS_SUPPORT_URL@", AUTHOR_SUPPORT_URL)
    digest = base64.b64encode(hashlib.sha256(code.encode()).digest()).decode('ascii')
    csp = ("default-src 'none'; script-src 'sha256-"+digest+"'; style-src 'unsafe-inline'; "
           "connect-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
    html = ('<!doctype html>\n<html lang="ru"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta http-equiv="Content-Security-Policy" content="'+csp+'">'
            '<title>'+title+'</title>'
            '<style>body{margin:0;background:#edf2f4}</style></head>\n'
            '<body><div id="iris3"></div><noscript>Включите JavaScript / Enable JavaScript</noscript>\n'
            '<script>'+code+'</script></body></html>\n')
    return html.encode(), list(graph)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    choices = profiles()
    parser.add_argument('--only', choices=choices)
    parser.add_argument('--check', action='store_true')
    ns = parser.parse_args()
    outputs = {}
    for name, ids in choices.items():
        if ns.only and ns.only != name:
            continue
        if name == 'Full':
            filename = build.NAMES[0]
            data = build.assemble()[filename]
            paths = [k for k in build.load_sources()[1]['standard']]
            if not all(('src/'+ENTRY[n][0]) in paths for n in ids):
                raise ValueError('Missing full-edition root')
        else:
            filename = 'IRIS-3A-'+name+'.html'
            data, paths = small(name, ids)
        path = ROOT/'dist'/filename
        if ns.check:
            if path.read_bytes() != data:
                raise ValueError('Stale '+filename)
        else:
            path.parent.mkdir(exist_ok=True)
            if path.is_symlink() or path.parent.is_symlink():
                raise ValueError('Output link')
            path.write_bytes(data)
        outputs[name] = dict(file=filename, sha256=build.digest(data), bytes=len(data),
                            modules=ids, sources=paths)
        print(outputs[name]['sha256'], filename, len(data))
    if not ns.only:
        index = ROOT/'dist/editions.json'
        data = (json.dumps(outputs, indent=2)+'\n').encode()
        if ns.check:
            if index.read_bytes()!=data:
                raise ValueError('Stale index')
        else:
            if index.is_symlink(): raise ValueError('Output link')
            index.write_bytes(data)
if __name__ == '__main__':
    main()
