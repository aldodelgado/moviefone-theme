"""Small test-only video, subtitles, local metadata, calibration images and guide."""

import itertools
import json
import os
import shutil
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path
from xml.etree import ElementTree as ET

TITLES = [
    "Night Shift",
    "Unmarked Tape",
    "Last Return",
    "An Exceptionally Long Title About the Final Friday at the Neighborhood Video Store",
    "Midnight Matinee",
    "Arcade Avenue",
    "Side B",
    "After Closing",
    "Lost Receipt",
    "Moonlit Lobby",
    "Intermission",
    "The Balcony",
]


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-v", "error", "-nostdin", *args], check=True)


def cover(path, sheet, tile):
    # Each 1254px square sheet contains six original 418 x 627 covers.
    # Keep a small print bleed between covers and preserve a 2:3 aspect ratio.
    source = Path(__file__).with_name(f"posters-{sheet}.jpg")
    x, y = tile % 3 * 418 + 2, tile // 3 * 627 + 3
    ffmpeg("-i", source, "-vf", f"crop=414:621:{x}:{y}:exact=1",
           "-frames:v", "1", "-threads", "1", "-update", "1", path)


def test_pattern(path, color, width=640, height=960):
    # Only the first frame is used. FFmpeg 6 rejects an explicit speed of zero.
    ffmpeg(
        "-f",
        "lavfi",
        "-i",
        f"gradients=s={width}x{height}:c0=0x0a0a1c:c1=0x{color}:x0=0:y0=0:"
        f"x1={width}:y1={height}:seed=4,"
        f"drawbox=x=28:y=28:w=iw-56:h=ih-56:color=white@0.65:t=2,"
        "drawbox=x=55:y=ih-85:w=iw/3:h=6:color=white@0.85:t=fill",
        "-frames:v",
        "1",
        "-threads",
        "1",
        "-update",
        "1",
        path,
    )


def nfo(path, tag, title, **extra):
    root = ET.Element(tag)
    values = {
        "title": title,
        "year": 1994,
        "rating": "8.3",
        "mpaa": "PG",
        "genre": "Drama",
        "plot": "A projectionist and a video clerk race across town to save the last screening.",
        "premiered": "1994-07-01",
        "dateadded": "2011-07-01 21:00:00",
    }
    values.update(extra)
    for key, value in values.items():
        ET.SubElement(root, key).text = str(value)
    ET.ElementTree(root).write(path, encoding="utf-8", xml_declaration=True)


def guide(root):
    (root / "live.m3u").write_text(
        '#EXTM3U\n#EXTINF:-1 tvg-id="rental" tvg-chno="3" tvg-name="Rental TV",Rental TV\n'
        "udp://127.0.0.1:14701\n",
        encoding="utf-8",
    )
    tv = ET.Element("tv")
    channel = ET.SubElement(tv, "channel", id="rental")
    ET.SubElement(channel, "display-name").text = "Rental TV"
    utc = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    stamp = "%Y%m%d%H%M%S +0000"
    for n in range(-6, 144):
        start = utc + timedelta(minutes=30 * n)
        end = start + timedelta(minutes=30)
        item = ET.SubElement(
            tv, "programme", start=start.strftime(stamp), stop=end.strftime(stamp), channel="rental"
        )
        ET.SubElement(item, "title", lang="en").text = (
            "Late Show" if n % 2 == 0 else "Coming Attractions"
        )
        ET.SubElement(item, "desc", lang="en").text = "Moviefone local transmission test."
    ET.ElementTree(tv).write(root / "guide.xml", encoding="utf-8", xml_declaration=True)


