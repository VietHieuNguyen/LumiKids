"""Forward only severity and service from local Docker logs, never the original line."""
import argparse
import re
import socket
import subprocess
import threading
import time

SERVICES = ("api", "web", "ai", "minio", "postgres")
LEVEL = re.compile(rb"\b(FATAL|ERROR|WARN(?:ING)?)\b")
ANSI = re.compile(rb"\x1b\[[0-9;]*m")


def event(service, line):
    if service not in SERVICES:
        raise ValueError("Unknown service")
    match = LEVEL.search(ANSI.sub(b"", line))
    if not match:
        return None
    level = match[1].lower().replace(b"warning", b"warn")
    return b"event " + service.encode() + b" " + level


def follow(project, service):
    filters = [
        "--filter", f"label=com.docker.compose.project={project}",
        "--filter", f"label=com.docker.compose.service={service}",
    ]
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        while True:
            try:
                ids = subprocess.check_output(["docker", "ps", "-q", *filters]).split()
                if len(ids) == 1:
                    with subprocess.Popen(
                        ["docker", "logs", "--follow", "--tail", "0", ids[0]],
                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                    ) as logs:
                        for line in iter(lambda: logs.stdout.readline(65536), b""):
                            data = event(service.removeprefix("green-"), line)
                            if data:
                                sock.sendto(data, ("127.0.0.1", 1514))
            except (OSError, subprocess.CalledProcessError):
                print(f"Log stream unavailable for {service}", flush=True)
            time.sleep(5)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("project", choices=["lumikids-stack", "lumikids-prod"])
    project = parser.parse_args().project
    services = SERVICES
    if project == "lumikids-prod":
        services += ("green-web", "green-api", "green-ai")
    threads = [threading.Thread(target=follow, args=(project, s), daemon=True) for s in services]
    for worker in threads:
        worker.start()
    while all(worker.is_alive() for worker in threads):
        time.sleep(5)
    raise SystemExit("A log reader stopped")
