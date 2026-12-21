"""Publish only filtered dashboard values. No Telegram credentials required."""
import json
import shutil
import time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

SERVICES = ("web", "api", "ai", "postgres", "minio")
ALERTS = {"LumiServiceDown", "LumiScrapeFailed", "LumiMemoryPressure",
          "LumiHighCPU", "LumiSlowProbe"}

def query(expr):
    with urlopen("http://127.0.0.1:19090/api/v1/query?" +
                 urlencode({"query": expr}), timeout=4) as r:
        return json.load(r)["data"]["result"]


def percent(expr):
    rows = query(expr)
    return f"{float(rows[0]['value'][1]):.1%}" if rows else "thiếu dữ liệu"


def render(page):
    if page == "home":
        return "LumiKids · lumikids.cv\nChọn mục để xem số liệu trên VPS."
    if page == "vps":
        cpu = percent('1 - avg(rate(node_cpu_seconds_total{mode="idle"}[5m]))')
        ram = percent('1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes')
        disk = shutil.disk_usage("/")
        return (f"CPU trung bình 5 phút · {cpu}\nRAM đang dùng · {ram}\n"
                f"Ổ đĩa · {disk.used / disk.total:.1%} · còn {disk.free / 2**30:.1f} GiB")
    if page == "services":
        rows = query('probe_success{job="lumi"} and on(instance) (up{job="lumi"} == 1)')
        values = {r["metric"]["service"]: r["value"][1] for r in rows}
        icons = {"1": "🟢", "0": "🔴"}
        return "\n".join(f"{icons.get(values.get(s), '⚪ thiếu dữ liệu')} {s.upper()}"
                         for s in SERVICES)
    with urlopen("http://127.0.0.1:19093/api/v2/alerts", timeout=4) as r:
        alerts = json.load(r)
    lines = [f"Alertmanager · {len(alerts)} cảnh báo"]
    for alert in alerts[:12]:
        labels = alert["labels"]
        name = labels.get("alertname")
        name = name if name in ALERTS else "Khác"
        service = labels.get("service")
        service = service if service in SERVICES else "VPS"
        lines.append(f"{name} · {service}"[:100])
    return "\n".join(lines)


if __name__ == "__main__":
    dest = Path.home() / ".local/state/lumikids-dashboard/status.json"
    dest.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    data = {"time": int(time.time())}
    for page in ("services", "vps", "alerts"):
        try:
            data[page] = render(page)
        except Exception:
            data[page] = "Không lấy được số liệu."
    tmp = dest.with_suffix(".tmp")
    tmp.write_text(json.dumps(data))
    tmp.replace(dest)
