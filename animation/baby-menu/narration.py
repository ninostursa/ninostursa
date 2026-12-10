"""Erzähltext für "Patent Future – File 006: The Baby Menu".

Stimmen (ElevenLabs), Modell eleven_v3 mit Gefühls-Tags ([curious], [softly] …):
  N = Erzähler – Jarnathan (feste Kanalstimme)
  L = Lena     – Stimme nach Ninos Wahl aus den Stimmproben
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
    "L": ("cgSgspJ2msm6clMCkdW9", {"stability": .5, "similarity_boost": .75, "use_speaker_boost": True}),  # Jessica, Ninos Wahl aus den Stimmproben (06.12.2026)
}


# eleven_v3 kennt keine <break>-Tags: Pausen über "..." und Satzzeichen, Gefühl über [Tags]


# (id, Stimme, Text, Pause danach in s)
LINES = [
    ("s01", "N", "[softly] Meet Lena and Max. They are having a baby. [dramatic pause] And they get to choose which one.", .6),
    ("s02", "N", "On the screen: ten embryos. Each one with a score. This one, a little taller. This one, a lower risk of diabetes. [whispers] And this one... a few IQ points smarter.", .5),
    ("s03", "L", "[nervously] So... we just pick one?", .9),
    ("s04", "N", "[serious] This is not the future. You can buy this today. In America. By the end of this video, you will know if it really works. [mysterious] And one tiny mistake on this list changes everything. [softly] We will get to that.", .6),
    ("s05", "N", "This is Patent Future... File number six... [dramatic] The Baby Menu.", 1.0),
    ("s06", "N", "[calmly] Here is how it works. With IVF, doctors make several embryos in the lab. They take a few cells from each one... and read the DNA.", .7),
    ("s07", "N", "For decades, that was used for one thing: finding serious diseases. [impressed] That has helped many families.", .7),
    ("s08", "N", "But now, companies go further. In New York, a startup called Nucleus put ads in the subway in 2025. [slowly] Have your best baby. They predict height, eye colour... and intelligence.", .7),
    ("s09", "N", "Another company, Herasight, ranks embryos by predicted IQ. [amused] The price? Up to fifty thousand dollars.", .8),
    ("s10", "N", "So does it work? [serious] Here is the catch.", .6),
    ("s11", "N", "In 2019, researchers in Israel and the U.S. tested the idea. Their answer: picking the top embryo gives you, on average... about two and a half IQ points. And about two and a half centimetres.", .7),
    ("s12", "N", "[softly] Most of who we become... is not in a score. It is food, school, friends, luck. And love.", .8),
    ("s13", "N", "In 2025, the American Society for Reproductive Medicine said: this is not proven. And in 2026, an advertising watchdog told Nucleus to stop saying it can find the smartest embryo. [dryly] The company wants to appeal.", .9),
    ("s14", "N", "[lighter] Back to Lena and Max. At the clinic, the doctor reads the list... like a waiter.", .5),
    ("s15", "N", "[amused] Today's special: embryo number four. Tall... with a hint of math.", .7),
    ("s16", "L", "[quietly] Honestly? We just want a healthy baby.", .9),
    ("s17", "N", "Here is the big question: who gets it? If only the rich can pay for it... some children start life with a score. And others start with a price tag they could not afford. In Germany and Britain, choosing embryos for traits like this is not allowed. [softly] In America, it is.", .9),
    ("s18", "N", "Our verdict. Checking embryos for serious diseases? Already real medicine. Picking a smarter or taller child? [firmly] It is for sale... but the effect is small, and not proven. [softly] That is our own estimate.", .7),
    ("s19", "N", "[warmly] Lena and Max chose number nine. The top pick. They put the list on the fridge.", .6),
    ("s20", "N", "Which brings us back to that tiny mistake. [curious] Remember the list?", .5),
    ("s21", "N", "[mischievously] Lena was holding it upside down. [dramatic pause] It was not a nine. It was a six.", 2.2),
    ("s22", "N", "And Noah? Sixteen years later... average height, average grades. [warmly] And the happiest kid on the street. They would not change a thing.", 1.6),
    ("s23", "N", "Patent status: pending. [curious] Would you pick your baby from a list? Tell us in the comments.", .5),
    ("s24", "N", "Next time: [softly] would you talk to your mother again... after she died? Subscribe, so you do not miss it.", 1.5),
]

CHAPTERS = {"s01": "Lena and Max", "s06": "Already here", "s10": "The catch", "s14": "Life with the menu",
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
