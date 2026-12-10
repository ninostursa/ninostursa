"""Erzähltext für "Patent Future – File 007: The Ghost App".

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
    "S": ("EXAVITQu4vr4xnSDxMaL", {"stability": .5, "similarity_boost": .75, "use_speaker_boost": True}),  # Sophie: Sarah
    "M": ("XrExE9yKIg1WjnnlVkGX", {"stability": .5, "similarity_boost": .75, "use_speaker_boost": True}),  # KI-Mama: Matilda
}


# eleven_v3 kennt keine <break>-Tags: Pausen über "..." und Satzzeichen, Gefühl über [Tags]


# (id, Stimme, Text, Pause danach in s)
LINES = [
    ("s01", "N", "[softly] This is Sophie. Her mother died last year. [dramatic pause] This morning... her phone buzzed.", 0.6),
    ("s02", "M", "[warmly] Good morning, sweetheart. Did you sleep well?", 0.9),
    ("s03", "S", "[whispers] Mom?", 1.0),
    ("s04", "N", "[serious] This is not a ghost. It is an app. It learned her mother's voice, her jokes, her way of saying sweetheart. By the end of this video, you will know if this helps... or hurts. [mysterious] And this app has a little secret. [softly] We will get to that.", 0.6),
    ("s05", "N", "This is Patent Future... File number seven... [dramatic] The Ghost App.", 1.0),
    ("s06", "N", "[calmly] This already exists. In 2020, a TV show in South Korea let a mother meet her daughter again, in virtual reality. Her daughter Nayeon had died at seven. [softly] Millions watched her cry.", 0.7),
    ("s07", "N", "In November 2025, an app called two-way launched. A few minutes of video... and you get an avatar that talks like someone you lost. [dryly] The internet called it a Black Mirror episode.", 0.7),
    ("s08", "N", "And there are more. Companies that turn old messages, voice notes and videos into a chatbot. For a few dollars... or a few thousand.", 0.8),
    ("s09", "N", "So what is the problem? [serious] Here is the catch.", 0.6),
    ("s10", "N", "In 2024, researchers at the University of Cambridge warned: these bots could haunt the living. Messages you cannot stop. A voice that will not let you say goodbye.", 0.7),
    ("s11", "N", "[softly] Grief needs an ending. Some experts fear an app like this makes that ending... harder to reach.", 0.7),
    ("s12", "N", "And who owns your mother's voice? [serious] Most privacy laws protect the living. After death... there is almost nothing.", 0.9),
    ("s13", "N", "[lighter] Back to Sophie. Day three. Mom still asks about the fern on the windowsill.", 0.5),
    ("s14", "M", "[cheerfully] Did you water my fern, sweetheart? Twice a week. Not more!", 0.7),
    ("s15", "N", "[amused] Sophie waters it every single day. The fern is drowning. [softly] She just wants to hear that voice.", 0.9),
    ("s16", "N", "Here is the big question: should this be allowed? The Cambridge team says: ask people before they die. And give families a gentle way to say goodbye. [softly] Maybe even a digital funeral.", 0.9),
    ("s17", "N", "Our verdict. Talking to an AI copy of someone you lost? Already possible, today. Is it good for us? [firmly] Nobody knows yet. For some, a comfort. For others, a trap. [softly] That is our own estimate.", 0.7),
    ("s18", "N", "Which brings us back to the little secret. [curious] Remember the corner of the screen?", 0.5),
    ("s19", "N", "[mischievously] Day seven. The phone buzzes.", 0.7),
    ("s20", "M", "[sweetly] Sweetheart... your free trial has ended. To keep talking to me... please upgrade to Premium.", 2.0),
    ("s21", "N", "[softly] Sophie put the phone down. She found an old voicemail from her mom. A real one. Six seconds long. [warmly] And she watered the fern. Just once.", 1.6),
    ("s22", "N", "Patent status: pending. [curious] Would you talk to someone you lost, one more time? Tell us in the comments.", 0.5),
    ("s23", "N", "Next time: what if AI could open every lock on the internet? Subscribe, so you do not miss it.", 1.5),
]

CHAPTERS = {"s01": "Sophie", "s06": "Already here", "s09": "The catch", "s13": "Life with the app", "s16": "Should it be allowed?", "s17": "Verdict"}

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
