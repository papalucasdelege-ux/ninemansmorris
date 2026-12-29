#!/usr/bin/env python3
"""
Builds a single self-contained offline desktop ZIP package for BOTH Linux and Windows:
  public/downloads/Nine-Mens-Morris-Linux-Windows.zip

Contains:
  - app/                       Complete built game (HTML, JS, CSS, Three.js, baked MP3/WAV audio)
  - Play-Windows.bat           Double-click Windows launcher (uses zero-install PowerShell HTTP server)
  - start-windows.ps1          Self-contained Windows localhost server + app-window launcher
  - play-linux.sh              Executable Linux launcher (uses Python 3 or Node.js + app-window/xdg-open)
  - Nine-Mens-Morris.desktop   Linux desktop entry launcher
  - server.py                  Tiny zero-dependency localhost Python 3 server (127.0.0.1 only)
  - README.txt                 Simple Linux & Windows quick-start guide
"""

import os
import shutil
import subprocess
import sys
import time
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST_DIR = ROOT / ".dist-desktop"
OUT_DIR = ROOT / "server-assets"
OUT_ZIP = OUT_DIR / "Nine-Mens-Morris-Linux-Windows.zip"
ARCHIVE_ROOT = "Nine-Mens-Morris-Linux-Windows"

SKIP_PREFIXES = ("downloads/", "downloads\\", "server-assets/", "server-assets\\", "src/assets/", "src\\assets\\")
SKIP_FILES = {".env", ".env.local", ".DS_Store", "Thumbs.db", "server.ts"}
SKIP_SUFFIXES = (".pem", ".key", ".p12", ".pfx", ".map")

SERVER_PY = """#!/usr/bin/env python3
\"\"\"Zero-dependency localhost HTTP server for Nine Men's Morris — Mühle.\"\"\"
import functools
import http.server
import mimetypes
import os
import socket
import sys
import webbrowser
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent / "app"

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("audio/mpeg", ".mp3")
mimetypes.add_type("audio/wav", ".wav")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("application/wasm", ".wasm")
mimetypes.add_type("application/json", ".json")


class GameHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()

    def do_GET(self):
        # Clean SPA fallback strictly confined within APP_DIR
        path_only = self.path.split("?", 1)[0].split("#", 1)[0]
        base = APP_DIR.resolve()
        target = (base / path_only.lstrip("/")).resolve()
        if target != base and not target.is_relative_to(base):
            self.send_error(403, "Forbidden")
            return
        if path_only != "/" and not target.exists() and "." not in Path(path_only).name:
            self.path = "/index.html"
        super().do_GET()

    def log_message(self, format, *args):
        # Keep launcher console clean and quiet
        pass


def pick_port(start: int = 4173) -> int:
    for port in range(start, start + 50):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    return 0


def main() -> int:
    if not (APP_DIR / "index.html").exists():
        print("Error: app/index.html not found.", file=sys.stderr)
        return 1

    port = pick_port(4173)
    handler = functools.partial(GameHandler, directory=str(APP_DIR))
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as httpd:
        actual_port = httpd.server_address[1]
        url = f"http://127.0.0.1:{actual_port}/"
        print(f"Nine Men's Morris — Mühle is running at {url}")
        print("Close this window or press Ctrl+C to stop.")
        if "--no-open" not in sys.argv:
            webbrowser.open(url)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
"""

