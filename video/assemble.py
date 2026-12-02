"""Assemble the Ankommen demo video from the capture, the narration and the cards.

    python -X utf8 video/assemble.py --work <dir>

<dir> holds capture/ (capture.mjs), vo/<id>.wav (narration lines) and cards/ (cards.mjs).
Each narration line plays over the footage between its two capture marks: footage longer
than the line is sped up, shorter footage holds a frame. Captions are timed from
faster-whisper word timestamps of the exact takes used. Writes ankommen-demo.mp4.
"""

import argparse
import difflib
import json
import re
import shutil
import subprocess
from pathlib import Path

FFMPEG_DIR = Path.home() / "AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin"
FFMPEG = str(FFMPEG_DIR / "ffmpeg.exe")
FFPROBE = str(FFMPEG_DIR / "ffprobe.exe")
FPS = 30
GAP = 0.35  # silence after each narration line
TITLE_SECONDS = 4.0
END_SECONDS = 4.0
# How each line's footage window is chosen: "fit" uses [from, to]; "tail" uses the last
# seconds before "to" (for a long wait that ends in the result worth seeing).
MODES = {"n7": "tail"}
# A line's footage is sped up to fit its narration, up to MAX_SPEED. A line may name "keep"
# spans ([from mark, to mark]) that play at normal speed; then only the rest is sped up,
# with no cap, since it is waiting. Short footage holds its last frame, or its first with
# "hold": "start".
MAX_SPEED = 2.5
# Captions start at the speech onset: a caption may lead its voice by at most this much.
CAPTION_LEAD = 0.04


def run(args):
    """Run a command and fail loudly with its output."""
    result = subprocess.run(args, capture_output=True, text=True)
    if result.returncode != 0:
        raise SystemExit(f"command failed: {' '.join(map(str, args[:6]))}...\n{result.stderr[-2000:]}")
    return result.stdout


def duration(path):
    """Media duration in seconds."""
    return float(run([FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]).strip())


def speed_plan(capture, line, length):
    """The line's footage window and the speed of each part of it.

    :return: (a, b, keep, fast): the window, the spans that play at normal speed, and the
        speed of everything else.
    """
    marks = capture["marks"]
    a, b = marks[line["from"]], marks[line["to"]]
    if MODES.get(line["id"]) == "tail":
        a = max(a, b - length)
    keep = []
    for x, y in line.get("keep", []):
        if x in marks and y in marks and min(b, marks[y]) > max(a, marks[x]):
            keep.append((max(a, marks[x]), min(b, marks[y])))
    kept = sum(y - x for x, y in keep)
    rest = (b - a) - kept
    if keep and length - kept > 0.5 and rest > 0:
        return a, b, keep, max(1.0, rest / (length - kept))
    window = b - a
    return a, b, [], min(MAX_SPEED, window / length) if window > length else 1.0


def frames_list(capture, a, b, keep, fast, out_txt):
    """Write an ffconcat list of the frames shown between times a and b, each lasting as
    long as it plays: normal speed inside the keep spans, divided by fast elsewhere.

    :return: The played length in seconds.
    """
    frames = capture["frames"]
    frames_dir = Path(capture["dir"]) / "frames"
    chosen = [f for f in frames if f["t"] <= a][-1:] + [f for f in frames if a < f["t"] < b]
    lines = ["ffconcat version 1.0"]
    played = 0.0
    for i, frame in enumerate(chosen):
        start = max(frame["t"], a)
        end = chosen[i + 1]["t"] if i + 1 < len(chosen) else b
        inside = sum(max(0.0, min(end, y) - max(start, x)) for x, y in keep)
        length = inside + (end - start - inside) / fast
        played += length
        lines.append(f"file '{(frames_dir / frame['file']).as_posix()}'")
        lines.append(f"duration {max(length, 0.001):.4f}")
    lines.append(f"file '{(frames_dir / chosen[-1]['file']).as_posix()}'")
    Path(out_txt).write_text("\n".join(lines), encoding="utf-8")
    return played


def segment(capture, line, length, out, tmp):
    """Render one line's footage, fitted to the line's length."""
    a, b, keep, fast = speed_plan(capture, line, length)
    listing = tmp / f"{line['id']}.ffconcat"
    played = frames_list(capture, a, b, keep, fast, listing)
    pad = max(0.0, length - played)
    # Short footage holds a frame: the last one, or the first when the line says "hold": "start".
    where = "start" if line.get("hold") == "start" else "stop"
    vf = (f"fps={FPS},tpad={where}_mode=clone:{where}_duration={pad:.3f},"
          f"scale=1920:1080:in_range=pc:out_range=tv,format=yuv420p,trim=duration={length:.3f}")
    run([FFMPEG, "-nostdin", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(listing), "-vf", vf,
         "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-r", str(FPS), str(out)])
    return {"id": line["id"], "window": round(b - a, 2), "speed": round(fast, 2),
            "kept": round(sum(y - x for x, y in keep), 2), "pad": round(pad, 2)}


