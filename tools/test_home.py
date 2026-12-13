# Home page test, in headless Chrome against a throwaway local server.
# 1. Desktop window: the page's own self-test (home.js, #selftest) must pass: IK check, and every letter thrown
#    off comes home at three frame rates without the 45 s failsafe.
# 2. Reduced motion, and a phone-sized window: the robots must not load at all (no home.js, no /models/ fetched)
#    and the name and links must be there.
# Usage: python3 tools/test_home.py
import functools, http.server, pathlib, re, subprocess, threading
root = pathlib.Path(__file__).parent.parent
seen = []
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): seen.append(self.path)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_address[1]}/'
chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
def dom(size, hash='', *flags):
    seen.clear()
    return subprocess.run([chrome, '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', f'--window-size={size}',
                           '--virtual-time-budget=20000', '--dump-dom', *flags, url + hash], capture_output=True, text=True, timeout=600).stdout
fail = []
d = dom('1440,900', '#selftest'); m = re.search(r'data-selftest="([^"]*)"', d)
print('desktop:', m.group(1) if m else 'no result'); m and m.group(1).startswith('pass') or fail.append('desktop self-test')
for name, size, flags in [('reduced motion', '1440,900', ['--force-prefers-reduced-motion']), ('phone', '375,812', [])]:
    d = dom(size, '', *flags); robots = [p for p in seen if 'home.js' in p or '/models/' in p]
    ok = not robots and 'aria-label="Rahil Parikh"' in d and 'href="/resume.pdf"' in d and 'class="arms"' not in d
    print(f'{name}: robots fetched {len(robots)}, name and links present: {"aria-label" in d}'); ok or fail.append(name)
raise SystemExit('FAILED: ' + ', '.join(fail) if fail else 0)