PLAY_LINUX_SH = """#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$DIR/app"

if [[ ! -f "$APP_DIR/index.html" ]]; then
  echo "Error: app/index.html not found inside $DIR" >&2
  exit 1
fi

open_browser() {
  local url="$1"
  if command -v chromium >/dev/null 2>&1; then
    chromium --app="$url" >/dev/null 2>&1 &
  elif command -v chromium-browser >/dev/null 2>&1; then
    chromium-browser --app="$url" >/dev/null 2>&1 &
  elif command -v google-chrome >/dev/null 2>&1; then
    google-chrome --app="$url" >/dev/null 2>&1 &
  elif command -v brave-browser >/dev/null 2>&1; then
    brave-browser --app="$url" >/dev/null 2>&1 &
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$url" >/dev/null 2>&1 &
  else
    echo "Open this URL in your browser: $url"
  fi
}

if command -v python3 >/dev/null 2>&1; then
  PORT="$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')"
  URL="http://127.0.0.1:${PORT}/"
  python3 - "$APP_DIR" "$PORT" <<'PY' &
import functools, http.server, mimetypes, sys
from pathlib import Path
app_dir = Path(sys.argv[1])
port = int(sys.argv[2])
for ext, mt in [(".js","application/javascript"),(".mjs","application/javascript"),(".css","text/css"),(".mp3","audio/mpeg"),(".wav","audio/wav"),(".svg","image/svg+xml"),(".wasm","application/wasm")]:
    mimetypes.add_type(mt, ext)
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()
    def do_GET(self):
        p = self.path.split("?",1)[0].split("#",1)[0]
        base = app_dir.resolve()
        t = (base / p.lstrip("/")).resolve()
        if t != base and not t.is_relative_to(base):
            self.send_error(403, "Forbidden")
            return
        if p != "/" and not t.exists() and "." not in Path(p).name:
            self.path = "/index.html"
        super().do_GET()
    def log_message(self, *args): pass
http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(H, directory=str(app_dir))).serve_forever()
PY
  SERVER_PID=$!
  trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT INT TERM
  sleep 0.35
  echo "Nine Men's Morris — Mühle is running at $URL"
  echo "Keep this window open while playing. Press Ctrl+C to quit."
  open_browser "$URL"
  wait "$SERVER_PID"
elif command -v node >/dev/null 2>&1; then
  node - "$APP_DIR" <<'JS'
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const baseDir = path.resolve(process.argv[2]);
const mime = { '.html':'text/html; charset=utf-8', '.js':'application/javascript', '.mjs':'application/javascript', '.css':'text/css', '.mp3':'audio/mpeg', '.wav':'audio/wav', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.ico':'image/x-icon', '.json':'application/json', '.wasm':'application/wasm' };
const server = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    res.end('Method Not Allowed');
    return;
  }
  let urlPath;
  try {
    urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }
  if (urlPath.includes('\0')) {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }
  const normalized = path.posix.normalize('/' + urlPath.replace(/\\/g, '/')).replace(/^\/+/, '');
  let filePath = path.resolve(baseDir, normalized || 'index.html');
  if (filePath !== baseDir && !filePath.startsWith(baseDir + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    if (!path.extname(filePath)) {
      filePath = path.join(baseDir, 'index.html');
    } else {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
});
server.listen(0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}/`;
  console.log(`Nine Men's Morris — Mühle is running at ${url}`);
  console.log('Keep this window open while playing. Press Ctrl+C to quit.');
  execFile('xdg-open', [url], () => {});
});
JS
else
  echo "Please install python3 or node to run the local launcher." >&2
  exit 1
fi
"""

DESKTOP_ENTRY = """[Desktop Entry]
Type=Application
Name=Nine Men's Morris — Mühle
Comment=3D Fairy-Tale Nine Men's Morris Board Game
Exec=bash -c 'cd "$(dirname "$1")" && ./play-linux.sh' -- %k
Terminal=true
Categories=Game;BoardGame;
"""

PLAY_WINDOWS_BAT = """@echo off
title Nine Men's Morris - Muehle
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-windows.ps1"
if errorlevel 1 (
  echo.
  echo Launch failed. Make sure PowerShell is available on this system.
  pause
)
"""

