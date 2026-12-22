"""Start an isolated, synthetic Jellyfin lab. Never accept a target URL or a host config."""

import argparse
import base64
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

import media

STATE = Path(__file__).resolve().parent / ".state"
SESSION = STATE / "fixture.json"
LOCAL = "http://127.0.0.1:18096"
LABEL = "org.moviefone.fixture"
PIN = "12.4"
SPLASH_MESSAGE = "Welcome to the private screening room."


class LocalOnly(HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise RuntimeError("Unexpected redirect from fixture")


HTTP = build_opener(ProxyHandler({}), LocalOnly())


def docker(*args):
    return subprocess.run(
        ["docker", *args], check=True, stdout=subprocess.PIPE, text=True
    ).stdout.strip()


def require_local_docker():
    if not docker("context", "inspect", "--format", "{{.Endpoints.docker.Host}}").startswith("unix://"):
        raise RuntimeError("Run this lab against a local Docker socket")
    if not os.environ.get("DOCKER_HOST", "unix://").startswith("unix://"):
        raise RuntimeError("DOCKER_HOST points outside the local lab")


def wait_for(description, check, seconds=120):
    until = time.monotonic() + seconds
    while time.monotonic() < until:
        try:
            result = check()
            if result:
                return result
        except (URLError, ConnectionError, TimeoutError):
            pass
        time.sleep(2)
    raise RuntimeError(f"Timed out waiting for {description}")


class API:
    def __init__(self, subpath=False):
        self.url = LOCAL + ("/jellyfin" if subpath else "")
        self.token = None

    def call(self, path, body=None, *, raw=False, device="Clerk", **params):
        address = self.url + "/" + path
        if params:
            address += "?" + urlencode(params)
        auth = f'MediaBrowser Client="Moviefone Lab", Device="Test", DeviceId="Lab-{device}", Version="1.0.0"'
        if self.token and path != "Users/AuthenticateByName":
            auth += f', Token="{self.token}"'
        headers = {"Authorization": auth}
        if isinstance(body, Path):
            headers["Content-Type"] = "image/png"
            body = base64.b64encode(body.read_bytes())
        elif body is not None:
            headers["Content-Type"] = "application/json"
            body = json.dumps(body).encode()
        request = Request(address, headers=headers, data=body)
        try:
            with HTTP.open(request, timeout=30) as response:
                data = response.read()
        except HTTPError as exc:
            # A fixture failure needs a route and status, never a request body or query string.
            print(f"{request.get_method()} {path.split('?')[0]} returned HTTP {exc.code}", file=sys.stderr)
            raise
        if raw or not data:
            return data
        return json.loads(data)

    def login(self, name, password):
        result = self.call("Users/AuthenticateByName", {"Username": name, "Pw": password}, device=name)
        return {
            "username": name,
            "password": password,
            "token": result["AccessToken"],
            "id": result["User"]["Id"],
        }

    def web_version(self):
        index = self.call("web/index.html", raw=True).decode()
        # Jellyfin Web v12.4 src/index.jsx prints package.json version in the bootstrap chunk.
        scripts = re.findall(r'<script\b[^>]*?\bsrc=["\x27]?([^"\x27\s>]+)', index, re.IGNORECASE)
        for script in sorted(scripts, key=lambda s: "main.jellyfin" not in s):
            name = script.removeprefix("./").split("?")[0]
            if not re.fullmatch(r"[\w.-]+\.js", name):
                continue
            chunk = self.call("web/" + name, raw=True).decode()
            match = re.search(
                r"\[jellyfin-web\]\s*version:\s*(\d+\.\d+(?:\.\d+)?)\s*commit:",
                chunk.replace("\\n", "\n"),
            )
            if match:
                return match[1]
        # Optimized bundles can construct the banner from several fragments.
        probe = Path(__file__).with_name("web-version.cjs")
        version = subprocess.check_output(["node", str(probe), self.url], text=True, timeout=50).strip()
        if not re.fullmatch(r"\d+\.\d+(?:\.\d+)?", version):
            raise RuntimeError("Web bootstrap version could not be independently verified")
        return version

    def startup_info(self):
        info = self.call("System/Info/Public")
        if info.get("StartupWizardCompleted") is True:
            raise RuntimeError("Refusing to configure an existing installation")
        if info.get("StartupWizardCompleted") is False and info.get("Id") and info.get("Version"):
            return info
        return None


def ownership():
    if STATE.is_symlink() or not STATE.is_dir():
        raise RuntimeError("Unexpected lab directory")
    owner = json.loads((STATE / "owner.json").read_text())
    if not re.fullmatch("[a-f0-9]{16}", owner["nonce"]):
        raise RuntimeError("Invalid lab marker")
    cid = owner.get("id")
    if cid:
        if not re.fullmatch("[a-f0-9]{64}", cid):
            raise RuntimeError("Invalid container ID")
        require_local_docker()
        ids = docker("ps", "-aq", "--no-trunc", "--filter", "id=" + cid).splitlines()
        if not ids:
            return None
        if (
            ids != [cid]
            or docker("inspect", "-f", '{{index .Config.Labels "' + LABEL + '"}}', cid) != owner["nonce"]
        ):
            raise RuntimeError("Refusing to touch a container outside this lab")
    return cid


def down():
    if not STATE.exists():
        return
    cid = ownership()
    if cid:
        docker("rm", "--force", "--volumes", cid)
    shutil.rmtree(STATE)


def create_lab(version, subpath):
    if not re.fullmatch(r"\d+\.\d+(?:\.\d+)?", version):
        raise RuntimeError("Expected a numeric Jellyfin release")
    nonce = secrets.token_hex(8)
    owner = {"nonce": nonce}
    proof = STATE / "owner.json"
    proof.write_text(json.dumps(owner))
    image = "jellyfin/jellyfin:" + version
    media_root = STATE / "media"
    media.generate(media_root)
    media.check(media_root)
    # Anonymous config and cache volumes belong exclusively to this container.
    cid = docker(
        "create",
        "--name",
        "mf-lab-" + nonce,
        "--label",
        LABEL + "=" + nonce,
        "--publish",
        "127.0.0.1:18096:8096",
        "--volume",
        "/config",
        "--volume",
        "/cache",
        "--volume",
        f"{media_root}:/fixture:ro",
        "--env",
        "JELLYFIN_CONFIG_DIR=/config/config",
        "--env",
        "TZ=UTC",
        image,
    )
    owner["id"] = cid
    proof.write_text(json.dumps(owner))
    if ownership() != cid:
        raise RuntimeError("Missing lab container")
    if subpath:
        config = STATE / "seed" / "config"
        config.mkdir(parents=True)
        (config / "network.xml").write_text(
            "<NetworkConfiguration><BaseUrl>/jellyfin</BaseUrl></NetworkConfiguration>"
        )
        docker("cp", str(config), cid + ":/config/")
    docker("start", cid)
    api = API(subpath)
    # The temporary setup server can already answer System/Info/Public.
    wait_for("main Jellyfin server", lambda: api.call("Branding/Configuration", raw=True))
    info = wait_for("fresh Jellyfin startup information", api.startup_info)
    web = api.web_version()
    for actual in (info["Version"], web):
        if not re.fullmatch(re.escape(version) + r"(?:\.0)*", actual):
            raise RuntimeError("Server or web version differs from selected release")
    name = "Moviefone-lab-" + nonce
    secret = secrets.token_urlsafe(30)
    api.call(
        "Startup/Configuration",
        {
            "ServerName": name,
            "UICulture": "en-US",
            "PreferredMetadataLanguage": "en",
            "MetadataCountryCode": "US",
        },
    )
    api.call("Startup/User")
    api.call("Startup/User", {"Name": "Clerk", "Password": secret})
    api.call("Startup/Complete", {})
    admin = api.login("Clerk", secret)
    api.token = admin["token"]
    info = api.call("System/Info/Public")
    if info["ServerName"] != name or not info.get("StartupWizardCompleted"):
        raise RuntimeError("Lab identity mismatch after setup")
    # The stock 300-second threshold would discard resume state on the test clip.
    settings = api.call("System/Configuration")
    settings["MinResumeDurationSeconds"] = 10
    api.call("System/Configuration", settings)
    password = secrets.token_urlsafe(30)
    api.call("Users/New", {"Name": "Member", "Password": password})
    user = api.login("Member", password)
    policy = api.call("Users/" + user["id"])["Policy"]
    if policy["IsAdministrator"]:
        raise RuntimeError("Expected non-admin viewer")
    # Compare stock and themed players with the same initial tracks. Progress
    # is seeded separately and should never carry a previous track selection.
    viewer = "Users/" + user["id"]
    cfg = api.call(viewer)["Configuration"]
    remember = ("RememberAudioSelections", "RememberSubtitleSelections")
    if not all(key in cfg for key in remember):
        raise RuntimeError("Missing Jellyfin track history options")
    cfg.update({key: False for key in remember})
    api.call("Users/Configuration", cfg, userId=user["id"])
    saved = api.call(viewer)["Configuration"]
    if any(saved.get(key) is not False for key in remember):
        raise RuntimeError("Lab viewer track history was not disabled")
    if not policy.get("EnableLiveTvAccess"):
        policy["EnableLiveTvAccess"] = True
        api.call("Users/" + user["id"] + "/Policy", policy)
    api.call(
        "System/Configuration/Branding",
        {"LoginDisclaimer": SPLASH_MESSAGE, "CustomCss": "", "SplashscreenEnabled": True},
    )
    api.call("Branding/Splashscreen", media_root / "splash.png")
    ids = libraries(api, user)
    ids["channel"] = live_tv(api, cid)
    for key in ("movies", "tv"):
        api.call("Items/" + ids[key] + "/Images/Primary", media_root / (key + ".png"))
    state = {
        "baseURL": api.url,
        "serverId": info["Id"],
        "serverName": name,
        "admin": admin,
        "user": user,
        "ids": ids,
        "serverVersion": info["Version"],
        "webVersion": web,
        "image": docker("inspect", "-f", "{{.Image}}", cid),
    }
    SESSION.write_text(json.dumps(state))
    inspect_lab()


def libraries(api, user):
    options = {
        "EnableInternetProviders": False,
        "EnableRealtimeMonitor": False,
        "EnableChapterImageExtraction": False,
        "EnableTrickplayImageExtraction": False,
        "TypeOptions": [
            {"Type": t, "ImageFetchers": [], "MetadataFetchers": []}
            for t in ("Movie", "Series", "Episode", "Season")
        ],
    }
    folders = {"movies": "Movies", "tv": "TV Shows", "empty": "Empty"}
    for key, name in folders.items():
        api.call(
            "Library/VirtualFolders",
            {"LibraryOptions": options},
            name=name,
            collectionType="tvshows" if key == "tv" else "movies",
            paths="/fixture/" + key,
        )
    api.call("Library/Refresh", {})

    def indexed():
        found = api.call(
            "Items",
            recursive="true",
            includeItemTypes="Movie,Series,Season,Episode",
            fields="MediaStreams",
            userId=user["id"],
        )["Items"]
        if len([i for i in found if i["Type"] == "Movie"]) < len(media.TITLES):
            return None
        by_name = {i["Name"]: i for i in found}
        if (
            not {"Night Shift", "Unmarked Tape", "Video Club", "Opening Night", "Last Return", media.TITLES[3]}
            <= by_name.keys()
        ):
            return None
        tracks = by_name["Night Shift"].get("MediaStreams") or []
        if "Primary" in (by_name["Unmarked Tape"].get("ImageTags") or {}):
            raise RuntimeError("The missing-poster test title acquired artwork")
        if sum(t["Type"] == "Audio" for t in tracks) < 2 or not any(
            t["Type"] == "Subtitle" for t in tracks
        ):
            return None
        episode = by_name["Opening Night"]
        if not episode.get("SeasonId"):
            return None
        return {
            "movie": by_name["Night Shift"]["Id"],
            "longTitle": by_name[media.TITLES[3]]["Id"],
            "missing": by_name["Unmarked Tape"]["Id"],
            "series": by_name["Video Club"]["Id"],
            "season": episode["SeasonId"],
            "episode": episode["Id"],
            "watched": by_name["Last Return"]["Id"],
        }

    ids = wait_for("local NFO, audio and subtitle indexing", indexed, 240)
    ids["collection"] = api.call(
        "Collections", {}, name="Weekend Picks", ids=ids["movie"] + "," + ids["watched"]
    )["Id"]
    libraries_by_name = {f["Name"]: f["ItemId"] for f in api.call("Library/VirtualFolders")}
    ids.update({k: libraries_by_name[v] for k, v in folders.items()})
    if api.call("Items", parentId=ids["empty"], recursive="true", userId=user["id"])["Items"]:
        raise RuntimeError("Expected an empty movie library")
    api.call(
        "UserItems/" + ids["watched"] + "/UserData",
        {"Played": True, "PlayCount": 1, "LastPlayedDate": "2020-03-04T02:00:00Z"},
        userId=user["id"],
    )
    api.call(
        "UserItems/" + ids["movie"] + "/UserData",
        {
            "Played": False,
            "PlayCount": 1,
            "LastPlayedDate": "2020-03-04T03:00:00Z",
            "PlaybackPositionTicks": 180000000,
            "PlayedPercentage": 30,
        },
        userId=user["id"],
    )
    resume = api.call("UserItems/Resume", userId=user["id"])["Items"]
    if not any(item["Id"] == ids["movie"] for item in resume):
        raise RuntimeError("Expected Night Shift in Continue Watching")
    return ids


def live_tv(api, cid):
    # MPEG-TS stays within this container's loopback interface.
    docker(
        "exec",
        "-d",
        cid,
        "/usr/lib/jellyfin-ffmpeg/ffmpeg",
        "-nostdin",
        "-loglevel",
        "error",
        "-re",
        "-stream_loop",
        "-1",
        "-i",
        "/fixture/source.mp4",
        "-map",
        "0:v",
        "-map",
        "0:a:0",
        "-c",
        "copy",
        "-f",
        "mpegts",
        "udp://127.0.0.1:14701?pkt_size=1316",
    )
    api.call(
        "LiveTv/TunerHosts",
        {
            "Type": "m3u",
            "Url": "/fixture/live.m3u",
            "FriendlyName": "Local Lab",
            "TunerCount": 1,
            "AllowStreamSharing": True,
        },
    )
    api.call(
        "LiveTv/ListingProviders",
        {"Type": "xmltv", "Path": "/fixture/guide.xml", "EnableAllTuners": True},
    )

    def populated():
        channels = api.call("LiveTv/Channels")["Items"]
        channel = next((c for c in channels if c["Name"] == "Rental TV"), None)
        if channel and len(api.call("LiveTv/Programs", channelIds=channel["Id"], limit=3)["Items"]) >= 2:
            return channel["Id"]
        return None

    # Adding a tuner can start a refresh before the listings provider is saved.
    def idle():
        return next(
            (
                t
                for t in api.call("ScheduledTasks")
                if t.get("Key") == "RefreshGuide" and t["State"] == "Idle"
            ),
            None,
        )

    task = wait_for("initial guide refresh", idle)
    if not populated():
        api.call("ScheduledTasks/Running/" + task["Id"], {})
    channel = wait_for("loopback guide", populated)
    # Docker needs the PID column to filter the host process list by container.
    if "udp://127.0.0.1:14701" not in docker("top", cid, "-eo", "pid,args"):
        raise RuntimeError("Live transmitter failed")
    return channel


def inspect_lab():
    if not ownership():
        raise RuntimeError("Lab container missing")
    state = json.loads(SESSION.read_text())
    api = API(state["baseURL"] == LOCAL + "/jellyfin")
    info = api.call("System/Info/Public")
    if (
        api.url != state["baseURL"]
        or info["Id"] != state["serverId"]
        or info["ServerName"] != state["serverName"]
    ):
        raise RuntimeError("Lab identity mismatch")
    api.token = state["admin"]["token"]
    branding = api.call("Branding/Configuration")
    print(
        json.dumps(
            {
                "server": info["Version"],
                "web": api.web_version(),
                "image": state["image"],
                "mount": "subpath" if api.url != LOCAL else "root",
                "customCSS": bool(branding.get("CustomCss")),
                "splash": branding["SplashscreenEnabled"],
                "loginMessage": bool(branding.get("LoginDisclaimer")),
                "plugins": sorted(p["Name"] for p in api.call("Plugins")),
                "layout": "Verify in browser at runtime",
                "baseTheme": "Verify in browser at runtime",
            }
        )
    )


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["up", "down", "inspect", "check"])
    parser.add_argument("--subpath", action="store_true")
    parser.add_argument("--version", default=PIN)
    args = parser.parse_args()
    if args.action == "check":
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "media"
            media.generate(root)
            media.check(root)
    elif args.action == "down":
        down()
    elif args.action == "inspect":
        inspect_lab()
    else:
        if STATE.exists():
            raise RuntimeError("Local lab state exists. Run lab.py down first.")
        require_local_docker()
        docker("info", "-f", "{{.ServerVersion}}")
        STATE.mkdir()
        try:
            create_lab(args.version, args.subpath)
        except BaseException:
            down()
            raise


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, OSError, subprocess.CalledProcessError, KeyError, ValueError) as exc:
        print(f"Fixture failed: {exc}", file=sys.stderr)
        sys.exit(1)
