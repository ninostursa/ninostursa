"""Erzähltext für "Patent Future – File 003: The Sleep Switch".

Stimmen (ElevenLabs):
  N = Erzähler – Jarnathan (feste Kanalstimme), Modell eleven_v3 mit Gefühls-Tags ([curious], [softly] …)
  M = Maya     – Laura (Enthusiast, Quirky), ebenfalls eleven_v3
  Ninos Wahl (02.12.2026): langsamer und mit Gefühl statt eleven_multilingual_v2 mit Tempo 1,1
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
    "M": ("FGY2WhTYpPnrIDTdsKH5", {"stability": .5, "similarity_boost": .75, "use_speaker_boost": True}),
}


# eleven_v3 kennt keine <break>-Tags: Pausen über "..." und Satzzeichen, Gefühl über [Tags]


# (id, Stimme, Text, Pause danach in s)
LINES = [
    ("s01", "N", "Meet Maya. [curious] Last night... Maya switched off sleep. [dramatic pause] Forever.", .6),
    ("s02", "N", "[excited] Night one: she cleans the whole flat. Night two: she learns Spanish. [slowly] Night three...", .4),
    ("s03", "M", "[sighs] I'm... bored.", .9),
    ("s04", "N", "By the end of this video, you will know if a sleep switch could ever be real. [mysterious] And someone in Maya's flat... hates it. [softly] We will get to that.", .6),
    ("s05", "N", "This is Patent Future... File number three... [dramatic] The Sleep Switch.", 1.0),
    ("s06", "N", "[serious] Here is what is at stake. If you live to eighty, you will spend about twenty-six years... [softly] asleep.", .7),
    ("s07", "N", "[warmly] Some people already get a few of those years back. In 2009, scientists in San Francisco found a mother and daughter who sleep only six hours a night... and feel great.", .4),
    ("s08", "N", "The reason? One tiny change, in a single gene, called DEC2. [amused] Give mice the same change... and they sleep less too.", .7),
    ("s09", "N", "Then came a spray. In 2007, researchers in North Carolina kept monkeys awake all night... and gave them a brain chemical called orexin. Through the nose.", .4),
    ("s10", "N", "[impressed] The tired monkeys did their tests almost as well as rested ones.", .8),
    ("s11", "N", "So why not just switch sleep off? [serious] Here is the catch.", .6),
    ("s12", "N", "In 2013, scientists in Rochester discovered that your brain cleans itself at night. While you sleep, fluid flushes out the waste of the day.", .4),
    ("s13", "N", "Including proteins linked to Alzheimer's. [ominous] Stay awake... and the trash piles up.", .8),
    ("s14", "N", "The record without sleep? Randy Gardner. Seventeen years old. San Diego, 1964. [dramatic pause] Eleven days.", .5),
    ("s15", "N", "By the end, he could barely finish a sentence. [softly] And rats kept awake for weeks... did not survive at all.", .9),
    ("s16", "N", "[lighter] Back to Maya. Three a.m. The whole city is asleep. So every night, she goes to the only place still open.", .5),
    ("s17", "N", "[amused] Week two. The night cashier knows her by name.", .5),
    ("s18", "M", "[cheerful] Same as yesterday, please!", .9),
    ("s19", "N", "[curious] Dolphins have a smarter trick. They sleep with one half of the brain... while the other half keeps watch.", .5),
    ("s20", "N", "Maybe that is the real future. Not no sleep... [warmly] Better sleep, in less time.", .9),
    ("s21", "N", "Our verdict. Sleeping an hour or two less, with genes or medicine? Maybe in twenty or thirty years. Never sleeping at all? [firmly] Probably never. Your brain needs the night shift. [softly] That is our own estimate.", .6),
    ("s22", "N", "[excited] And if it works? Cities that never sleep. Eight extra hours, every single day. [sarcastic] Your boss would love that.", .7),
    ("s23", "N", "Which brings us back to the one who hates the switch. [curious] Remember the empty basket?", .5),
    ("s24", "N", "Cats sleep up to sixteen hours a day. [warmly] And for three years, Maya was the warmest bed in the flat.", .7),
    ("s25", "N", "[mischievously] Tonight... the cat found the switch.", 2.6),
    ("s26", "N", "Patent status: pending. [curious] What would you do with eight extra hours? Tell us in the comments.", .5),
    ("s27", "N", "Next time: what if you could delete one memory... forever? Subscribe, so you do not miss it.", 1.5),
]

CHAPTERS = {"s01": "Maya's first night", "s06": "Already here", "s11": "The catch", "s16": "3 a.m.",
            "s19": "Better sleep", "s21": "Verdict"}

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
