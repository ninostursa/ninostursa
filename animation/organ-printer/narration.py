"""Erzähltext für "Patent Future – File 009: The Organ Printer".

Stimmen (ElevenLabs), Modell eleven_v3 mit Gefühls-Tags. N = Erzähler Jarnathan (feste Kanalstimme), weitere siehe VOICES.
Aufruf:  python narration.py   → audio/<id>.mp3 + timeline.json
         python narration.py s07  → nur diesen Clip neu sprechen
"""
import json, pathlib, subprocess, urllib.request, sys

HERE = pathlib.Path(__file__).parent
AUDIO = HERE / "audio"
AUDIO.mkdir(exist_ok=True)

MODEL = "eleven_v3"
VOICES = {
    "N": ("c6SfcYrb2t09NHXiT80T", {"stability": .5, "similarity_boost": .8, "use_speaker_boost": True}),
    "S": ("CwhRBWXzGAHq8TQ4Fs17", {"stability": .5, "similarity_boost": .75, "use_speaker_boost": True}),  # Sam: Roger
}


# eleven_v3 kennt keine <break>-Tags: Pausen über "..." und Satzzeichen, Gefühl über [Tags]


# (id, Stimme, Text, Pause danach in s)
LINES = [
    ("s01", "N", "[softly] This is Sam. His heart is tired. [dramatic pause] And he is waiting for a new one.", 0.6),
    ("s02", "N", "He carries a little pager. When it beeps, a donor heart is ready. He has carried it for two years.", 0.5),
    ("s03", "S", "[tired] Still nothing. [sighs] Every morning... still nothing.", 1.0),
    ("s04", "N", "[hopeful] But what if Sam didn't have to wait? What if doctors could print him a new heart... from his own cells? By the end of this video, you will know how close we are. [mysterious] And that little pager still has one job left. [softly] We will get to that.", 0.6),
    ("s05", "N", "This is Patent Future... File number nine... [dramatic] The Organ Printer.", 1.0),
    ("s06", "N", "[serious] Here is why it matters. In the U.S. alone, more than one hundred thousand people are waiting for an organ. Every day, about thirteen of them die waiting.", 0.7),
    ("s07", "N", "A bioprinter works like a 3D printer. But instead of plastic... it prints with living cells. Layer by layer.", 0.7),
    ("s08", "N", "In 2019, scientists at Tel Aviv University printed a tiny heart from a patient's own cells. [impressed] It had chambers and blood vessels. It was the size of a rabbit's heart.", 0.7),
    ("s09", "N", "In 2022, a young woman in the U.S. got a printed ear, made from her own cartilage cells. [impressed] The first of its kind, in a human trial.", 0.8),
    ("s10", "N", "So why can't Sam get a printed heart today? [serious] Here is the catch.", 0.6),
    ("s11", "N", "A heart is not just a shape. It needs countless tiny blood vessels, thinner than a hair. Without them, the cells inside starve. [softly] Nobody can print that well enough... yet.", 0.7),
    ("s12", "N", "And the cells must beat together, like an orchestra. The little printed heart in Tel Aviv could contract... but it could not pump.", 0.7),
    ("s13", "N", "[hopeful] But the money is coming. In January 2026, the U.S. health research agency ARPA-H picked teams to print livers and kidneys. One team hopes to test a printed liver in people within five years.", 0.9),
    ("s14", "N", "[lighter] So let's jump ahead. Sam, a few years from now. At the hospital, a printer hums.", 0.5),
    ("s15", "N", "[amused] The doctor checks the screen. Ninety-nine percent... and a warning: low ink.", 0.6),
    ("s16", "S", "[nervously] Please... tell me you have more ink.", 0.9),
    ("s17", "N", "Here is the big question: who gets it first? If every organ is printed to order, the waiting list could disappear. But if it costs a fortune... the line just moves somewhere else.", 0.9),
    ("s18", "N", "Our verdict. Printed ears and small tissues? Already in human trials. A whole printed heart? [firmly] Probably more than ten years away. But the research is real... and moving fast. [softly] That is our own estimate.", 0.7),
    ("s19", "N", "Which brings us back to that little pager. [curious] Remember?", 0.5),
    ("s20", "N", "[mischievously] The new heart is in. Sam feels great. And then... [dramatic pause] beep. A donor heart is ready.", 0.6),
    ("s21", "S", "[warmly] I'm good, thanks. Give it to the next person on the list.", 1.6),
    ("s22", "N", "[warmly] And that is the real dream of the organ printer. Not just one new heart... but a waiting list that finally gets shorter.", 1.0),
    ("s23", "N", "Patent status: pending. [curious] Would you trust a printed heart? Tell us in the comments.", 0.5),
    ("s24", "N", "Next time: what if you could finally understand your dog? Subscribe, so you do not miss it.", 1.5),
]

CHAPTERS = {"s01": "Sam", "s06": "Already here", "s10": "The catch", "s14": "Life with a printed heart", "s17": "Who gets it?", "s18": "Verdict"}

LEAD_IN = 1.2


def api_key():
    """Schlüssel aus Umgebungsvariable oder .env (Ordner oder Elternordner)."""
    import os
    if os.environ.get("ELEVENLABS_API_KEY"):
        return os.environ["ELEVENLABS_API_KEY"]
    for d in [HERE, *HERE.parents]:
        f = d / ".env"
        if f.exists():
            for line in f.read_text(encoding="utf-8").splitlines():
                if line.strip().startswith("ELEVENLABS_API_KEY="):
                    return line.split("=", 1)[1].strip().strip('"')
    return "proxy-injected"


def tts(cid, voice, text):
    out = AUDIO / f"{cid}.mp3"
    if out.exists() and "--force" not in sys.argv and cid not in sys.argv:
        return out
    vid, settings = VOICES[voice]
    if vid is None:
        print("übersprungen (Stimme fehlt):", cid)
        return None
    body = json.dumps({"text": text, "model_id": MODEL, "voice_settings": settings}).encode()
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{vid}?output_format=mp3_44100_128",
                                 data=body, headers={"Content-Type": "application/json", "xi-api-key": api_key()})
    with urllib.request.urlopen(req, timeout=120) as r:
        out.write_bytes(r.read())
    print("TTS", cid)
    return out


def duration(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)]).decode())


if __name__ == "__main__":
    t = LEAD_IN
    tl = []
    for cid, voice, text, gap in LINES:
        p = tts(cid, voice, text)
        if p is None:
            continue
        d = duration(p)
        tl.append({"id": cid, "voice": voice, "start": round(t, 3), "end": round(t + d, 3), "text": text})
        t += d + gap
    (HERE / "timeline.json").write_text(json.dumps({"duration": round(t, 2), "clips": tl, "chapters": CHAPTERS}, indent=1), encoding="utf-8")
    print(f"Gesamtlänge: {t:.1f} s ({int(t // 60)}:{int(t % 60):02d})")
