"""Legt den Ordner einer neuen Folge an (ab File 007).
Aufruf:  python tools/neue-folge.py <ordner> <spec.json>
spec.json: {"file": "007", "title": "The Ghost App", "video": "ghost-app.mp4",
            "voices": {"S": ["<voice_id>", "Name"]}, "labels": {"S": "SOPHIE"},
            "lines": [["s01", "N", "Text", 0.5], ...], "chapters": {"s01": "Sophie", ...}}
Kopiert lib.js, render.js, mix.py, make_srt.py aus baby-menu, legt common.js und scene.html an und schreibt narration.py."""
import json, pathlib, re, shutil, sys

ANIM = pathlib.Path(__file__).resolve().parent.parent
SRC = ANIM / "baby-menu"
folder, spec_path = sys.argv[1], sys.argv[2]
spec = json.loads(pathlib.Path(spec_path).read_text(encoding="utf-8"))
dst = ANIM / folder
(dst / "audio").mkdir(parents=True, exist_ok=True)
(dst / "stimmproben").mkdir(exist_ok=True)

for f in ["lib.js", "mix.py", "preview_audio.py"]:
    shutil.copy(SRC / f, dst / f)
shutil.copy(ANIM / "tools" / "common.js", dst / "common.js")
r = (SRC / "render.js").read_text(encoding="utf-8").replace("baby-menu.mp4", spec["video"])
(dst / "render.js").write_text(r, encoding="utf-8")
srt = (SRC / "make_srt.py").read_text(encoding="utf-8")
srt = srt.replace('{"L": "LENA: "}', json.dumps({k: v + ": " for k, v in spec["labels"].items()}))
(dst / "make_srt.py").write_text(srt, encoding="utf-8")
html = (SRC / "scene.html").read_text(encoding="utf-8").replace('<script src="lib.js"></script>', '<script src="lib.js"></script>\n<script src="common.js"></script>')
(dst / "scene.html").write_text(html, encoding="utf-8")

n = (SRC / "narration.py").read_text(encoding="utf-8")
n = re.sub(r'^""".*?"""', f'"""Erzähltext für "Patent Future – File {spec["file"]}: {spec["title"]}".\n\nStimmen (ElevenLabs), Modell eleven_v3 mit Gefühls-Tags. N = Erzähler Jarnathan (feste Kanalstimme), weitere siehe VOICES.\nAufruf:  python narration.py   → audio/<id>.mp3 + timeline.json\n         python narration.py s07  → nur diesen Clip neu sprechen\n"""', n, flags=re.S)
voices = '    "N": ("c6SfcYrb2t09NHXiT80T", {"stability": .5, "similarity_boost": .8, "use_speaker_boost": True}),\n'
for k, (vid, name) in spec["voices"].items():
    voices += f'    "{k}": ("{vid}", {{"stability": .5, "similarity_boost": .75, "use_speaker_boost": True}}),  # {name}\n'
n = re.sub(r'VOICES = \{\n.*?\n\}', 'VOICES = {\n' + voices.rstrip('\n') + '\n}', n, flags=re.S)
lines = "LINES = [\n" + "".join(f'    ({json.dumps(i)}, {json.dumps(v)}, {json.dumps(t, ensure_ascii=False)}, {g}),\n' for i, v, t, g in spec["lines"]) + "]\n\nCHAPTERS = " + json.dumps(spec["chapters"], ensure_ascii=False) + "\n\n"
a, b = n.index("LINES = ["), n.index("LEAD_IN")
n = n[:a] + lines + n[b:]
(dst / "narration.py").write_text(n, encoding="utf-8")
print("angelegt:", dst)
