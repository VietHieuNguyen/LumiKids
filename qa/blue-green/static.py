"""Create a lab-only immutable asset tree. Never silently replace different bytes."""
from pathlib import Path
import hashlib
import sys

work = Path(sys.argv[1])
target = work / 'nginx' / 'static'
for slot in ['blue', 'green']:
    source = work / slot
    files = {}
    for path in source.rglob('*'):
        if path.is_symlink():
            raise ValueError('unexpected symlink')
        if not path.is_file():
            continue
        relative = path.relative_to(source)
        blob = path.read_bytes()
        dest = target / relative
        dest.parent.mkdir(parents=True, exist_ok=True)
        if dest.exists() and dest.read_bytes() != blob:
            raise ValueError(f'inconsistent chunk {relative}')
        dest.write_bytes(blob)
        files[str(relative)] = hashlib.sha256(blob).hexdigest()
    if not files:
        raise ValueError(f'empty asset tree for {slot}')
    with (work / (slot + '.sha256')).open('w') as manifest:
        for path, digest in files.items():
            print(digest, path, file=manifest)
    print(slot, len(files), 'static assets')