def still(png, length, out):
    """Render a card as a still segment."""
    run([FFMPEG, "-nostdin", "-y", "-v", "error", "-loop", "1", "-i", str(png), "-t", f"{length:.3f}", "-vf",
         f"fps={FPS},scale=1920:1080:in_range=pc:out_range=tv,format=yuv420p", "-c:v", "libx264", "-crf", "16",
         "-r", str(FPS), str(out)])


def take_audio(wav):
    """A take as 16 kHz mono float samples (decoded with ffmpeg: this machine's PyAV is
    newer than faster-whisper expects)."""
    import numpy as np
    raw = subprocess.run([FFMPEG, "-nostdin", "-v", "error", "-i", str(wav), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def words_with_times(samples):
    """faster-whisper word timestamps for one take."""
    from faster_whisper import WhisperModel
    if not hasattr(words_with_times, "model"):
        words_with_times.model = WhisperModel("small.en", device="cpu", compute_type="int8")
    segments, _ = words_with_times.model.transcribe(samples, word_timestamps=True, language="en")
    return [w for s in segments for w in s.words]


def loudness(samples):
    """The take's level in dB per 10 ms."""
    import numpy as np
    hop = 160
    count = len(samples) // hop
    rms = np.sqrt(np.mean(samples[: count * hop].reshape(count, hop) ** 2, axis=1) + 1e-12)
    return 20 * np.log10(rms)


def speech_onset(db, t, earliest=0.0):
    """Where the word that whisper starts at t really starts. Whisper's word starts often
    run early into the previous word or pause, or late, which puts captions off the voice.

    Captions start at clause breaks, where the voice usually pauses: the end of the longest
    pause (50 ms or more, 38 dB under the take's peak) near t is the onset. In continuous
    speech, it is the quietest 30 ms within 0.2 s of t. Neither may come before the end of
    the previous word, so a dip inside that word (such as between the /s/ and the vowel of
    "site") cannot start the caption.

    :param db: loudness(samples).
    :param t: Whisper's start time in seconds.
    :param earliest: Whisper's end time of the previous word in this take, if any.
    :return: The onset in seconds.
    """
    import numpy as np
    # 38 dB under the peak: room tone between phrases, not a voiceless consonant such as
    # the /f/ of "from", which reaches 27 to 43 dB under it.
    floor = db.max() - 38
    first = int(max(earliest, t - 0.35) * 100)
    lo, hi = max(0, first), min(len(db) - 1, int((t + 0.45) * 100))
    pauses, k = [], lo
    while k <= hi:
        if db[k] < floor:
            j = k
            while j <= hi and db[j] < floor:
                j += 1
            if j - k >= 5 and j <= hi:
                pauses.append((j - k, -abs(j / 100 - t), j / 100))
            k = j
        else:
            k += 1
    if pauses:
        return max(pauses)[2]
    smooth = np.convolve(db, np.ones(3) / 3, mode="same")
    lo = max(0, int(max(earliest, t - 0.20) * 100))
    hi = min(len(db) - 1, max(lo, int((t + 0.20) * 100)))
    return (lo + int(np.argmin(smooth[lo:hi + 1]))) / 100


def tokens(text):
    """Lower-case words without punctuation, for matching the script to what was heard."""
    return [w for w in (re.sub(r"[^a-z0-9']", "", part.lower()) for part in text.split()) if w]


def heard_index(script, heard):
    """For each script word, the first and the last heard word it matches (difflib
    alignment). A word heard differently, such as "Ankommen" as "and common", spans its
    run of heard words, so a caption ending on it lasts until the run ends.

    :return: (starts, ends): heard indexes per script word.
    """
    starts, ends = [0] * len(script), [0] * len(script)
    matcher = difflib.SequenceMatcher(None, script, heard, autojunk=False)
    for op, i1, i2, j1, j2 in matcher.get_opcodes():
        for k in range(i2 - i1):
            if op == "equal":
                starts[i1 + k] = ends[i1 + k] = j1 + k
            elif op == "replace":
                starts[i1 + k] = j1 + (k * (j2 - j1)) // (i2 - i1)
                ends[i1 + k] = j1 + -(-((k + 1) * (j2 - j1)) // (i2 - i1)) - 1
            else:
                starts[i1 + k] = ends[i1 + k] = min(max(j1 - 1, 0), len(heard) - 1)
    return starts, ends


def caption_chunks(text, limit=64):
    """Split a line into caption chunks at sentence or clause ends, each under limit chars."""
    parts = re.split(r"(?<=[.:!?])\s+|(?<=,)\s+(?=\S{0,})", text)
    chunks, current = [], ""
    for part in parts:
        candidate = f"{current} {part}".strip()
        if current and len(candidate) > limit:
            chunks.append(current)
            current = part
        else:
            current = candidate
    if current:
        chunks.append(current)
    return chunks


def ass_time(seconds):
    """Seconds as an ASS timestamp."""
    h = int(seconds // 3600)
    m = int(seconds % 3600 // 60)
    s = seconds % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def captions(lines, takes, starts, out):
    """Write an ASS file with each line's chunks timed to its take: each chunk starts at the
    speech onset of its first word and ends after its last word."""
    events = []
    for line in lines:
        samples = take_audio(takes[line["id"]])
        words = words_with_times(samples)
        db = loudness(samples)
        heard = [re.sub(r"[^a-z0-9']", "", w.word.lower()) for w in words]
        script = tokens(line["text"])
        first_heard, last_heard = heard_index(script, heard)
        index = 0
        for chunk in caption_chunks(line["text"]):
            count = len(tokens(chunk))
            first, last = first_heard[index], last_heard[index + count - 1]
            index += count
            earliest = words[first - 1].end if first > 0 else 0.0
            begin = starts[line["id"]] + max(0.0, speech_onset(db, words[first].start, earliest) - CAPTION_LEAD)
            end = starts[line["id"]] + words[last].end + 0.15
            events.append([begin, end, chunk])
    # Never show two captions at once: end each one just before the next begins. A short
    # caption stays up to 1.2 s when there is room before the next one, so it can be read.
    events.sort(key=lambda event: event[0])
    for current, following in zip(events, events[1:]):
        current[1] = max(current[1], min(current[0] + 1.2, following[0] - 0.04))
        current[1] = min(current[1], following[0] - 0.04)
    header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Segoe UI,46,&H00FFFFFF,&H00FFFFFF,&H1A2A2017,&H1A2A2017,1,0,0,0,100,100,0,0,3,16,0,2,160,160,56,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    body = "\n".join(f"Dialogue: 0,{ass_time(b)},{ass_time(e)},Cap,,0,0,0,,{t}" for b, e, t in events)
    Path(out).write_text(header + body + "\n", encoding="utf-8")
    return events


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--work", required=True)
    parser.add_argument("--capture", default="capture", help="capture folder name inside --work")
    args = parser.parse_args()
    work = Path(args.work)
    tmp = work / "build"
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir(parents=True)
    narration = json.loads((Path(__file__).parent / "narration.json").read_text(encoding="utf-8"))
    capture = json.loads((work / args.capture / "capture.json").read_text(encoding="utf-8"))
    capture["dir"] = str(work / args.capture)

    takes = {line["id"]: work / "vo" / f"{line['id']}.wav" for line in narration["lines"]}
    parts, report, starts = [], [], {}
    still(work / "cards" / "title.png", TITLE_SECONDS, tmp / "00-title.mp4")
    parts.append(tmp / "00-title.mp4")
    clock = TITLE_SECONDS
    audio_inputs = []
    for line in narration["lines"]:
        take_length = duration(takes[line["id"]])
        length = take_length + GAP
        out = tmp / f"{line['id']}.mp4"
        report.append(segment(capture, line, length, out, tmp))
        parts.append(out)
        starts[line["id"]] = clock
        audio_inputs.append((clock, takes[line["id"]]))
        clock += length
    still(work / "cards" / "end.png", END_SECONDS, tmp / "99-end.mp4")
    parts.append(tmp / "99-end.mp4")
    total = clock + END_SECONDS

    listing = tmp / "parts.txt"
    listing.write_text("\n".join(f"file '{p.as_posix()}'" for p in parts), encoding="utf-8")
    run([FFMPEG, "-nostdin", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(listing), "-c", "copy", str(tmp / "video.mp4")])

    # Narration on one timeline: each take delayed to its start.
    inputs, filters = [], []
    for i, (start, wav) in enumerate(audio_inputs):
        inputs += ["-i", str(wav)]
        ms = int(round(start * 1000))
        filters.append(f"[{i}:a]aresample=48000,adelay={ms}|{ms}[a{i}]")
    mix = "".join(f"[a{i}]" for i in range(len(audio_inputs)))
    # Master with a fixed gain into a limiter (not dynamic loudnorm), then re-measure in QA.
    filters.append(f"{mix}amix=inputs={len(audio_inputs)}:normalize=0,volume=1.5dB,"
                   f"alimiter=limit=0.79:level=disabled:attack=5:release=50,apad,atrim=0:{total:.3f}[aout]")
    run([FFMPEG, "-nostdin", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(filters), "-map", "[aout]",
         "-c:a", "pcm_s16le", str(tmp / "narration.wav")])

    events = captions(narration["lines"], takes, starts, tmp / "captions.ass")
    final = work / "ankommen-demo.mp4"
    ass = (tmp / "captions.ass").as_posix().replace(":", r"\:")
    run([FFMPEG, "-nostdin", "-y", "-v", "error", "-i", str(tmp / "video.mp4"), "-vf", f"subtitles='{ass}'",
         "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-pix_fmt", "yuv420p", "-an", str(tmp / "burned.mp4")])
    # Stereo AAC: ffmpeg 9.1's default AAC coder hung on this mono track (verified 2026-12-02).
    run([FFMPEG, "-nostdin", "-y", "-v", "error", "-i", str(tmp / "burned.mp4"), "-i", str(tmp / "narration.wav"),
         "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", "aformat=channel_layouts=stereo",
         "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", str(final)])
    print(json.dumps({"out": str(final), "seconds": round(duration(final), 2), "segments": report,
                      "captions": len(events)}, indent=2))


if __name__ == "__main__":
    main()
