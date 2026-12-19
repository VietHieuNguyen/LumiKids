"""Exercise the real Alertmanager route on Linux, with a loopback-only fake receiver."""
import json
import socket
import subprocess
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.request import Request, urlopen


class Receiver(BaseHTTPRequestHandler):
    def do_POST(self):
        payload = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.received = payload
        self.send_response(200)
        self.end_headers()


def test_delivery():
    # Reuse the exact image from Compose. Do not mount the live notifications volume.
    image = subprocess.check_output(
        ["docker", "compose", "config", "--images", "alertmanager"], text=True
    ).strip()
    with HTTPServer(("127.0.0.1", 0), Receiver) as receiver:
        with socket.socket() as port:
            port.bind(("127.0.0.1", 0))
            address = "127.0.0.1:" + str(port.getsockname()[1])
        route = Path("alerts/webhook.yml").read_text()
        cid = subprocess.check_output([
            "docker", "run", "-d", "--rm", "--network", "host", "--memory=64m",
            "--entrypoint", "/bin/sh", image, "-ec",
            'printf "%s" "$1" > /tmp/route.yml; printf "%s" "$2" > /alertmanager/.webhook; '
            'exec /bin/alertmanager --cluster.listen-address= --config.file=/tmp/route.yml '
            '--storage.path=/alertmanager --web.listen-address="$3"',
            "test", route, f"http://127.0.0.1:{receiver.server_port}/", address,
        ], text=True).strip()
        try:
            for _ in range(40):
                try:
                    with urlopen("http://" + address + "/-/ready", timeout=1):
                        break
                except OSError:
                    time.sleep(0.25)
            else:
                raise RuntimeError("Test Alertmanager did not start")
            labels = {"alertname": "LumiTest", "service": "synthetic"}
            request = Request("http://" + address + "/api/v2/alerts",
                              data=json.dumps([{"labels": labels}]).encode(),
                              headers={"Content-Type": "application/json"})
            with urlopen(request, timeout=3):
                pass
            receiver.timeout = 30
            receiver.received = None
            receiver.handle_request()
            data = receiver.received
            if not data or data["status"] != "firing" or data["alerts"][0]["labels"] != labels:
                raise RuntimeError("Synthetic alert was not delivered")
            print("Loopback webhook received LumiTest")
        finally:
            subprocess.run(["docker", "stop", cid], check=True, stdout=subprocess.DEVNULL)


if __name__ == "__main__":
    test_delivery()
