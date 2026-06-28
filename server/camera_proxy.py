#!/usr/bin/env python3
import json
import mimetypes
import os
import posixpath
import ssl
import sys
import threading
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from ftplib import FTP_TLS, error_perm
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse


PROJECT_ROOT = Path(__file__).resolve().parents[1]
ENV_PATH = PROJECT_ROOT / ".env"
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
CACHE_SECONDS = 1.5


@dataclass
class CameraFile:
  name: str
  path: str
  modified: str | None


class CameraCache:
  def __init__(self):
    self.lock = threading.Lock()
    self.expires_at = 0.0
    self.payload = None


cache = CameraCache()


def load_env_file(path):
  values = {}
  if not path.exists():
    return values

  for raw_line in path.read_text(encoding="utf-8").splitlines():
    line = raw_line.strip()
    if not line or line.startswith("#") or "=" not in line:
      continue

    key, value = line.split("=", 1)
    key = key.strip()
    value = value.strip()

    if len(value) >= 2 and value[0] == value[-1] and value[0] in {"'", '"'}:
      value = value[1:-1]

    values[key] = value

  return values


def get_config():
  env_file = load_env_file(ENV_PATH)

  def pick(name, default=None):
    return os.environ.get(name) or env_file.get(name) or default

  config = {
    "ftp_host": pick("FTP_HOST", "ftp.example.com"),
    "ftp_dir": pick("FTP_DIR", "/camera_uploads/"),
    "ftp_port": int(pick("FTP_PORT", "21")),
    "ftp_user": pick("FTP_USER"),
    "ftp_password": pick("FTP_PASSWORD"),
    "api_host": pick("API_HOST", "localhost"),
    "api_port": int(pick("API_PORT", "5174")),
  }
  return config


CONFIG = get_config()


def iso_now():
  return datetime.now(timezone.utc).isoformat(timespec="seconds")


def parse_ftp_time(value):
  if not value:
    return None

  try:
    timestamp = datetime.strptime(value, "%Y%m%d%H%M%S").replace(tzinfo=timezone.utc)
    return timestamp.isoformat(timespec="seconds")
  except ValueError:
    return None


def is_image_name(name):
  return Path(name).suffix.lower() in IMAGE_EXTENSIONS


def normalize_remote_path(directory, name):
  directory = directory.strip() or "/"
  if not directory.startswith("/"):
    directory = f"/{directory}"
  return posixpath.join(directory.rstrip("/"), name)


def make_ftp_client():
  if not CONFIG["ftp_user"] or not CONFIG["ftp_password"]:
    raise RuntimeError("FTP_USER and FTP_PASSWORD are required in local .env")

  context = ssl._create_unverified_context()
  ftp = FTP_TLS(context=context, timeout=15)
  ftp.connect(CONFIG["ftp_host"], CONFIG["ftp_port"])
  ftp.login(CONFIG["ftp_user"], CONFIG["ftp_password"])
  ftp.prot_p()
  return ftp


def list_image_files(ftp):
  ftp.cwd(CONFIG["ftp_dir"])
  try:
    names = sorted(ftp.nlst())
  except error_perm as exc:
    if str(exc).startswith("550"):
      return []
    raise

  files = []

  for name in names:
    clean_name = posixpath.basename(name.rstrip("/"))
    if not clean_name or not is_image_name(clean_name):
      continue

    modified = None
    try:
      modified = parse_ftp_time(ftp.sendcmd(f"MDTM {clean_name}").split(" ", 1)[-1].strip())
    except error_perm:
      modified = None

    files.append(
      CameraFile(
        name=clean_name,
        path=normalize_remote_path(CONFIG["ftp_dir"], clean_name),
        modified=modified,
      )
    )

  if any(item.modified for item in files):
    return sorted(files, key=lambda item: (item.modified or "", item.name), reverse=True)

  return sorted(files, key=lambda item: item.name, reverse=True)


def download_file(ftp, filename):
  chunks = []
  ftp.retrbinary(f"RETR {filename}", chunks.append)
  return b"".join(chunks)


def fetch_camera_payload():
  ftp = make_ftp_client()
  try:
    files = list_image_files(ftp)
    latest = files[0] if files else None
    frame = b""

    if latest:
      frame = download_file(ftp, latest.name)

    return {
      "ok": bool(latest and frame),
      "latestFile": latest.name if latest else None,
      "latestModified": latest.modified if latest else None,
      "fileCount": len(files),
      "lastChecked": iso_now(),
      "error": None if latest else "No image files found in FTP folder",
      "files": [
        {
          "name": item.name,
          "path": item.path,
          "modified": item.modified,
        }
        for item in files[:50]
      ],
      "frame": frame,
      "contentType": mimetypes.guess_type(latest.name)[0] if latest else None,
    }
  finally:
    try:
      ftp.quit()
    except Exception:
      ftp.close()


