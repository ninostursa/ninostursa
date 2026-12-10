"""Erzähltext für "Patent Future – File 004: The Memory Eraser".

Stimmen (ElevenLabs), Modell eleven_v3 mit Gefühls-Tags ([curious], [softly] …):
  N = Erzähler – Jarnathan (feste Kanalstimme)
  T = Theo     – Stimme nach Ninos Wahl aus den Stimmproben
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
    "T": ("bIHbv24MWmeRgasZH58o", {"stability": .5, "similarity_boost": .75, "use_speaker_boost": True}),  # Will, Ninos Wahl aus den Stimmproben (02.12.2026)
}


# eleven_v3 kennt keine <break>-Tags: Pausen über "..." und Satzzeichen, Gefühl über [Tags]


# (id, Stimme, Text, Pause danach in s)
LINES = [
    ("s01", "N", "[curious] Meet Theo. Ten years ago... Theo sang at his best friend's wedding.", .5),
    ("s02", "N", "[dramatic pause] Badly. So badly... the band stopped playing.", .8),
    ("s03", "N", "[softly] Every night, before he falls asleep, he remembers it. Today... Theo deletes it. Forever.", .5),
    ("s04", "T", "[nervously] Okay... delete.", .9),
    ("s05", "N", "By the end of this video, you will know if a memory eraser could ever be real. [mysterious] And there is a note on Theo's fridge... in his own handwriting. He does not remember writing it. [softly] We will get to that.", .6),
    ("s06", "N", "This is Patent Future... File number four... [dramatic] The Memory Eraser.", 1.0),
    ("s07", "N", "[serious] Here is the thing. Scientists have already done it. [dramatic pause] In mice.", .6),
    ("s08", "N", "In 2009, researchers in Toronto taught mice to fear a sound. Then they found the few brain cells that held that fear... and removed them. [impressed] The fear was gone.", .7),
    ("s09", "N", "In 2012, a team at MIT went the other way. With a flash of light, they switched a fear memory back on. [amused] The mouse froze... in a completely safe box.", .7),
    ("s10", "N", "And people? In 2009, scientists in Amsterdam taught people to fear pictures of spiders. Then they made them remember... after a pill called propranolol, a heart medicine. [warmly] The next day, the fear was much weaker. They still knew the spider. It just did not scare them anymore.", .8),
    ("s11", "N", "So why not just delete the bad stuff? [serious] Here is the catch.", .6),
    ("s12", "N", "In 2000, researchers in New York found out: every time you remember something, your brain opens the file... and saves it again. A little different each time.", .5),
    ("s13", "N", "And memories are not alone. They hang together, like a web. [ominous] Pull out one... and you might lose what it taught you.", .8),
    ("s14", "N", "[lighter] Back to Theo. Week two. Everyone at work has seen the wedding video.", .4),
    ("s15", "N", "[amused] People hum when he walks by. Theo has no idea why.", .5),
    ("s16", "T", "[confused] Why is everyone... humming?", .7),
    ("s17", "N", "You can delete a memory from your head... [dramatic pause] not from the internet.", .9),
    ("s18", "N", "Maybe the real future is not deleting at all. [warmly] Take the pain out... and keep the lesson.", .9),
    ("s19", "N", "Our verdict. Making a bad memory hurt less, with a pill? Already in studies today. Deleting one exact memory in a human? [firmly] Maybe in thirty or forty years... if ever. [softly] That is our own estimate.", .6),
    ("s20", "N", "[excited] And if it works? Heartbreak, deleted. Fear of flying, deleted. And every embarrassing story your parents love to tell? [mischievously] They would never delete those.", .7),
    ("s21", "N", "Which brings us back to the note on Theo's fridge.", .4),
    ("s22", "N", "Before he pressed delete, Theo wrote himself one last warning. It says... [dramatic pause] Never. Sing. Again.", .7),
    ("s23", "N", "[mischievously] Tonight... his sister gets married. And Theo just found the microphone.", 2.6),
    ("s24", "N", "Patent status: pending. [curious] Which memory would you delete? Or would you keep them all? Tell us in the comments.", .5),
    ("s25", "N", "Next time: could you live to a hundred and fifty? Subscribe, so you do not miss it.", 1.5),
]

CHAPTERS = {"s01": "Theo's worst night", "s07": "Already here", "s11": "The catch", "s14": "The internet",
            "s18": "Softer memories", "s19": "Verdict"}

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
        d = duration(p)
        tl.append({"id": cid, "voice": voice, "start": round(t, 3), "end": round(t + d, 3), "text": text})
        t += d + gap
    (HERE / "timeline.json").write_text(json.dumps({"duration": round(t, 2), "clips": tl, "chapters": CHAPTERS}, indent=1), encoding="utf-8")
    print(f"Gesamtlänge: {t:.1f} s ({int(t // 60)}:{int(t % 60):02d})")
