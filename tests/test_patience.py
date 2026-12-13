"""Regression tests for the two dictation defects reported in real use.

1. A thinking pause in the middle of a long sentence used to end the
   recording: the microphone was closed, the guessed text was inserted, and
   everything said after the pause was never captured (measured: a 3 s pause
   sent 2.08 s of 4 s of speech).
2. A microphone that delivers nothing (muted, or silent) used to keep the
   user waiting for the whole recording timeout before the "I did not hear
   you" answer.

The recorder is exercised for real - only the device and the network are
replaced - and no audio is uploaded.
"""

import contextlib
import io
import json
import queue
import sys
import threading
import time
import unittest
import wave
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import engine  # noqa: E402

try:
    import numpy as np
except Exception:  # pragma: no cover - numpy is optional for the unit tests
    np = None

RATE = 16000
BLOCK = 160


@unittest.skipIf(np is None, "numpy is required for the recorder harness")
class RecorderHarness(unittest.TestCase):
    """Feeds synthetic microphone blocks into the real record_and_transcribe."""

    def run_recorder(self, parts, timeout=20, silence_seconds=1.5, pace=0.0):
        pieces = []
        for kind, seconds in parts:
            frames = int(RATE * seconds)
            if kind == "speech":
                pieces.append(np.random.normal(0, 0.06, frames).astype(np.float32))
            else:
                pieces.append(np.zeros(frames, dtype=np.float32))

        lead = np.zeros(int(RATE * 0.4), dtype=np.float32)
        audio = np.concatenate([lead] + pieces)
        blocks = [
            audio[start:start + BLOCK]
            for start in range(0, len(audio) - BLOCK + 1, BLOCK)
        ]
        sent = {}

        class FakeStream:
            def stop(self):
                pass

            def close(self):
                pass

        def fake_open(sounddevice, device, rates):
            chunks = queue.Queue(maxsize=200000)

            def feed():
                for block in blocks:
                    chunks.put(block)
                    if pace:
                        time.sleep(pace)

            threading.Thread(target=feed, daemon=True).start()
            return FakeStream(), RATE, BLOCK, chunks

        def fake_transcribe(speech_recognition, wav_io, language):
            wav_io.seek(0)
            with wave.open(wav_io, "rb") as wav:
                sent["seconds"] = wav.getnframes() / float(wav.getframerate())
            return "ok"

        original = (engine.open_input_stream, engine.transcribe_wav)
        engine.open_input_stream = fake_open
        engine.transcribe_wav = fake_transcribe

        out = io.StringIO()
        try:
            with contextlib.redirect_stdout(out):
                engine.record_and_transcribe(
                    language="en-US",
                    timeout=timeout,
                    silence_seconds=silence_seconds,
                )
        finally:
            engine.open_input_stream, engine.transcribe_wav = original

        payload = {}
        for line in out.getvalue().splitlines():
            if line.startswith("__JSON_START__"):
                payload = json.loads(line[len("__JSON_START__"):-len("__JSON_END__")])
        return payload, sent

    def test_a_short_pause_keeps_the_whole_sentence(self):
        payload, sent = self.run_recorder(
            [("speech", 2.0), ("silence", 1.5), ("speech", 2.0)]
        )
        self.assertTrue(payload.get("success"), payload)
        self.assertGreaterEqual(sent["seconds"], 3.6)

    def test_a_thinking_pause_no_longer_cuts_the_sentence(self):
        # Before the fix, 3.0 s of silence ended the recording and only the
        # first half of the sentence reached the recognizer.
        for pause in (3.0, 3.5):
            payload, sent = self.run_recorder(
                [("speech", 2.0), ("silence", pause), ("speech", 2.0)]
            )
            self.assertTrue(payload.get("success"), payload)
            self.assertGreaterEqual(
                sent["seconds"], 3.6, "pause of %.1f s cut the sentence" % pause
            )

    def test_patience_grows_with_the_dictation(self):
        # The more has been said, the longer the tolerated pause: 8 s of
        # speech survive a 4.5 s thinking pause.
        payload, sent = self.run_recorder(
            [("speech", 8.0), ("silence", 4.5), ("speech", 2.0)]
        )
        self.assertTrue(payload.get("success"), payload)
        self.assertGreaterEqual(sent["seconds"], 13.5)

    def test_a_silent_microphone_answers_quickly(self):
        # A muted device must not hold the user for the whole 90 s timeout.
        previous = engine.NO_SPEECH_GIVE_UP
        engine.NO_SPEECH_GIVE_UP = 0.4
        try:
            started = time.perf_counter()
            payload, _ = self.run_recorder([("silence", 20.0)], timeout=90, pace=0.02)
            elapsed = time.perf_counter() - started
        finally:
            engine.NO_SPEECH_GIVE_UP = previous

        self.assertEqual(payload.get("code"), "NO_SPEECH", payload)
        self.assertLess(elapsed, 15.0)


if __name__ == "__main__":
    unittest.main()