START_WINDOWS_PS1 = """$ErrorActionPreference = 'Stop'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$appDir = Join-Path $scriptDir 'app'

if (-not (Test-Path (Join-Path $appDir 'index.html'))) {
  Write-Host "Error: app\\index.html not found." -ForegroundColor Red
  Read-Host "Press Enter to exit"
  exit 1
}

function Get-FreePort {
  $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
  $listener.Start()
  $port = $listener.LocalEndpoint.Port
  $listener.Stop()
  return $port
}

$mimeTypes = @{
  '.html' = 'text/html; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.mjs'  = 'application/javascript; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.mp3'  = 'audio/mpeg'
  '.wav'  = 'audio/wav'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.webp' = 'image/webp'
  '.wasm' = 'application/wasm'
  '.ico'  = 'image/x-icon'
}

$port = Get-FreePort
$prefix = "http://127.0.0.1:$port/"
$http = [System.Net.HttpListener]::new()
$http.Prefixes.Add($prefix)
$http.Start()

Write-Host ""
Write-Host "  Nine Men's Morris - Muehle" -ForegroundColor Yellow
Write-Host "  Running locally at $prefix" -ForegroundColor Green
Write-Host "  Keep this window open while playing. Press Ctrl+C to quit." -ForegroundColor Gray
Write-Host ""

# Launch in clean standalone app window using Edge/Chrome if installed, else default browser
$edgePaths = @(
  "$env:ProgramFiles(x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe"
)
$chromePaths = @(
  "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe",
  "$env:ProgramFiles(x86)\\Google\\Chrome\\Application\\chrome.exe"
)
$launched = $false
foreach ($p in ($edgePaths + $chromePaths)) {
  if ($p -and (Test-Path $p)) {
    Start-Process -FilePath $p -ArgumentList "--app=$prefix" | Out-Null
    $launched = $true
    break
  }
}
if (-not $launched) {
  Start-Process $prefix | Out-Null
}

$baseDir = [System.IO.Path]::GetFullPath($appDir)
if (-not $baseDir.EndsWith([System.IO.Path]::DirectorySeparatorChar)) {
  $baseDir += [System.IO.Path]::DirectorySeparatorChar
}

try {
  while ($http.IsListening) {
    $ctx = $http.GetContext()
    try {
      $ctx.Response.Headers.Add('X-Content-Type-Options', 'nosniff')
      $ctx.Response.Headers.Add('Referrer-Policy', 'no-referrer')
      if ($ctx.Request.HttpMethod -ne 'GET' -and $ctx.Request.HttpMethod -ne 'HEAD') {
        $ctx.Response.StatusCode = 405
        $ctx.Response.Close()
        continue
      }
      $reqPath = [System.Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
      if ($reqPath.Contains([char]0)) {
        $ctx.Response.StatusCode = 400
        $ctx.Response.Close()
        continue
      }
      if ($reqPath -eq '/') { $reqPath = '/index.html' }
      $rel = $reqPath.TrimStart('/', '\\').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
      $filePath = [System.IO.Path]::GetFullPath((Join-Path $baseDir $rel))
      if (-not $filePath.StartsWith($baseDir, [System.StringComparison]::OrdinalIgnoreCase)) {
        $ctx.Response.StatusCode = 403
        $ctx.Response.Close()
        continue
      }
      if (-not (Test-Path $filePath -PathType Leaf)) {
        if (-not [System.IO.Path]::HasExtension($filePath)) {
          $filePath = Join-Path $baseDir 'index.html'
        } else {
          $ctx.Response.StatusCode = 404
          $ctx.Response.Close()
          continue
        }
      }
      $ext = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
      $ct = $mimeTypes[$ext]
      if (-not $ct) { $ct = 'application/octet-stream' }
      $bytes = [System.IO.File]::ReadAllBytes($filePath)
      $ctx.Response.ContentType = $ct
      $ctx.Response.ContentLength64 = $bytes.Length
      $ctx.Response.StatusCode = 200
      if ($ctx.Request.HttpMethod -ne 'HEAD') {
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      }
      $ctx.Response.OutputStream.Close()
    } catch {
      try {
        $ctx.Response.StatusCode = 400
        $ctx.Response.Close()
      } catch {}
    }
  }
} finally {
  $http.Stop()
  $http.Close()
}
"""

