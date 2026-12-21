#!/usr/bin/python3 -I
"""Root-owned Nginx slot selector. Install as root from a reviewed, root-owned copy."""
import os
import shutil
import subprocess
import sys
from pathlib import Path

base = Path('/etc/nginx/lumikids')
link = base / 'active.conf'
site = Path('/etc/nginx/conf.d/lumikids.conf')
helper = Path('/usr/local/sbin/lumikids-route')
slots = {'blue': 0, 'green': 1}
os.environ['PATH'] = '/usr/sbin:/usr/bin:/sbin:/bin'


def select(slot):
    pending = base / '.pending'
    pending.unlink(missing_ok=True)
    pending.symlink_to(slot + '.conf')
    pending.replace(link)


def reload_nginx():
    subprocess.run(['nginx', '-t'], check=True)
    subprocess.run(['systemctl', 'reload', 'nginx'], check=True)


def install():
    original = site.read_text()
    start = original.index('    location /api/ {')
    end = original.index('\n}', start)
    block = original[start:end]
    for port in (23000, 24000):
        if block.count(f'127.0.0.1:{port};') != 1:
            raise SystemExit('Expected existing Blue proxy ports')
    if link.exists() or link.is_symlink():
        raise SystemExit('Router already installed')
    base.mkdir(mode=0o755, exist_ok=True)
    base.chmod(0o755)
    backup = base / 'original'
    if not backup.exists():
        shutil.copyfile(site, backup)
    subprocess.run(['install', '-d', '-m755', '-o', 'lumikids', '-g', 'lumikids',
                    '/var/lib/lumikids-static'], check=True)
    for slot, offset in slots.items():
        routes = block.replace(':23000;', f':{23000 + offset};').replace(':24000;', f':{24000 + offset};')
        (base / f'{slot}.conf').write_text(f'add_header X-Lumi-Slot {slot} always;\n' + routes + '\n')
    select('blue')
    # The deploy user can publish files, never arbitrary Nginx directives.
    extra = '''    location ^~ /_next/static/ {
        alias /var/lib/lumikids-static/;
        disable_symlinks on;
        limit_except GET { deny all; }
        expires 365d;
    }
    include /etc/nginx/lumikids/active.conf;'''
    pending = base / 'new-site'
    pending.write_text(original[:start] + extra + original[end:])
    pending.replace(site)
    try:
        reload_nginx()
    except BaseException:
        site.write_text(original)
        link.unlink()
        reload_nginx()
        raise
    subprocess.run(['install', '-m755', str(Path(__file__).resolve()), str(helper)], check=True)
    rule = base / 'sudoers'
    rule.write_text(f'lumikids ALL=(root) NOPASSWD: {helper} blue, {helper} green\n')
    rule.chmod(0o440)
    subprocess.run(['visudo', '-cf', str(rule)], check=True)
    rule.replace('/etc/sudoers.d/lumikids-route')


if __name__ == '__main__':
    if os.getuid() != 0 or len(sys.argv) != 2:
        raise SystemExit(2)
    target = sys.argv[1]
    if target == 'install':
        install()
    elif target in slots:
        old = link.readlink().stem
        if old not in slots:
            raise SystemExit(2)
        select(target)
        try:
            reload_nginx()
        except BaseException:
            select(old)
            reload_nginx()
            raise
    else:
        raise SystemExit(2)
