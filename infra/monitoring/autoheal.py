"""Recover unhealthy stateless LumiKids services without racing release.sh."""
import fcntl
import json
from pathlib import Path
import subprocess
import time

PROJECT = "lumikids-prod"
SERVICES = ("ai", "api", "web")
BASE = Path(__file__).resolve().parent
STATE = BASE / ".autoheal.json"
LOCK = BASE.parent / "deploy" / ".release.lock"


def assess(state, service, generation, status, now):
    if service not in SERVICES:
        return False
    item = state.setdefault(service, {})
    attempts = [t for t in item.get("attempts", []) if now - t < 3600]
    item["attempts"] = attempts
    if status != "unhealthy":
        item.pop("last", None)
        return False
    gap = now - item.get("last", now - 180)
    if item.get("generation") != generation or gap > 150 or gap < 0:
        item.update(generation=generation, count=1, last=now)
        return False
    if gap < 55:
        return False
    item.update(count=item["count"] + 1, last=now)
    if item["count"] < 3:
        return False
    if len(attempts) >= 2 or (attempts and now - attempts[-1] < 900):
        print(service, "unhealthy, restart rate limited")
        return False
    item.pop("last")
    attempts.append(now)
    return True


def inspect(service):
    link = Path("/etc/nginx/lumikids/active.conf")
    if link.is_symlink() and link.readlink().stem == "green":
        service = "green-" + service
    fmt = ('{{index .Config.Labels "com.docker.compose.project"}} '
           '{{index .Config.Labels "com.docker.compose.service"}} '
           '{{.Id}} {{.State.StartedAt}} {{.State.Status}} '
           '{{if .State.Health}}{{.State.Health.Status}}{{else}}unknown{{end}}')
    data = subprocess.check_output(
        ["docker", "inspect", "--type=container", "--format", fmt,
         f"{PROJECT}-{service}-1"], text=True, timeout=8)
    project, label, cid, started, status, health = data.split()
    if project != PROJECT or label != service:
        raise ValueError("Unexpected Compose project or service")
    return cid, started, health if status == "running" else status


def save(state):
    tmp = STATE.with_suffix(".tmp")
    tmp.write_text(json.dumps(state))
    tmp.replace(STATE)


def run():
    state = json.loads(STATE.read_text()) if STATE.exists() else {}
    now = int(time.time())
    for service in SERVICES:
        try:
            cid, started, status = inspect(service)
            print(service, status)
            if not assess(state, service, cid + started, status, now):
                continue
            if inspect(service) != (cid, started, "unhealthy"):
                continue
            # Charge the attempt before invoking Docker, even if restart times out.
            save(state)
            print("Restarting", service, cid[:12], flush=True)
            subprocess.run(["docker", "restart", "--timeout", "15", cid],
                           check=True, timeout=45)
            break
        except (subprocess.SubprocessError, ValueError) as error:
            print(service, "skipped:", error)
            state.setdefault(service, {}).pop("last", None)
    save(state)


if __name__ == "__main__":
    with LOCK.open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print("Deployment or another health check in progress")
        else:
            run()