def get_camera_payload(force=False):
  now = time.monotonic()
  with cache.lock:
    if not force and cache.payload and now < cache.expires_at:
      return cache.payload

    try:
      payload = fetch_camera_payload()
    except Exception as exc:
      previous = cache.payload if cache.payload and cache.payload.get("frame") else None
      payload = {
        "ok": False,
        "latestFile": previous.get("latestFile") if previous else None,
        "latestModified": previous.get("latestModified") if previous else None,
        "fileCount": previous.get("fileCount", 0) if previous else 0,
        "lastChecked": iso_now(),
        "error": str(exc),
        "files": previous.get("files", []) if previous else [],
        "frame": previous.get("frame", b"") if previous else b"",
        "contentType": previous.get("contentType") if previous else None,
      }

    cache.payload = payload
    cache.expires_at = now + CACHE_SECONDS
    return payload


class CameraRequestHandler(BaseHTTPRequestHandler):
  server_version = "CameraDebugProxy/0.1"

  def log_message(self, fmt, *args):
    sys.stderr.write("%s - - [%s] %s\n" % (self.address_string(), self.log_date_time_string(), fmt % args))

  def end_headers(self):
    origin = self.headers.get("Origin")
    if origin in {"http://localhost:5173", "http://127.0.0.1:5173"}:
      self.send_header("Access-Control-Allow-Origin", origin)
      self.send_header("Vary", "Origin")
    self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
    self.send_header("Access-Control-Allow-Headers", "Content-Type")
    super().end_headers()

  def do_OPTIONS(self):
    self.send_response(HTTPStatus.NO_CONTENT)
    self.end_headers()

  def do_GET(self):
    route = urlparse(self.path).path

    if route == "/api/status":
      self.send_status()
      return

    if route == "/api/files":
      self.send_files()
      return

    if route == "/api/latest-frame":
      self.send_latest_frame()
      return

    self.send_json({"ok": False, "error": "Not found"}, HTTPStatus.NOT_FOUND)

  def send_json(self, payload, status=HTTPStatus.OK):
    body = json.dumps(payload, ensure_ascii=True).encode("utf-8")
    self.send_response(status)
    self.send_header("Content-Type", "application/json; charset=utf-8")
    self.send_header("Content-Length", str(len(body)))
    self.send_header("Cache-Control", "no-store, max-age=0")
    self.send_header("Pragma", "no-cache")
    self.end_headers()
    self.wfile.write(body)

  def send_status(self):
    payload = get_camera_payload()
    self.send_json(
      {
        "ok": payload["ok"],
        "latestFile": payload["latestFile"],
        "latestModified": payload["latestModified"],
        "fileCount": payload["fileCount"],
        "lastChecked": payload["lastChecked"],
        "error": payload["error"],
      }
    )

  def send_files(self):
    payload = get_camera_payload()
    self.send_json(
      {
        "ok": payload["ok"],
        "files": payload["files"],
        "lastChecked": payload["lastChecked"],
        "error": payload["error"],
      }
    )

  def send_latest_frame(self):
    payload = get_camera_payload()
    frame = payload.get("frame") or b""
    if not payload["ok"] or not frame:
      self.send_json(
        {
          "ok": False,
          "error": payload["error"] or "No latest frame available",
          "lastChecked": payload["lastChecked"],
        },
        HTTPStatus.SERVICE_UNAVAILABLE,
      )
      return

    self.send_response(HTTPStatus.OK)
    self.send_header("Content-Type", payload.get("contentType") or "application/octet-stream")
    self.send_header("Content-Length", str(len(frame)))
    self.send_header("Cache-Control", "no-store, max-age=0")
    self.send_header("Pragma", "no-cache")
    self.send_header("Expires", "0")
    self.end_headers()
    self.wfile.write(frame)


def main():
  server = ThreadingHTTPServer((CONFIG["api_host"], CONFIG["api_port"]), CameraRequestHandler)
  print(f"Camera debug API listening on http://{CONFIG['api_host']}:{CONFIG['api_port']}")
  print(f"FTPS source: {CONFIG['ftp_host']}:{CONFIG['ftp_port']}{CONFIG['ftp_dir']}")
  try:
    server.serve_forever()
  except KeyboardInterrupt:
    print("\nCamera debug API stopped")
  finally:
    server.server_close()


if __name__ == "__main__":
  main()
