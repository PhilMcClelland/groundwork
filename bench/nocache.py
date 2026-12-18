"""Static server for a bench worktree: 127.0.0.1 only, never cached, so a reload after an edit shows the new file.
   python3 -I nocache.py <port> <dir> [/prefix/=<dir> ...]   (extra mounts, as the site build lays the output out)"""
import os
import functools
import http.server
import sys


class NoCache(http.server.SimpleHTTPRequestHandler):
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
