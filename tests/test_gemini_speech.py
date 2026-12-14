import base64
import io
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import wave

import shorts
from tools import usage


class GeminiSpeech(unittest.TestCase):
    def test_interactions_transcript_wav_usage_and_cache(self):
        stream = io.BytesIO()
        with wave.open(stream, 'wb') as wav:
            wav.setparams((1, 2, 24000, 0, "NONE", ""))
            wav.writeframes(bytes([0, 64]) * 2400)
        block = {"type": "audio", "data": base64.b64encode(stream.getvalue()).decode()}
        reply = {"steps": [{"type": "user_input", "content": []},
                           {"type": "model_output", "content": [block]}],
                 "usage": {"total_tokens": 50}}
        model = "gemini-3.8-flash-tts"
        with tempfile.TemporaryDirectory() as tmp, patch.object(shorts, "_request", return_value=(200, reply)) as send, \
                usage.collect({"id":"glasses"}, "egy", 30, "video", "gemini") as report:
            args = ("النضارة", "Orus", "Egyptian Arabic", model, Path(tmp))
            file = shorts.tts(*args)
            self.assertEqual(shorts.tts(*args), file)
            samples, rate = shorts.read_wav(file)
            self.assertEqual((len(samples), rate), (4800, 48000))
            self.assertAlmostEqual(samples[0], .5, delta=1 / 32768)
        send.assert_called_once()
        method, url, body = send.call_args.args
        self.assertEqual((method, url), ("POST", shorts.API + "/interactions"))
        item = body["input"][0]["content"][0]
        self.assertEqual(item["text"], args[0])
        self.assertEqual(item["annotations"][0]["style"], args[2])
        self.assertEqual(body["generation_config"]["speech_config"][0]["voice"], "Orus")
        self.assertFalse(body["store"])
        self.assertEqual(report["gemini_total_tokens"], 50)
        self.assertEqual(report["speech"]["gemini"]["cached_chars"], len(args[0]))

    def test_bad_audio_does_not_poison_cache(self):
        for steps in ([], [{"type":"model_output","content":[{"type":"audio","data":"AAAA"}]}]):
            with tempfile.TemporaryDirectory() as tmp, patch.object(shorts, "_request", return_value=(200, {"steps":steps})):
                with self.assertRaises(ValueError):
                    shorts.tts("hi", "Orus", "warm", "gemini-3.8-flash-lite-tts", Path(tmp))
                self.assertEqual(list(Path(tmp).iterdir()), [])

    def test_previous_model_keeps_generate_content(self):
        url, body = shorts.speech_request("hello", "Orus", "warm", "gemini-2.5-flash-preview-tts")
        self.assertTrue(url.endswith("/models/gemini-2.5-flash-preview-tts:generateContent"))
        self.assertEqual(body["contents"][0]["parts"][0]["text"], "warm\n\nhello")
