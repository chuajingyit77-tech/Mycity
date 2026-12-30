#!/usr/bin/env python3
"""Encode a status snapshot JSON file into a 万象世界 fragment link.

The fragment is:
  #s= + base64url without padding of raw-DEFLATE (zlib wbits=-15) UTF-8 JSON.

The snapshot stays in the URL fragment. Browsers do not send it to the server.
"""

from __future__ import annotations

import argparse
import base64
import json
import sys
import zlib
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit


def encode_payload(raw: bytes) -> str:
    compressor = zlib.compressobj(level=9, wbits=-15)
    packed = compressor.compress(raw) + compressor.flush()
    return base64.urlsafe_b64encode(packed).decode("ascii").rstrip("=")


def decode_payload(payload: str) -> bytes:
    padded = payload + ("=" * ((4 - len(payload) % 4) % 4))
    packed = base64.urlsafe_b64decode(padded.encode("ascii"))
    return zlib.decompress(packed, wbits=-15)


def build_link(base_url: str, payload: str) -> str:
    parts = urlsplit(base_url)
    clean = urlunsplit((parts.scheme, parts.netloc, parts.path or "/", parts.query, ""))
    if not clean.endswith("/") and not parts.path:
        clean += "/"
    return f"{clean}#s={payload}"


def main() -> int:
    parser = argparse.ArgumentParser(description="把状态快照 JSON 编成万象世界链接")
    parser.add_argument("json_file", help="UTF-8 JSON 快照文件")
    parser.add_argument("base_url", help="站点地址，例如 https://example.ship.place/")
    args = parser.parse_args()

    path = Path(args.json_file)
    raw = path.read_bytes()
    try:
        json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        print(f"JSON 无法读取: {exc}", file=sys.stderr)
        return 1

    payload = encode_payload(raw)
    restored = decode_payload(payload)
    if restored != raw:
        print("编码后无法还原原文", file=sys.stderr)
        return 1

    print(build_link(args.base_url, payload))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
