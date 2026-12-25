"""Refresh the Nginx route allowlist from literal Nest controller decorators."""
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[2]
target = root / 'infra/deploy/nginx.conf.template'
begin = '# BEGIN generated API routes'
end = '# END generated API routes'


def routes():
    paths = set()
    pattern = re.compile(r"^\s*@(Controller|Get|Post|Put|Patch|Delete|Head|Options)\((?:'([a-zA-Z0-9:/_-]+)')?\)", re.M)
    for file in (root / 'apps/api/src').rglob('*.controller.ts'):
        prefix = None
        for kind, path in pattern.findall(file.read_text()):
            if kind == 'Controller':
                prefix = path
            else:
                assert prefix is not None, file
                paths.add('/'.join(part.strip('/') for part in ('/api/v1', prefix, path) if part))
    assert len(paths) > 100
    lines = [begin, 'map $uri $lumi_route {', '    default unknown;']
    for path in sorted(paths, key=lambda s: (s.count(':'), s)):
        # Emit only a constant template. No captures, request URI, or query string.
        key = re.sub(r':[a-zA-Z0-9_]+', '[^/]+', path)
        lines.append(f'    ~*^/{key}/?$ /{path};')
    return '\n'.join([*lines, '}', end])


if __name__ == '__main__':
    text = target.read_text()
    updated = text[:text.index(begin)] + routes() + text[text.index(end) + len(end):]
    if '--check' in sys.argv:
        if updated != text:
            sys.exit('Refresh routes with python3 infra/monitoring/routes.py')
    else:
        target.write_text(updated)
