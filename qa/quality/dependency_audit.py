"""Summarize and gate Node (pnpm audit) and Python (pip-audit) dependency scans for TC2.6."""
import argparse
import json
import re
import sys
from pathlib import Path

SEVERITIES = ('critical', 'high', 'moderate', 'low', 'info')
GATED_SEVERITIES = {'critical', 'high'}
MIGRATE_PREFIX = 'packages__migrate>'


def _normalize_pkg(name):
    return re.sub(r'[-_.]+', '-', name.strip()).lower()


def _load_requirements(path):
    names = set()
    for raw in Path(path).read_text(encoding='utf-8').splitlines():
        line = raw.split('#', 1)[0].strip()
        if not line or line.startswith('-'):
            continue
        match = re.match(r'^([A-Za-z0-9][A-Za-z0-9._-]*)', line)
        if match:
            names.add(_normalize_pkg(match.group(1)))
    if not names:
        raise ValueError('No packages parsed from requirements file')
    return names


def audit_pnpm(report_path):
    data = json.loads(Path(report_path).read_text(encoding='utf-8'))
    if not isinstance(data, dict) or not isinstance(data.get('advisories'), dict) or not isinstance(data.get('metadata'), dict):
        raise ValueError('Invalid pnpm audit JSON report')

    served = {s: 0 for s in SEVERITIES}
    migrate = {s: 0 for s in SEVERITIES}
    served_details = []
    migrate_details = []

    for adv in data['advisories'].values():
        sev = str(adv.get('severity', 'info')).lower()
        if sev not in served:
            sev = 'info'
        module = str(adv.get('module_name', 'unknown'))
        title = str(adv.get('title', '')).replace('|', '/')
        patched = str(adv.get('patched_versions', '—'))
        paths = [p for f in adv.get('findings', []) for p in f.get('paths', [])]
        non_migrate = [p for p in paths if not p.startswith(MIGRATE_PREFIX)]
        if non_migrate or not paths:
            served[sev] += 1
            served_details.append((sev, module, patched, title))
        else:
            migrate[sev] += 1
            migrate_details.append((sev, module, patched, title))

    print('## Dependency audit · Node (`pnpm audit --prod`)\n')
    print('| Scope | Critical | High | Moderate | Low | Gate (`critical`/`high` = 0) |')
    print('|---|---:|---:|---:|---:|---|')
    served_ok = served['critical'] == 0 and served['high'] == 0
    print(f"| Served runtime (`apps/*`, `packages/shared`, `packages/ai-client`) | {served['critical']} | {served['high']} | {served['moderate']} | {served['low']} | {'PASS' if served_ok else 'FAIL'} |")
    print(f"| Offline migration CLI (`packages/migrate`) | {migrate['critical']} | {migrate['high']} | {migrate['moderate']} | {migrate['low']} | Reported |")
    if migrate_details:
        print('\nMigration CLI advisories (not served by Web/API runtime):')
        for sev, module, patched, title in sorted(migrate_details):
            print(f'- `[{sev}]` `{module}` (patched `{patched}`): {title}')
    if served_details:
        print('\nServed runtime advisories:')
        for sev, module, patched, title in sorted(served_details):
            print(f'- `[{sev}]` `{module}` (patched `{patched}`): {title}')
    return served_ok


def audit_pip(report_path, requirements_path):
    data = json.loads(Path(report_path).read_text(encoding='utf-8'))
    deps = data.get('dependencies') if isinstance(data, dict) else None
    if not isinstance(deps, list) or not deps:
        raise ValueError('Invalid or empty pip-audit JSON report')

    direct_pkgs = _load_requirements(requirements_path)
    direct_vulns = []
    transitive_vulns = []
    for dep in deps:
        name = str(dep.get('name', ''))
        version = str(dep.get('version', ''))
        vulns = dep.get('vulns') or []
        if not vulns:
            continue
        target = direct_vulns if _normalize_pkg(name) in direct_pkgs else transitive_vulns
        for v in vulns:
            vid = str(v.get('id', 'UNKNOWN'))
            fixes = ', '.join(v.get('fix_versions') or []) or '—'
            target.append((name, version, vid, fixes))

    direct_ok = len(direct_vulns) == 0
    print('## Dependency audit · Python (`pip-audit`)\n')
    print('| Scope | Packages scanned | Vulnerabilities | Gate (direct = 0) |')
    print('|---|---:|---:|---|')
    print(f"| Direct runtime (`services/ai/requirements.txt`) | {len(direct_pkgs)} | {len(direct_vulns)} | {'PASS' if direct_ok else 'FAIL'} |")
    print(f'| All installed Python packages (incl. transitive/dev) | {len(deps)} | {len(direct_vulns) + len(transitive_vulns)} | Reported |')
    for label, items in (('Direct runtime vulnerabilities', direct_vulns), ('Transitive/dev vulnerabilities', transitive_vulns)):
        if items:
            print(f'\n{label}:')
            for name, version, vid, fixes in sorted(items):
                print(f'- `{name}=={version}` · `{vid}` (fix: `{fixes}`)')
    return direct_ok


def main(argv=None):
    parser = argparse.ArgumentParser(description='Summarize and gate dependency security audits.')
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--pnpm', help='Path to pnpm audit --prod --json output')
    group.add_argument('--pip', help='Path to pip-audit --format json output')
    parser.add_argument('--requirements', help='Path to requirements.txt for direct Python runtime gating')
    args = parser.parse_args(argv)

    try:
        if args.pnpm:
            ok = audit_pnpm(args.pnpm)
        else:
            if not args.requirements:
                raise ValueError('--requirements is required with --pip')
            ok = audit_pip(args.pip, args.requirements)
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        sys.exit(f'Dependency audit failed: {exc}')

    if not ok:
        sys.exit('Blocking runtime dependency vulnerabilities detected.')


if __name__ == '__main__':
    main()
