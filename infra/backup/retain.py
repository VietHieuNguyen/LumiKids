"""Prune only complete snapshot pairs while backup.sh owns the directory lock."""
import re
import sys
from pathlib import Path

root = Path(sys.argv[1])
keep = int(sys.argv[2])
if keep < 1 or root.is_symlink() or root.stat().st_mode & 0o077:
    sys.exit("Expected a private directory and positive retention count")

archives = {"database.gcm", "assets.gcm"}
snapshots = []
for folder in root.iterdir():
    if not re.fullmatch(r"[0-9]{8}T[0-9]{6}Z-[0-9a-f]{8}", folder.name):
        continue
    if folder.is_symlink() or not folder.is_dir():
        continue
    files = list(folder.iterdir())
    if {file.name for file in files} == archives and all(
        not file.is_symlink() and file.is_file() and file.stat().st_size for file in files
    ):
        snapshots.append(folder)

for folder in sorted(snapshots)[:-keep]:
    for name in archives:
        (folder / name).unlink()
    folder.rmdir()
