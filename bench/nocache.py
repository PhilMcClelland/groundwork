"""Static server for a bench worktree: 127.0.0.1 only, never cached, so a reload after an edit shows the new file.
   python3 -I nocache.py <port> <dir> [/prefix/=<dir> ...]   (extra mounts, as the site build lays the output out)"""
import json
import os
import urllib.parse
import functools
import http.server
import sys


class NoCache(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        # /__gw/seed?kv=<json>&next=<path>: write the bench mode into this origin's storage ("session:" keys go to
        # sessionStorage), then go to the page
        u = urllib.parse.urlsplit(self.path)
        if u.path != "/__gw/seed":
            return super().do_GET()
        q = urllib.parse.parse_qs(u.query)
        to = q.get("next", ["/"])[0]
        try:
            kv = json.loads(q.get("kv", ["{}"])[0])
        except ValueError:
            kv = {}
        if not to.startswith("/") or to.startswith("//"):
            self.send_error(400, "bad next")
            return
        js = "".join(
            f"sessionStorage.setItem({json.dumps(k[8:])},{json.dumps(str(v))});" if k.startswith("session:")
            else f"localStorage.setItem({json.dumps(str(k))},{json.dumps(str(v))});"
            for k, v in kv.items())
        body = f"<!doctype html><script>{js}location.replace({json.dumps(to)})</script>".encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def translate_path(self, path):
        for prefix, d in MOUNTS:
            if path.startswith(prefix):
                rest = path[len(prefix):].split("?", 1)[0].split("#", 1)[0]
                full = os.path.realpath(os.path.join(d, rest))
                if full.startswith(os.path.realpath(d)):
                    return full
        return super().translate_path(path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *a):
        pass


port, root = int(sys.argv[1]), sys.argv[2]
MOUNTS = [tuple(a.split("=", 1)) for a in sys.argv[3:]]
http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(NoCache, directory=root)).serve_forever()
