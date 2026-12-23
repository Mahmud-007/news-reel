"""Splits one recorded narration into the script's sentences at its pauses. Called by gemini.ts.

Reads a JSON job on stdin: {source, wav, parts} where a part is
{"mark": name}, {"text": sentence} or {"pause": ms}. Rebuilds the narration
with the script's own pauses and prints word timings as JSON.
"""
import json
import re
import sys
import wave

import numpy as np

STEP = 0.01
MIN_PAUSE = 0.1
TARGET_RMS = 10 ** (-14 / 20)


def letter_weights(tokens):
    """Relative length of each word by its letters (vowel signs count half), plus room for a comma pause."""
    return [
        sum(0.5 if re.match(r"[\u0981-\u0983\u09be-\u09cd]", ch) else 1 for ch in t)
        + 1
        + (3 if re.search(r"[,;—]$", t) else 0)
        for t in tokens
    ]


def trim(sound, rate):
    """Drops silence around a sentence, so pauses come only from the script."""
    loud = np.flatnonzero(np.abs(sound) > 0.01)
    if len(loud) == 0:
        return sound
    edge = int(0.03 * rate)
    return sound[max(0, loud[0] - edge) : loud[-1] + edge]


def level(mix):
    """Sets speech loudness. The limiter leaves normal speech alone and rounds off peaks above 0.7."""
    spoken = mix[np.abs(mix) > 0.01]
    mix = mix * TARGET_RMS / np.sqrt((spoken**2).mean())
    over = np.abs(mix) > 0.7
    mix[over] = np.sign(mix[over]) * (0.7 + 0.25 * np.tanh((np.abs(mix[over]) - 0.7) / 0.25))
    return mix


def assemble(parts, speak, rate, path):
    """`speak(text)` returns a sentence's samples. Word times are estimated within each sentence."""
    audio, words, marks, position = [], [], [], 0
    ms = lambda samples: round(samples * 1000 / rate)
    for part in parts:
        if "mark" in part:
            marks.append({"mark": part["mark"], "ms": ms(position)})
            continue
        if "pause" in part:
            sound = np.zeros(int(part["pause"] * rate / 1000))
        else:
            sound = trim(speak(part["text"]), rate)
            tokens = part["text"].split()
            share = np.cumsum([0, *letter_weights(tokens)])
            edges = position + share / share[-1] * len(sound)
            words += [{"text": t, "startMs": ms(edges[i]), "endMs": ms(edges[i + 1])} for i, t in enumerate(tokens)]
        audio.append(sound)
        position += len(sound)
    with wave.open(path, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes((level(np.concatenate(audio)) * 32767).astype("<i2").tobytes())
    return {"words": words, "bookmarks": marks, "durationMs": ms(position)}


def find_pauses(sound, rate):
    """Middle (seconds) and length of every pause between the first and last word."""
    hop, size = int(STEP * rate), int(2 * STEP * rate)
    energy = np.sqrt([(sound[i : i + size] ** 2).mean() for i in range(0, len(sound) - size, hop)])
    quiet = energy < 0.1 * np.percentile(energy, 95) + 0.002
    edges = np.flatnonzero(np.diff(np.concatenate([[0], quiet.astype(int), [0]])))
    runs = [(a, b) for a, b in edges.reshape(-1, 2) if a > 0 and b < len(quiet)]
    return [((a + b) / 2 * STEP, (b - a) * STEP) for a, b in runs if (b - a) * STEP >= MIN_PAUSE]


def choose_cuts(pauses, total, expected):
    """Picks one pause after each sentence but the last, so sentence lengths best match `expected`.

    Longer pauses are preferred, because a comma pause is usually shorter than a full stop.
    """
    need = len(expected) - 1
    if len(pauses) < need:
        raise SystemExit(f"Found {len(pauses)} pauses for {need + 1} sentences; generate the narration again")
    fit = lambda seconds, want: (seconds - want) ** 2 / want
    best = {-1: (0.0, [])}
    for k in range(need):
        step = {}
        for i, (at, length) in enumerate(pauses):
            options = [
                (cost + fit(at - (pauses[j][0] if j >= 0 else 0), expected[k]) - length, path + [i])
                for j, (cost, path) in best.items()
                if j < i
            ]
            if options:
                step[i] = min(options)
        best = step
    last = min((cost + fit(total - pauses[i][0], expected[-1]), path) for i, (cost, path) in best.items()) if need else (0, [])
    return [pauses[i][0] for i in last[1]]


if __name__ == "__main__":
    job = json.loads(sys.stdin.buffer.read().decode("utf-8"))
    with wave.open(job["source"]) as w:
        rate = w.getframerate()
        sound = np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, w.getnchannels()).mean(axis=1) / 32768
    sentences = [p["text"] for p in job["parts"] if "text" in p]
    size = np.array([sum(letter_weights(s.split())) for s in sentences])
    total = len(sound) / rate
    cuts = [0, *choose_cuts(find_pauses(sound, rate), total, size / size.sum() * total), total]
    pieces = iter([sound[int(a * rate) : int(b * rate)] for a, b in zip(cuts, cuts[1:])])
    print(json.dumps(assemble(job["parts"], lambda _text: next(pieces), rate, job["wav"])))
