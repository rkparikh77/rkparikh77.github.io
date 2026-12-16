# Load-time check for the home page on a slow connection, in headless Chrome against a throwaway local server that
# adds 120 ms to every request and serves the robot files (/models/, /t1walk.json) at 500 KB/s.
# home.js stamps <html data-room> (first frame of the room) and <html data-robots> (arms on screen), in ms since
# navigation. The room must not wait for the robot files: it has to be up well before they finish downloading.
# Usage: python3 tools/test_load.py
import functools, http.server, pathlib, threading, time
root = pathlib.Path(__file__).parent.parent
RTT, RATE = .12, 500_000
lock, link = threading.Lock(), [0.]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def copyfile(self, src, dst):
        time.sleep(RTT)
        slow = '/models/' in self.path or 't1walk' in self.path
        while chunk := src.read(16384):
            try: dst.write(chunk)
            except OSError: return  # the browser went away
            if slow:  # one shared 500 KB/s link: parallel downloads split it
                with lock: link[0] = max(link[0], time.time()) + len(chunk) / RATE; due = link[0]
                time.sleep(max(0, due - time.time()))
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_address[1]}/'
from playwright.sync_api import sync_playwright
times = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    for run in range(3):
        pg = b.new_context(viewport={'width': 1440, 'height': 900}).new_page()  # a fresh context: nothing cached
        pg.goto(url); pg.wait_for_function('document.documentElement.dataset.robots', timeout=60000)
        t = {k: int(pg.evaluate(f'document.documentElement.dataset.{k} || -1')) for k in ('room', 'robots')}
        print(f'run {run + 1}: room {t["room"]} ms, robots {t["robots"]} ms'); times.append(t); pg.context.close()
    b.close()
ok = all(0 < t['room'] < t['robots'] - 1000 for t in times)
raise SystemExit(0 if ok else 'FAILED: the room should be on screen at least 1 s before the robots on a slow connection')
