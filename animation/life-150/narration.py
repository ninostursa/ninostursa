"""Erzähltext für "Patent Future – File 005: The 150-Year Life".

Stimmen (ElevenLabs), Modell eleven_v3 mit Gefühls-Tags ([curious], [softly] …):
  N = Erzähler – Jarnathan (feste Kanalstimme)
  R = Rosa     – Stimme nach Ninos Wahl aus den Stimmproben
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
    "R": ("ThT5KcBeYPX3keUQqHPh", {"stability": .5, "similarity_boost": .75, "use_speaker_boost": True}),  # Dorothy, Ninos Wahl aus den Stimmproben (02.12.2026)
}


# eleven_v3 kennt keine <break>-Tags: Pausen über "..." und Satzzeichen, Gefühl über [Tags]


# (id, Stimme, Text, Pause danach in s)
LINES = [
    ("s01", "N", "[warmly] Meet Rosa. Today is her birthday. [dramatic pause] Her one hundred and fiftieth.", .5),
    ("s02", "N", "She still goes jogging. She still has all her own teeth. And this morning... she beat her great-grandson at tennis.", .5),
    ("s03", "R", "[cheerfully] Again!", .9),
    ("s04", "N", "By the end of this video, you will know if you could live to a hundred and fifty. [mysterious] And one guest at this party is very, very nervous. [softly] We will get to that.", .6),
    ("s05", "N", "This is Patent Future... File number five... [dramatic] The 150-Year Life.", 1.0),
    ("s06", "N", "[serious] Here is the record so far. Jeanne Calment, from France. She lived to one hundred and twenty-two. Nobody has beaten that since 1997.", .7),
    ("s07", "N", "But scientists are working on it. In 2006, Shinya Yamanaka in Japan found four factors that can turn an old cell back into a young one. [impressed] He won the Nobel Prize for it.", .7),
    ("s08", "N", "In 2016, researchers at the Salk Institute in California switched those factors on in mice that age too fast. Just a little, now and then. [amused] The mice lived about thirty percent longer.", .7),
    ("s09", "N", "And there is a clock for it. In 2013, Steve Horvath in Los Angeles built a test that reads your real age... from your DNA. [curious] Some bodies are years younger than their birthday says.", .8),
    ("s10", "N", "So why aren't we all getting younger yet? [serious] Here is the catch.", .6),
    ("s11", "N", "Switch those factors on for too long... and the mice grew tumors. [softly] Turning back the clock is a very fine line.", .6),
    ("s12", "N", "And in 2021, a study of blood tests from hundreds of thousands of people found a hard limit. Somewhere between one hundred and twenty... and one hundred and fifty years, the body can no longer recover. [softly] From anything.", .9),
    ("s13", "N", "[lighter] Back to Rosa. She retired at sixty-five... eighty-five years ago.", .5),
    ("s14", "N", "[amused] Every single year, the pension office sends her the same letter.", .5),
    ("s15", "R", "[sighs] Yes. I am still alive.", .7),
    ("s16", "N", "And her wedding vow? Till death do us part. That was a hundred and twenty years ago. [amused] They are still arguing about the dishes.", .9),
    ("s17", "N", "Here is the big question: who gets it first? If it costs a fortune... only the rich live to a hundred and fifty. And if everyone does... where do we all live?", .9),
    ("s18", "N", "Our verdict. Living a few healthy years longer? Already happening, with better medicine. Living to a hundred and fifty? [firmly] Probably not this century. [softly] That is our own estimate.", .6),
    ("s19", "N", "[excited] And if it works? Five careers in one life. Meeting your great-great-great-grandchildren. And a birthday cake... with a hundred and fifty candles.", .7),
    ("s20", "N", "Which brings us back to the nervous guest. [curious] Remember the smoke detector?", .5),
    ("s21", "N", "[mischievously] One hundred and fifty candles. [dramatic pause] One very small smoke detector.", 2.4),
    ("s22", "N", "And the firefighter at the door? [warmly] Her great-great-great-grandson.", 2.2),
    ("s23", "N", "Patent status: pending. [curious] What would you do with a hundred and fifty years? Tell us in the comments.", .5),
    ("s24", "N", "Next time: [softly] would you pick your baby... from a list? Subscribe, so you do not miss it.", 1.5),
]

CHAPTERS = {"s01": "Rosa's birthday", "s06": "Already here", "s10": "The catch", "s13": "Life at 150",
            "s17": "Who gets it?", "s18": "Verdict"}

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
