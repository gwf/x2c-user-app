"""Launch a dedicated Chrome profile or attach Codex to its WebMCP tools."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
from urllib.parse import urlsplit
from urllib.request import ProxyHandler, build_opener


PUBLIC_IDE = "https://x2c.build/ide/"
PACKAGE = "chrome-devtools-mcp@1.17.0"
# The IDE uses these two paths to create and read share links.
PASTEFY_SHARE_PATTERNS = (
    "https://pastefy.app/api/v2/paste",
    "https://pastefy.app/*/raw",
)
CHROME_BUNDLE = Path("Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
WORKSPACE = Path(__file__).resolve().parent.parent


def allowed_origin(url):
    parsed = urlsplit(url)
    if parsed.username is not None or parsed.password is not None or not parsed.hostname:
        raise ValueError("Use an IDE URL without embedded credentials.")
    default_port = {"http": 80, "https": 443}.get(parsed.scheme)
    port = parsed.port
    if parsed.scheme == "https" and parsed.hostname == "x2c.build" and port in (None, 443):
        return "https://x2c.build"
    if not default_port or parsed.hostname not in {"localhost", "127.0.0.1", "::1"} or port == 0:
        raise ValueError("Use the public HTTPS IDE or an HTTP(S) loopback IDE URL.")
    host = "[::1]" if parsed.hostname == "::1" else parsed.hostname
    suffix = f":{port}" if port is not None and port != default_port else ""
    return f"{parsed.scheme}://{host}{suffix}"


def project_state():
    git_dir = subprocess.check_output(
        ["git", "rev-parse", "--path-format=absolute", "--git-common-dir"], cwd=WORKSPACE, text=True,
    )
    key = hashlib.sha256(os.fsencode(Path(git_dir.rstrip("\n")).resolve())).hexdigest()[:24]
    return Path.home() / "Library/Application Support/x2c-webmcp" / key


def browser_endpoint(profile):
    try:
        port, socket_path = (profile / "DevToolsActivePort").read_text().splitlines()
        port = int(port)
        if not 0 < port <= 65535 or not socket_path.startswith("/devtools/browser/"):
            raise ValueError("Chrome wrote an invalid debugging endpoint.")
        endpoint = f"http://127.0.0.1:{port}"
        expected_socket = f"ws://127.0.0.1:{port}{socket_path}"
        opener = build_opener(ProxyHandler({}))
        with opener.open(f"{endpoint}/json/version", timeout=2) as response:
            browser = json.load(response)
        if browser.get("webSocketDebuggerUrl") != expected_socket:
            raise ValueError("The active debugging endpoint belongs to a different browser.")
        return endpoint
    except (OSError, ValueError) as error:
        raise RuntimeError(f"Dedicated Chrome is unavailable. Run the launcher for this project. {error}") from error


def launch(state, url, chrome):
    allowed_origin(url)
    if chrome is None:
        home = Path.home()
        candidates = (home / CHROME_BUNDLE, Path(home.anchor) / CHROME_BUNDLE)
        chrome = next((candidate for candidate in candidates if candidate.is_file()), None)
    if chrome is None or not chrome.is_file() or not os.access(chrome, os.X_OK):
        raise RuntimeError("Google Chrome is unavailable. Pass its executable path with --chrome.")

    state.mkdir(mode=0o700, parents=True, exist_ok=True)
    profile = Path(tempfile.mkdtemp(prefix="profile-", dir=state))
    log_path = profile / "launcher.log"
    with log_path.open("ab") as log:
        browser = subprocess.Popen([
            str(chrome), f"--user-data-dir={profile}",
            "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0",
            "--enable-features=WebMCP", "--no-first-run", "--no-default-browser-check",
            "--disable-sync", "--disable-extensions", "--use-mock-keychain", url,
        ], stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=True)
    try:
        deadline = time.monotonic() + 20
        while True:
            if browser.poll() is not None:
                raise RuntimeError(f"Chrome exited with status {browser.returncode}. See {log_path}")
            try:
                endpoint = browser_endpoint(profile)
                break
            except RuntimeError as error:
                if time.monotonic() >= deadline:
                    raise RuntimeError(f"Chrome did not publish a live debugging endpoint. See {log_path}") from error
                time.sleep(0.1)
        record = profile / "active.json"
        record.write_text(json.dumps({"profile": profile.name, "url": url}) + "\n")
        record.replace(state / "active.json")
    except (OSError, RuntimeError):
        if browser.poll() is None:
            browser.terminate()
        raise
    print(f"IDE: {url}\nDedicated Chrome PID: {browser.pid}\nProfile: {profile}\nEndpoint: {endpoint}")


def connect(state):
    try:
        active = json.loads((state / "active.json").read_text())
    except FileNotFoundError as error:
        raise RuntimeError("No dedicated profile is configured. Run the launcher for this project.") from error
    profile = active["profile"]
    if not profile.startswith("profile-") or Path(profile).name != profile:
        raise RuntimeError("The active profile record is invalid. Run the launcher again.")
    endpoint = browser_endpoint(state / profile)
    origin = allowed_origin(active["url"])

    root = Path(Path.home().anchor)
    search_path = os.pathsep.join([
        os.environ.get("PATH", os.defpath),
        str(root / "opt/homebrew/bin"),
        str(root / "usr/local/bin"),
    ])
    npx = shutil.which("npx", path=search_path)
    if npx is None or shutil.which("node", path=search_path) is None:
        raise RuntimeError("Node.js or npx is unavailable on PATH.")
    args = [
        npx, "--yes", PACKAGE, f"--browserUrl={endpoint}", "--categoryExperimentalWebmcp=true",
        "--no-usage-statistics", "--no-performance-crux", f"--allowedUrlPattern={origin}/*",
        *(f"--allowedUrlPattern={pattern}" for pattern in PASTEFY_SHARE_PATTERNS),
    ]
    env = {**os.environ, "PATH": search_path, "npm_config_cache": str(state / "npm-cache")}
    os.execve(npx, args, env)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_subparsers(dest="action", required=True)
    launcher = actions.add_parser("launch", help="Start visible Chrome with a fresh dedicated profile.")
    launcher.add_argument("--url", default=PUBLIC_IDE, help="Public or loopback IDE URL.")
    launcher.add_argument("--chrome", type=Path, help="Path to Chrome if installed outside Applications.")
    actions.add_parser("connect", help="Attach MCP stdio to the project’s dedicated Chrome.")
    options = parser.parse_args()
    if sys.platform != "darwin":
        parser.error("This harness requires macOS.")
    try:
        state = project_state()
        if options.action == "launch":
            chrome = options.chrome.expanduser().resolve() if options.chrome else None
            launch(state, options.url, chrome)
        else:
            connect(state)
    except (OSError, ValueError, RuntimeError, KeyError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
