"""Stimmproben für eine neue Figur: python tools/stimmproben.py <ordner> <name> "<text>" id1:Name1 id2:Name2 ...
Schreibt <ordner>/stimmproben/<n>-<name>-<stimme>.mp3 und eine Vergleichsdatei 0-vergleich-<name>.mp3."""
import json, pathlib, subprocess, sys, urllib.request
sys.path.insert(0, str(pathlib.Path(sys.argv[1]).resolve()))
from narration import api_key
out = pathlib.Path(sys.argv[1]) / "stimmproben"; out.mkdir(exist_ok=True)
name, text, parts = sys.argv[2], sys.argv[3], []
for i, v in enumerate(sys.argv[4:], 1):
    vid, vn = v.split(":")
    body = json.dumps({"text": text, "model_id": "eleven_v3", "voice_settings": {"stability": .5, "similarity_boost": .75, "use_speaker_boost": True}}).encode()
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{vid}?output_format=mp3_44100_128", data=body, headers={"Content-Type": "application/json", "xi-api-key": api_key()})
    p = out / f"{i}-{name}-{vn.lower()}.mp3"; p.write_bytes(urllib.request.urlopen(req, timeout=120).read()); parts.append(p)
args = sum([["-i", str(p)] for p in parts], []) + ["-f", "lavfi", "-t", "1.2", "-i", "anullsrc=r=44100:cl=mono"]
n = len(parts); flt = "".join(f"[{i}:a]aformat=sample_rates=44100:channel_layouts=mono[a{i}];" for i in range(n)) + "".join(f"[a{i}][{n}:a]" for i in range(n)) + f"concat=n={2*n}:v=0:a=1[o]"
subprocess.run(["ffmpeg", "-v", "error", "-y", *args, "-filter_complex", flt, "-map", "[o]", str(out / f"0-vergleich-{name}.mp3")], check=True)
print("ok", name)