README_TXT = """==============================================================
  Nine Men's Morris - Muehle  (Linux & Windows Offline Edition)
==============================================================

HOW TO PLAY ON WINDOWS (10 / 11):
  1. Extract the entire ZIP archive to a folder.
  2. Double-click  Play-Windows.bat
  3. The game opens automatically in a clean desktop window
     using Microsoft Edge or Google Chrome (or your default browser).
  4. Keep the small console window open while playing; close it or
     press Ctrl+C when finished.

  Note: No extra installs required! Uses built-in Windows PowerShell.

HOW TO PLAY ON LINUX:
  1. Extract the entire ZIP archive to a folder.
  2. Open a terminal in that folder and run:
       chmod +x play-linux.sh Nine-Mens-Morris.desktop
       ./play-linux.sh
     (Or double-click Nine-Mens-Morris.desktop / play-linux.sh if your
     file manager allows executing scripts.)
  3. The game opens automatically in Chromium/Chrome/Brave app mode
     or your default browser via xdg-open.
  4. Alternatively, you can run:  python3 server.py

OFFLINE AUDIO & FEATURES:
  - All 3D graphics, animations, woodland creatures, cuckoo clock,
    giant approaching/departing footsteps, falling veined leaves,
    and baked forest/theme MP3 & WAV audio are included offline.
  - Snow White's spoken messages automatically use your system's
    built-in browser speech voice when playing offline.
  - Game progress and records save automatically in your browser.
  - Supports English (EN), Deutsch (DE), and Francais (FR).

==============================================================
"""


def _zip_now_tuple() -> tuple[int, int, int, int, int, int]:
    lt = time.localtime()
    return (max(lt.tm_year, 1980), lt.tm_mon, lt.tm_mday, lt.tm_hour, lt.tm_min, lt.tm_sec)


def add_dir_entry(zf: zipfile.ZipFile, dir_arcname: str, seen_dirs: set[str]):
    norm = dir_arcname.rstrip("/") + "/"
    if norm in seen_dirs:
        return
    # Ensure parent directories are emitted first
    parts = norm.rstrip("/").split("/")
    for i in range(1, len(parts)):
        parent = "/".join(parts[:i]) + "/"
        if parent not in seen_dirs:
            seen_dirs.add(parent)
            pzi = zipfile.ZipInfo(parent, date_time=_zip_now_tuple())
            pzi.create_system = 3
            pzi.compress_type = zipfile.ZIP_STORED
            pzi.external_attr = (0o40755 << 16) | 0x10
            zf.writestr(pzi, b"")
    seen_dirs.add(norm)
    zi = zipfile.ZipInfo(norm, date_time=_zip_now_tuple())
    zi.create_system = 3
    zi.compress_type = zipfile.ZIP_STORED
    zi.external_attr = (0o40755 << 16) | 0x10
    zf.writestr(zi, b"")


def add_text_file(zf: zipfile.ZipFile, arcname: str, content: str, executable: bool = False, crlf: bool = False):
    text = content.replace("\r\n", "\n")
    if crlf:
        text = text.replace("\n", "\r\n")
    data = text.encode("utf-8")
    zi = zipfile.ZipInfo(arcname, date_time=_zip_now_tuple())
    zi.create_system = 3
    zi.compress_type = zipfile.ZIP_DEFLATED
    # Preserve POSIX permissions in high 16 bits + standard DOS archive attribute in low 16 bits
    mode = 0o100755 if executable else 0o100644
    zi.external_attr = (mode << 16) | 0x20
    zf.writestr(zi, data)


def add_disk_file(zf: zipfile.ZipFile, full: Path, arcname: str, compress_type: int):
    st = full.stat()
    lt = time.localtime(st.st_mtime)
    dt = (max(lt.tm_year, 1980), lt.tm_mon, lt.tm_mday, lt.tm_hour, lt.tm_min, lt.tm_sec)
    zi = zipfile.ZipInfo(arcname, date_time=dt)
    zi.create_system = 3
    zi.compress_type = compress_type
    zi.external_attr = (0o100644 << 16) | 0x20
    with open(full, "rb") as fh:
        zf.writestr(zi, fh.read())