def generate(root: Path):
    root.mkdir()
    for name in ("movies", "tv", "empty"):
        (root / name).mkdir()
    video = root / "source.mp4"
    ffmpeg(
        "-f",
        "lavfi",
        "-i",
        "testsrc2=size=640x360:rate=24",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:sample_rate=48000",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=660:sample_rate=48000",
        "-map",
        "0:v",
        "-map",
        "1:a",
        "-map",
        "2:a",
        "-t",
        "60",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-preset",
        "veryfast",
        "-crf",
        "28",
        "-g",
        "24",
        "-threads",
        "2",
        "-c:a",
        "aac",
        "-b:a",
        "64k",
        "-metadata:s:a:0",
        "language=eng",
        "-metadata:s:a:1",
        "language=spa",
        "-movflags",
        "+faststart",
        video,
    )
    subs = root / "source.en.srt"
    subs.write_text(
        "".join(
            f"{n + 1}\n00:00:{n * 5:02d},000 --> 00:00:{n * 5 + 4:02d},950\n"
            f"Caption {n + 1} — Test transmission\n\n"
            for n in range(12)
        ),
        encoding="utf-8",
    )
    test_pattern(root / "splash.png", "392760", 1920, 1080)
    test_pattern(root / "movies.png", "005991", 960, 540)
    test_pattern(root / "tv.png", "901557", 960, 540)
    covers = [("a", 0), None, ("a", 1), ("b", 0), ("a", 3), ("a", 4), ("a", 5),
              ("b", 1), ("b", 2), ("b", 3), ("b", 4), ("b", 5)]
    for i, title in enumerate(TITLES):
        folder = root / "movies" / f"{title} (1994)"
        folder.mkdir()
        os.link(video, folder / (folder.name + ".mp4"))
        os.link(subs, folder / (folder.name + ".en.srt"))
        nfo(
            folder / (folder.name + ".nfo"),
            "movie",
            title,
            sorttitle=f"{i:02} {title}",
            dateadded=f"2011-07-{i + 1:02d} 21:00:00",
        )
        if title != "Unmarked Tape":
            cover(folder / "poster.png", *covers[i])
            if title == "Night Shift":
                # Exercise the title ribbon on a photographic backdrop in both variants.
                source = Path(__file__).resolve().parents[2] / "assets/backgrounds/storefront.jpg"
                shutil.copyfile(source, folder / "backdrop.jpg")
            else:
                os.link(root / "movies.png", folder / "backdrop.png")
    show = root / "tv" / "Video Club (1994)"
    season = show / "Season 01"
    season.mkdir(parents=True)
    nfo(show / "tvshow.nfo", "tvshow", "Video Club")
    cover(show / "poster.png", "a", 2)
    os.link(show / "poster.png", show / "season01-poster.png")
    os.link(root / "tv.png", show / "backdrop.png")
    for i, title in enumerate(("Opening Night", "Tape Deck"), start=1):
        base = f"Video Club - S01E{i:02} - {title}"
        os.link(video, season / (base + ".mp4"))
        os.link(subs, season / (base + ".en.srt"))
        test_pattern(season / (base + "-thumb.png"), "5942c2" if i == 1 else "af245d", 640, 360)
        nfo(
            season / (base + ".nfo"),
            "episodedetails",
            title,
            season=1,
            episode=i,
            dateadded=f"2011-08-{i:02d} 21:00:00",
        )
    guide(root)


def check(root):
    probe = json.loads(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_streams",
                "-show_format",
                "-of",
                "json",
                root / "source.mp4",
            ]
        )
    )
    if (
        [s["codec_name"] for s in probe["streams"]] != ["h264", "aac", "aac"]
        or [s["tags"]["language"] for s in probe["streams"][1:]] != ["eng", "spa"]
        or abs(float(probe["format"]["duration"]) - 60) > 0.1
    ):
        raise RuntimeError("Audio, video or duration mismatch")
    for file in root.rglob("*.nfo"):
        ET.parse(file)
    if len(list((root / "movies").glob("*/*.mp4"))) != len(TITLES):
        raise RuntimeError("Movie count mismatch")
    if len(list((root / "tv").glob("*/*/*.mp4"))) != 2:
        raise RuntimeError("Episode count mismatch")
    if (root / "live.m3u").read_text().splitlines()[-1] != "udp://127.0.0.1:14701":
        raise RuntimeError("Invalid lab transmitter endpoint")
    if any((root / "empty").iterdir()) or list(root.glob("movies/Unmarked*/poster*")):
        raise RuntimeError("Missing artwork and empty states failed")
    posters = list((root / "movies").glob("*/*poster.png")) + list((root / "tv").glob("*/poster.png"))
    if len(posters) != 12 or len({file.read_bytes() for file in posters}) != 12:
        raise RuntimeError("Expected twelve distinct illustrated covers")
    if (root / "source.en.srt").read_text(encoding="utf-8").count("-->") != 12:
        raise RuntimeError("Expected twelve timed captions")
    ffmpeg("-i", root / "source.en.srt", "-map", "0:s:0", "-c:s", "srt", "-f", "null", "-")
    programmes = ET.parse(root / "guide.xml").findall("programme")
    if len(programmes) != 150 or any(
        a.get("stop") != b.get("start") for a, b in itertools.pairwise(programmes)
    ):
        raise RuntimeError("Guide count or alignment mismatch")
    print("Media OK: H.264, dual AAC, SRT, 12 movies, 2 episodes, loopback M3U and 150 XMLTV slots.")
