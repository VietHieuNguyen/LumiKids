"""Blue-green release runner, invoked by the locked release.sh on the application host."""
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from hashlib import sha256
from urllib.parse import urlencode
from urllib.request import urlopen

ROUTE = Path('/etc/nginx/lumikids/active.conf')
STATIC = Path('/var/lib/lumikids-static')
HISTORY = Path('.releases')
SHA = re.compile('[0-9a-f]{40}')
PR74_BASE = '0bbd871b899f80e33bacebdd30ab82e5131ddeb1'
PR74_BEFORE = '7d85381c415caf51150660ca7bbf859a432b67100aabb1873b2a5dd577307d39'
PR74_AFTER = '35c3fb00a63aea56ccc656ba208f1e3212e8704b2a86601c77b7fcf0dd08b723'
SERVICES = ('ai', 'api', 'web')
PREFIX = {'blue': '', 'green': 'green-'}
COMPOSE = ['docker', 'compose', '--env-file', '.env', '-p', 'lumikids-prod',
           '-f', '../stack/compose.yaml', '-f', 'compose.prod.yaml', '-f', 'compose.slots.yaml']


def output(*args):
    return subprocess.check_output(args, text=True, timeout=30).strip()


def run(*args):
    subprocess.run(args, check=True, timeout=300)


def notify(message):
    print(message, flush=True)
    folder = Path.home() / '.config/lumikids'
    try:
        token = (folder / 'telegram.token').read_text().strip()
        owner = (folder / 'telegram.owner').read_text().strip()
        if not owner.isdecimal() or not re.fullmatch(r'[0-9]+:[A-Za-z0-9_-]+', token):
            raise ValueError
        data = urlencode({'chat_id': owner, 'text': 'LumiKids · ' + message}).encode()
        with urlopen(f'https://api.telegram.org/bot{token}/sendMessage', data, timeout=6) as response:
            print('Telegram HTTP', response.status, flush=True)
    except Exception:
        print('Telegram notification unavailable', file=sys.stderr)


def container(slot, service):
    return 'lumikids-prod-' + PREFIX[slot] + service + '-1'


def check_slot(slot, sha):
    for service in SERVICES:
        details = output('docker', 'inspect', '-f', '{{.Config.Image}} {{.State.Health.Status}}',
                         container(slot, service))
        if not details.endswith('/lumikids-' + service + ':' + sha + ' healthy'):
            raise RuntimeError(f'Unexpected {slot} {service} version or health')
    for port, path in [(23000, '/'), (23000, '/login'), (24000, '/api/v1/site-settings')]:
        url = f'http://127.0.0.1:{port + int(slot == "green")}{path}'
        if output('curl', '-sS', '--max-time', '6', '-o', '/dev/null', '-w', '%{http_code}', url) != '200':
            raise RuntimeError('Candidate probe failed')


def check_https(domain, slot):
    for path in ['/', '/login', '/api/v1/site-settings']:
        headers = output('curl', '-sS', '--max-time', '8', '--resolve', domain + ':443:127.0.0.1',
                         '-D', '-', '-o', '/dev/null', 'https://' + domain + path).lower().splitlines()
        if not headers or headers[0].split()[1] != '200' or 'x-lumi-slot: ' + slot not in headers:
            raise RuntimeError('Unexpected HTTPS route ' + path)


def assets(slot):
    # Never delete old hashed files on cutover. Publish each new file atomically.
    with tempfile.TemporaryDirectory() as tmp:
        run('docker', 'cp', container(slot, 'web') + ':/srv/apps/web/.next/static/.', tmp)
        files = 0
        for src in Path(tmp).rglob('*'):
            if src.is_symlink():
                raise RuntimeError('Symlink in static bundle')
            if not src.is_file():
                continue
            dest = STATIC / src.relative_to(tmp)
            dest.parent.mkdir(parents=True, exist_ok=True)
            if dest.exists():
                if dest.read_bytes() != src.read_bytes():
                    raise RuntimeError('Immutable asset collision: ' + dest.name)
            else:
                with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as out:
                    with src.open('rb') as data:
                        shutil.copyfileobj(data, out)
                Path(out.name).chmod(0o644)
                Path(out.name).replace(dest)
            files += 1
        if not files:
            raise RuntimeError('Missing static bundle')
        print(slot, files, 'static files verified', flush=True)


def migrate_digest(sha):
    image = output('docker', 'inspect', '-f', '{{.Config.Image}}', container(ROUTE.readlink().stem, 'api'))
    registry = image.rsplit('/', 1)[0]
    return output('docker', 'run', '--rm', '--network', 'none', '--read-only', '--entrypoint', 'sh',
                  registry + '/lumikids-migrate:' + sha, '-ec',
                  'test -f prisma/schema.prisma && cd prisma && find . -type f -exec sha256sum {} + | sort')


