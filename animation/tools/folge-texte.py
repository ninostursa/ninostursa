"""Schreibt SKRIPT.md, upload-text.txt und short-upload-text.txt einer Folge aus spec.json, timeline.json und meta.json.
Aufruf: python tools/folge-texte.py <animationsordner> <patent-future-ordner>"""
import json, pathlib, sys
src, dst = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
spec = json.loads((src / "spec.json").read_text(encoding="utf-8"))
meta = json.loads((src / "meta.json").read_text(encoding="utf-8"))
tl = json.loads((src / "timeline.json").read_text(encoding="utf-8"))
start = {c["id"]: c["start"] for c in tl["clips"]}
dur = tl["duration"]; mmss = lambda s: f"{int(s // 60)}:{int(s % 60):02d}"
F, T = spec["file"], spec["title"]
names = {"N": "Erzähler (Jarnathan)", **{k: f'{spec["labels"][k].title()} ({v[1].split(": ")[-1]})' for k, v in spec["voices"].items()}}

md = [f"# File {F} · {T}", "",
      f"**Stand:** fertig produziert (Video {mmss(dur)}, Short ca. {meta['short_len']} s). Stimmen: " + ", ".join(f"{k} = {v}" for k, v in names.items()) +
      f". Der vertonte Text mit Gefühls-Tags steht in `animation/{src.name}/narration.py`; Stimmproben im Ordner `stimmproben/`.", "",
      f"**Titel (Hauptvorschlag):** {meta['titles'][0]}", f"**Alternativ:** {meta['titles'][1]}",
      f"**Thumbnail:** {meta['thumb_desc']}", "", f"**Neue Figuren:** {meta['figures']}",
      f"**Roter Faden (Objekt in der Ecke):** {meta['thread']}", f"**Auflösung:** {meta['payoff']}", f"**Gag:** {meta['gag']}", "",
      "| # | Stimme | Text | Bild |", "|---|---|---|---|"]
for (i, v, txt, _), pic in zip(spec["lines"], meta["pictures"]):
    md.append(f"| {i} | {v} | {txt} | {pic} |")
md += ["", "## Quellen (für die Beschreibung)"] + [f"- {q}" for q in meta["sources"]] + ["- Das Urteil ist unsere eigene Einschätzung.", "",
       f"## Short (9:16, ca. {meta['short_len']} s)", meta["short_desc"], ""]
(dst / "SKRIPT.md").write_text("\n".join(md), encoding="utf-8")

chap = "\n".join(f"{mmss(0 if k == 's01' else start[k])} {v}" for k, v in spec["chapters"].items())
up = f"""PATENT FUTURE · FILE {F} · {T.upper()}
{'=' * (len(T) + 25)}

TITEL (einen auswählen)
-----------------------
1. {meta['titles'][0]}      ← Empfehlung
2. {meta['titles'][1]}
3. {meta['titles'][2]}

Tipp: In YouTube Studio „Titel testen“ mit 1 und 2 starten.


BESCHREIBUNG
------------
{meta['description']}

Chapters
{chap}

Sources
""" + "\n".join("• " + q for q in meta["sources_en"]) + f"""
The verdict at the end is our own estimate.

This video explores real technology and its possible future. {meta['disclaimer']}

{meta['question']} Tell us in the comments.

{meta['hashtags']}


TAGS
----
{meta['tags']}


ANGEPINNTER KOMMENTAR
---------------------
{meta['pinned']}


EINSTELLUNGEN BEIM HOCHLADEN
----------------------------
• Kategorie: Wissenschaft & Technik · Nicht speziell für Kinder · Sprache: Englisch
• Veränderte oder synthetische Inhalte: Ja (KI-Stimmen)
• Untertitel: subtitles_en.srt hochladen („Mit Zeitangabe“)
• Thumbnail: thumbnail.png
• Playlist: Patent Future Files · Endbildschirm: letzte 10 Sekunden
• Video-Dateiname vor dem Hochladen: {spec['video']}
"""
(dst / "upload-text.txt").write_text(up, encoding="utf-8")
sh = f"""PATENT FUTURE · FILE {F} · SHORT
================================
Datei: short.mp4 (1080x1920, ca. {meta['short_len']} s)

TITEL
-----
{meta['short_title']}


BESCHREIBUNG
------------
{meta['short_text']}

Full story: File {F} · {T} (link above the title)

{meta['short_hashtags']}


ANGEPINNTER KOMMENTAR
---------------------
{meta['question']} {meta['emoji']}


EINSTELLUNGEN BEIM HOCHLADEN
----------------------------
• Titelbild: short-thumbnail.png (9:16) hochladen, falls YouTube das anbietet; sonst ein Bild aus dem Short wählen
• Ähnliches Video: File {F} auswählen
• Nicht speziell für Kinder · Veränderte oder synthetische Inhalte: Ja
• Playlist: Patent Future Files
• Untertitel (optional, der Text ist schon im Bild): short_subtitles_en.srt hochladen, „Mit Zeitangabe“
"""
(dst / "short-upload-text.txt").write_text(sh, encoding="utf-8")
print("Texte geschrieben:", dst)
