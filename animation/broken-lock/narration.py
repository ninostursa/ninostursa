"""Erzähltext für "Patent Future – File 008: The Broken Lock".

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
    "J": ("iP95p4xoKVk53GoZ742B", {"stability": .5, "similarity_boost": .75, "use_speaker_boost": True}),  # Jonas: Chris
}


# eleven_v3 kennt keine <break>-Tags: Pausen über "..." und Satzzeichen, Gefühl über [Tags]


# (id, Stimme, Text, Pause danach in s)
LINES = [
    ("s01", "N", "[softly] This is Jonas. Every day, he opens about a hundred locks. [dramatic pause] He just never sees them.", 0.6),
    ("s02", "N", "His bank app. His messages. His photos in the cloud. Even his front door. Each one is protected by math. [whispers] Secret math.", 0.5),
    ("s03", "J", "[confused] Wait... my door is math?", 1.0),
    ("s04", "N", "[serious] And this month, something cracked. AI models found weaknesses in some of that math. By the end of this video, you will know if your locks are still safe. [mysterious] And one lock in Jonas's home was never safe at all. [softly] We will get to that.", 0.6),
    ("s05", "N", "This is Patent Future... File number eight... [dramatic] The Broken Lock.", 1.0),
    ("s06", "N", "[calmly] Here is how it works. When you send a message, your phone scrambles it with a key. Only the right key can unscramble it. Guessing that key would take a normal computer... longer than the age of the universe.", 0.7),
    ("s07", "N", "But in 1994, a mathematician named Peter Shor showed that a big enough quantum computer could find some of those keys... fast.", 0.7),
    ("s08", "N", "So in 2024, the U.S. standards agency NIST published new locks. Post-quantum encryption, built to survive quantum computers.", 0.7),
    ("s09", "N", "[serious] And now, a new twist. In December 2026, the NSA urged everyone to switch faster. Because AI models at OpenAI and Anthropic had found weaknesses in some of the cryptography that protects the internet.", 0.8),
    ("s10", "N", "So is everything open now? [serious] Here is the catch.", 0.6),
    ("s11", "N", "[calmly] Not yet. The companies say the weaknesses are no immediate threat to the public. And the new post-quantum locks were not affected.", 0.7),
    ("s12", "N", "But there is a trick called harvest now, decrypt later. Attackers copy locked data today... and wait for the day they can open it. [softly] Your old messages might not stay secret forever.", 0.9),
    ("s13", "N", "[lighter] Back to Jonas. He reads the news. He changes every password. Twice.", 0.5),
    ("s14", "J", "[proudly] Thirty-seven characters. Nobody will ever guess this. [pause] [worried] Including me.", 0.7),
    ("s15", "N", "[amused] He is now locked out of his own email.", 0.9),
    ("s16", "N", "Here is the big question: who finds the cracks first? If AI can find weak spots, so can criminals. Reports say some AI labs paused this research, at the NSA's request. [softly] The race is on: fix the locks... before someone opens them.", 0.9),
    ("s17", "N", "Our verdict. AI finding cracks in old encryption? Already happening. Every lock on the internet broken? [firmly] Not today. The new locks are ready, but switching the whole internet takes years. [softly] That is our own estimate.", 0.7),
    ("s18", "N", "Which brings us back to the one lock that was never safe. [curious] Remember the little book on the shelf?", 0.5),
    ("s19", "N", "[mischievously] Jonas's diary. From when he was twelve. With a tiny golden padlock.", 0.6),
    ("s20", "N", "[amused] His little sister opened it. With a hairpin. In four seconds. [dramatic pause] No AI needed.", 2.0),
    ("s21", "N", "Patent status: pending. [curious] Would you trust a computer with all your secrets? Tell us in the comments.", 0.5),
    ("s22", "N", "Next time: what if doctors could print you a new heart? Subscribe, so you do not miss it.", 1.5),
]

CHAPTERS = {"s01": "Jonas", "s06": "Already here", "s10": "The catch", "s13": "Life with broken locks", "s16": "Who finds them first?", "s17": "Verdict"}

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
