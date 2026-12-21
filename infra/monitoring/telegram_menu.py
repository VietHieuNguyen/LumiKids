"""Private, read-only Telegram dashboard. No shell or Docker API."""
import json
import time
from datetime import datetime
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen
from zoneinfo import ZoneInfo

CONFIG = Path("/run/private")
MEMBER = Path("/dashboard/telegram.member")
LABELS = {"vps": "📊 VPS", "services": "🔎 Dịch vụ", "alerts": "🔔 Cảnh báo"}



def api(method, **data):
    token = (CONFIG / "telegram.token").read_text().strip()
    with urlopen(f"https://api.telegram.org/bot{token}/{method}",
                 data=urlencode({k: json.dumps(v) if isinstance(v, (dict, list)) else v
                                 for k, v in data.items()}).encode(), timeout=38) as r:
        return json.load(r)["result"]


def render(page):
    if page == "home":
        return "LumiKids · lumikids.cv\nChọn mục để xem số liệu trên VPS."
    data = json.loads(Path("/dashboard/status.json").read_text())
    if not 0 <= time.time() - data["time"] <= 90:
        return "Dữ liệu đã cũ. Hãy thử lại sau."
    return data[page]


def permitted(peer, owner):
    if type(peer) is not int or peer <= 0:
        return False
    if peer == owner:
        return True
    try:
        return MEMBER.read_text().strip() == str(peer)
    except (OSError, UnicodeError):
        return False


def handle(update, owner):
    cb = update.get("callback_query")
    msg = (cb or update).get("message", {})
    chat = msg.get("chat", {})
    peer = chat.get("id")
    if ("forward_origin" in msg or "via_bot" in msg or chat.get("type") != "private" or not permitted(peer, owner) or
            (cb or msg).get("from", {}).get("id") != peer):
        return
    if cb:
        page = cb.get("data")
        if page not in (*LABELS, "home"):
            return
        api("answerCallbackQuery", callback_query_id=cb["id"])
    else:
        if msg.get("text", "") not in ("/start", "/menu"):
            return
        page = "home"
    if page == "home":
        buttons = [[dict(text=title, callback_data=k)] for k, title in LABELS.items()]
    else:
        buttons = [[dict(text="🔄 Làm mới", callback_data=page),
                    dict(text="⬅ Menu", callback_data="home")]]
    try:
        body = render(page)
    except Exception:
        body = "Không lấy được số liệu. Hãy thử lại."
    stamp = datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).strftime("%H:%M:%S · %d/%m")
    data = dict(chat_id=peer, text=body + "\n\n" + stamp + " (VN)",
                reply_markup={"inline_keyboard": buttons})
    if cb:
        api("editMessageText", message_id=msg["message_id"], **data)
    else:
        api("sendMessage", protect_content=True, **data)


if __name__ == "__main__":
    owner_id = int((CONFIG / "telegram.owner").read_text())
    if owner_id <= 0:
        raise SystemExit("Invalid owner")
    offset = 0
    while True:
        try:
            events = api("getUpdates", offset=offset, timeout=25,
                         allowed_updates=["message", "callback_query"])
            for event in events:
                offset = event["update_id"] + 1
                handle(event, owner_id)
        except Exception as err:
            # URLs in network exceptions can include the bot token.
            print("Telegram request failed", type(err).__name__, getattr(err, "code", ""), flush=True)
            time.sleep(4)
