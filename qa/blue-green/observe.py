"""Short external HTTPS sampling across a deploy. No tokens or response bodies logged."""
import argparse
import concurrent.futures
import datetime
import http.client
import time

parser = argparse.ArgumentParser()
parser.add_argument('domain')
parser.add_argument('--seconds', type=int, default=180)
args = parser.parse_args()


def sample(path):
    start = time.monotonic()
    client = http.client.HTTPSConnection(args.domain, timeout=5)
    try:
        client.request('GET', path, headers={'Cache-Control': 'no-cache'})
        response = client.getresponse()
        response.read()
        code, slot = response.status, response.getheader('X-Lumi-Slot', 'unknown')
    except (OSError, http.client.HTTPException):
        code, slot = 0, 'error'
    finally:
        client.close()
    print(datetime.datetime.now(datetime.timezone.utc).isoformat(), path, code, slot,
          round(1000 * (time.monotonic() - start)), flush=True)


with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    for _ in range(min(900, args.seconds)):
        tick = time.monotonic()
        list(pool.map(sample, ('/', '/login', '/api/v1/site-settings')))
        time.sleep(max(0, 1 - (time.monotonic() - tick)))