def approved_pr74(current, target, baseline, candidate, manual):
    """Only the rehearsed expansion and its application-only rollback."""
    old, new = (target, current) if manual else (current, target)
    before, after = (candidate, baseline) if manual else (baseline, candidate)
    if old != PR74_BASE:
        return False
    # Fingerprints cover every Prisma file, including all prior migrations.
    if sha256(before.encode()).hexdigest() != PR74_BEFORE:
        return False
    if sha256(after.encode()).hexdigest() != PR74_AFTER:
        return False
    # Host-only approval, outside the checkout. Never accept a workflow flag.
    approval = Path.home() / '.config/lumikids/pr74-release'
    if approval.is_symlink() or not approval.is_file():
        return False
    meta = approval.stat()
    if meta.st_uid != os.geteuid() or meta.st_mode & 0o077:
        return False
    return approval.read_text(encoding='ascii').split() == [old, new]


def probes(slot):
    path = Path('../monitoring/prometheus/prometheus.yml')
    if not path.exists():
        return
    current = path.read_text()
    updated = re.sub(r'http://(?:green-)?(web|api|ai):', r'http://' + PREFIX[slot] + r'\1:', current)
    if current != updated:
        new = path.with_suffix('.new')
        new.write_text(updated)
        new.chmod(0o644)
        new.replace(path)
        run('docker', 'kill', '--signal=HUP', 'lumikids-monitoring-prometheus-1')


def switch(domain, slot):
    run('sudo', '-n', '/usr/local/sbin/lumikids-route', slot)
    for _ in range(12):
        try:
            check_https(domain, slot)
            break
        except (RuntimeError, subprocess.SubprocessError):
            time.sleep(0.5)
    else:
        raise RuntimeError('Nginx cutover failed')
    probes(slot)


def stop(slot):
    run('docker', 'stop', '--timeout', '25', *(container(slot, s) for s in reversed(SERVICES)))


def rollback_on_failure(domain, old, current, new, target, manual):
    try:
        switch(domain, new)
        for _ in range(10):
            time.sleep(4)
            check_slot(new, target)
            check_https(domain, new)
        pending = HISTORY.with_suffix('.new')
        pending.touch(mode=0o600)
        pending.write_text(target + ' ' + current + '\n')
        pending.replace(HISTORY)
    except BaseException:
        try:
            switch(domain, old)
            check_slot(old, current)
        except BaseException:
            notify('🔴 Rollback thất bại, cần kiểm tra ngay ' + old)
            raise
        notify(f'↩️ Tự động rollback về {old} {current[:8]} sau lỗi kiểm tra')
        raise
    action = 'Rollback' if manual else 'Deploy'
    notify(f'✅ {action} {domain} · {new} {target[:8]} · HTTPS OK')
    stop(old)


def release(domain, requested):
    old = ROUTE.readlink().stem
    new = 'green' if old == 'blue' else 'blue'
    history = HISTORY.read_text().split()
    current = history[0]
    manual = requested == 'rollback'
    target = history[1] if manual else requested
    if not SHA.fullmatch(target) or not SHA.fullmatch(current) or old not in PREFIX:
        raise ValueError('Invalid slot or SHA')
    # Manual recovery must remain possible if the active application is down.
    if not manual:
        check_slot(old, current)
        check_https(domain, old)
    if target == current:
        print('Already healthy', current)
        return
    notify(f'⏳ {"Rollback" if manual else "Deploy"} {domain} · {old} → {new} {target[:8]}')
    os.environ['RELEASE_SHA'] = target
    services = [PREFIX[new] + name for name in SERVICES]
    run(*COMPOSE, 'config', '-q')
    if not manual:
        run(*COMPOSE, 'pull', 'migrate', *services)
    baseline = migrate_digest(current)
    candidate = migrate_digest(target)
    if not baseline or (baseline != candidate and not approved_pr74(
            current, target, baseline, candidate, manual)):
        raise RuntimeError('Schema or migration changed. Review expand/contract compatibility before release.')
    if not manual:
        run(*COMPOSE, 'run', '--rm', '--no-deps', 'migrate')
    try:
        run(*COMPOSE, 'up', '-d', '--no-build', '--no-deps', '--pull', 'never',
            '--wait', '--wait-timeout', '150', *services)
        check_slot(new, target)
        assets(new)
        rollback_on_failure(domain, old, current, new, target, manual)
    except BaseException:
        # Never stop a candidate unless the previous HTTPS path is confirmed.
        if ROUTE.readlink().stem == old:
            check_https(domain, old)
            subprocess.run(['docker', 'stop', '--timeout', '15', *(container(new, s) for s in SERVICES)],
                           timeout=60, check=False)
        raise
    print(f'Healthy release {target} on {new}', flush=True)


def interrupted(*_):
    raise InterruptedError


if __name__ == '__main__':
    os.umask(0o022)
    for sig in (signal.SIGHUP, signal.SIGTERM):
        signal.signal(sig, interrupted)
    try:
        release(*sys.argv[1:])
    except BaseException as error:
        notify('⚠️ Quy trình triển khai gặp lỗi · ' + type(error).__name__)
        raise