def main() -> int:
    if DIST_DIR.exists():
        shutil.rmtree(DIST_DIR)

    # Build a dedicated offline desktop bundle with __OFFLINE_DESKTOP__=true so the
    # AI Studio-only download option is completely stripped from the exported package.
    env = os.environ.copy()
    env["OFFLINE_DESKTOP"] = "1"
    vite_bin = ROOT / "node_modules" / ".bin" / ("vite.cmd" if os.name == "nt" else "vite")
    cmd = [str(vite_bin), "build", "--outDir", ".dist-desktop", "--emptyOutDir"] if vite_bin.exists() else ["npx", "vite", "build", "--outDir", ".dist-desktop", "--emptyOutDir"]

    try:
        print("Building offline desktop app (download option stripped)...")
        result = subprocess.run(cmd, cwd=str(ROOT), env=env, check=False)
        if result.returncode != 0 or not (DIST_DIR / "index.html").exists():
            print("Error: Offline desktop Vite build failed.", file=sys.stderr)
            return 1

        OUT_DIR.mkdir(parents=True, exist_ok=True)
        tmp_zip = OUT_ZIP.with_suffix(".zip.tmp")

        file_count = 0
        seen_dirs: set[str] = set()
        # Use standard ZIP 2.0 (allowZip64=False) for universal Windows/Linux/macOS extractor compatibility
        with zipfile.ZipFile(
            tmp_zip,
            "w",
            compression=zipfile.ZIP_DEFLATED,
            compresslevel=6,
            allowZip64=False,
        ) as zf:
            add_dir_entry(zf, ARCHIVE_ROOT, seen_dirs)
            add_dir_entry(zf, f"{ARCHIVE_ROOT}/app", seen_dirs)

            # 1. Cross-platform launchers & README
            add_text_file(zf, f"{ARCHIVE_ROOT}/Play-Windows.bat", PLAY_WINDOWS_BAT, executable=False, crlf=True)
            add_text_file(zf, f"{ARCHIVE_ROOT}/start-windows.ps1", START_WINDOWS_PS1, executable=False, crlf=True)
            add_text_file(zf, f"{ARCHIVE_ROOT}/play-linux.sh", PLAY_LINUX_SH, executable=True, crlf=False)
            add_text_file(zf, f"{ARCHIVE_ROOT}/Nine-Mens-Morris.desktop", DESKTOP_ENTRY, executable=True, crlf=False)
            add_text_file(zf, f"{ARCHIVE_ROOT}/server.py", SERVER_PY, executable=True, crlf=False)
            add_text_file(zf, f"{ARCHIVE_ROOT}/README.txt", README_TXT, executable=False, crlf=True)

            # 2. Complete built game (HTML, JS, CSS, Three.js, baked MP3/WAV audio)
            for root, dirs, files in os.walk(DIST_DIR):
                rel_dir = Path(root).relative_to(DIST_DIR)
                # Never recurse into downloads or server-assets directories
                if rel_dir.parts and rel_dir.parts[0] in ("downloads", "server-assets"):
                    dirs[:] = []
                    continue
                dirs[:] = sorted(d for d in dirs if d not in ("downloads", "server-assets"))
                if rel_dir.parts:
                    add_dir_entry(zf, f"{ARCHIVE_ROOT}/app/{rel_dir.as_posix()}", seen_dirs)

                for fname in sorted(files):
                    lower_name = fname.lower()
                    if fname in SKIP_FILES or lower_name.startswith(".env") or lower_name.endswith(SKIP_SUFFIXES):
                        continue
                    full = Path(root) / fname
                    rel = full.relative_to(DIST_DIR).as_posix()
                    if any(rel.startswith(pref) for pref in SKIP_PREFIXES):
                        continue
                    arcname = f"{ARCHIVE_ROOT}/app/{rel}"
                    # Store already-compressed audio/image formats without wasting CPU
                    compress = (
                        zipfile.ZIP_STORED
                        if fname.lower().endswith((".mp3", ".png", ".jpg", ".jpeg", ".webp", ".zip"))
                        else zipfile.ZIP_DEFLATED
                    )
                    add_disk_file(zf, full, arcname, compress)
                    file_count += 1

        # Verify archive CRC & central directory before publishing
        with zipfile.ZipFile(tmp_zip, "r") as check_zf:
            bad = check_zf.testzip()
            if bad is not None:
                print(f"Error: ZIP integrity check failed on {bad}", file=sys.stderr)
                tmp_zip.unlink(missing_ok=True)
                return 1

        os.replace(tmp_zip, OUT_ZIP)
        size_mb = OUT_ZIP.stat().st_size / (1024 * 1024)
        print(f"Created {OUT_ZIP.relative_to(ROOT)} ({size_mb:.2f} MB, {file_count} app files + 6 launchers/docs)")
        return 0
    finally:
        if DIST_DIR.exists():
            shutil.rmtree(DIST_DIR, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
