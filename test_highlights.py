"""Local replay and Web Annotation export. All excerpts are synthetic."""

import json
import random
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path

import duet

ROOT = Path(__file__).resolve().parent
EXAMPLE = ROOT / "examples"


class Highlights(unittest.TestCase):
    def setUp(self):
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.home = Path(box.name)

    def cli(self, *args, code=0, packet=None, replay=None):
        command = [
            sys.executable,
            "-B",
            str(ROOT / "duet.py"),
            str(packet or EXAMPLE / "bench-packet.json"),
            "--replay",
            str(replay or EXAMPLE / "bench-replay.json"),
            *map(str, args),
        ]
        child = subprocess.run(command, capture_output=True, cwd=self.home, timeout=8)
        self.assertEqual(child.returncode, code, child.stderr)
        self.assertNotIn(b"PRIVATE", child.stderr + child.stdout)
        if code == 2:
            self.assertEqual(child.stdout, b"")
            return None
        self.assertEqual(child.stderr, b"")
        return json.loads(child.stdout)

    def test_quoted_phrase_with_two_locations_is_opt_in_check_failure(self):
        replay = EXAMPLE / "both-runs.json"
        counts = self.cli("--counts-only", "--check", replay=replay)
        self.assertEqual(counts["responses"]["deepseek"]["repeated"], 1)
        self.assertEqual(
            counts, self.cli("--counts-only", "--check", "--require-unique", replay=replay, code=1)
        )
        report = self.cli("--check", "--require-unique", replay=replay, code=1)
        q = report["responses"]["deepseek"]["quote_checks"][0]
        self.assertTrue(q["exact_text_found"])
        self.assertEqual([q["first_match"]["line"], q["second_match"]["line"]], [4, 8])
        self.cli("--require-unique", code=2)

    def test_overlapping_quotes_and_original_offsets(self):
        for raw, quote, left, right in (
            ("banana", "ana", 1, 3),
            ("😀😀😀", "😀😀", 0, 1),
            ("测量\r\nA\t测量\nA", "测量 A", 0, 6),
            ("a a  a", "a a", 0, 2),
        ):
            packet = {"question": "Q", "sources": {"S1": raw}}
            full = duet.audit(packet, {"deepseek": "—", "kimi": f"“{quote}” [S1]"})
            q = full["responses"]["kimi"]["quote_checks"][0]
            self.assertEqual((q["first_match"]["start"], q["second_match"]["start"]), (left, right))
            self.assertTrue(duet.failed(full, require_unique=True))
            self.assertFalse(duet.failed(full))

    def test_offline_export_deduplicates_shared_ranges(self):
        folder = self.home / "PRIVATE folder"
        counts = self.cli("--export-highlights", "S1", folder)
        self.assertEqual(counts["quotes"], 6)
        self.assertEqual(counts["exported"], 5)
        self.assertEqual(sorted(p.name for p in folder.iterdir()), ["highlights.jsonld", "original.txt"])
        self.assertEqual((folder / "original.txt").read_bytes(), (EXAMPLE / "original.txt").read_bytes())
        data = (folder / "highlights.jsonld").read_bytes()
        page = json.loads(data)
        self.assertEqual(page["type"], "AnnotationPage")
        self.assertEqual(page["@context"], "http://www.w3.org/ns/anno.jsonld")
        self.assertEqual(len(page["items"]), 5)
        self.assertNotIn(b"deepseek", data)
        self.assertNotIn(b"separate instrument", data)
        self.assertNotIn(b"actually record", data)
        # Existing destinations are never replaced.
        self.cli("--export-highlights", "S1", folder, code=2)
        self.assertEqual((folder / "highlights.jsonld").read_bytes(), data)

    def test_ambiguous_missing_or_absent_quotes_prevent_export(self):
        folder = self.home / "PRIVATE"
        ambiguous = self.cli("--export-highlights", "S1", folder, replay=EXAMPLE / "both-runs.json", code=1)
        self.assertEqual((ambiguous["exported"], ambiguous["repeated"]), (0, 1))
        nothing = self.cli("--export-highlights", "S2", folder, code=1)
        self.assertEqual(nothing["quotes"], 0)
        replay = self.home / "PRIVATE-answer.json"
        replay.write_text(json.dumps({"deepseek": "“PRIVATE wrong” [S1]", "kimi": "—"}), encoding="utf-8")
        bad = self.cli("--export-highlights", "S1", folder, replay=replay, code=1)
        self.assertEqual(bad["missing"], 1)
        self.cli("--export-highlights", "PRIVATE", folder, code=2)
        self.cli("--export-highlights", "S1", folder, "--counts-only", code=2)
        self.cli("--export-highlights", "S1", folder, "--check", code=2)
        self.assertFalse(folder.exists())

    def test_context_can_make_a_longer_quote_unique(self):
        result = self.cli("--check", "--require-unique", "--counts-only", replay=EXAMPLE / "quoted-run.json")
        self.assertEqual(result["responses"]["kimi"]["repeated"], 0)

    def test_annotation_page_equals_saved_browser_highlights(self):
        text = (EXAMPLE / "original.txt").read_text(encoding="utf-8")
        saved = json.loads((EXAMPLE / "highlights.jsonld").read_bytes())
        ranges = []
        for item in saved["items"]:
            quote, pos = item["target"]["selector"]
            ranges.append((pos["start"], pos["end"]))
            self.assertEqual(text[pos["start"] : pos["end"]], quote["exact"])
        self.assertEqual(duet.annotation_page(text, ranges), saved)

    def test_original_can_have_crlf_tabs_emoji_and_a_bom(self):
        rng = random.Random(607)
        for k in range(90):
            prefix = rng.choice(["\ufeff", ""]) + "😀 标题" + rng.choice(["\n", "\r\n", "\r"]) + "A. "
            gap = rng.choice(["\r\n", "\r", "\t", " ", "\u2002", "    "])
            raw = prefix + "🔬" + gap + "样本!" + " Flank.\r\n\r\nRecord. Second quote.\n"
            packet = {"question": "Q", "sources": {"S1": raw}}
            replay = {"deepseek": '"🔬 样本!" [S1]', "kimi": "“Second quote.” [S1]"}
            report = duet.audit(packet, replay)
            folder = self.home / str(k)
            with redirect_stdout(StringIO()):
                duet.export_highlights(packet, report, "S1", folder)
            canonical = (folder / "original.txt").read_bytes().decode()
            self.assertNotIn("\r", canonical)
            self.assertFalse(canonical.startswith("\ufeff"))
            data = json.loads((folder / "highlights.jsonld").read_bytes())
            for item in data["items"]:
                quote, pos = item["target"]["selector"]
                self.assertEqual(canonical[pos["start"] : pos["end"]], quote["exact"])
                self.assertTrue(canonical[: pos["start"]].endswith(quote["prefix"]))
                self.assertTrue(canonical[pos["end"] :].startswith(quote["suffix"]))

    def test_invalid_ranges_and_oversized_text(self):
        for text, ranges in [
            ("ABC", []),
            ("ABC", [(0, 0)]),
            ("ABC", [(0, 4)]),
            ("ABC", [(0, 1), (0, 1)]),
            ("A ", [(0, 2)]),
            ("A\x00", [(0, 1)]),
            ("🙂" * 500_001, [(0, 1)]),
            ("x" * 4097, [(0, 4097)]),
        ]:
            with self.assertRaises(ValueError):
                duet.annotation_page(text, ranges)

    def test_live_flags_refused_before_any_network_access(self):
        for options in (["--export-highlights", "S1", "out"], ["--check", "--require-unique"]):
            child = subprocess.run(
                [sys.executable, "-B", str(ROOT / "duet.py"), "unused", "--live", *options],
                capture_output=True,
                cwd=self.home,
                timeout=5,
            )
            self.assertEqual(child.returncode, 2)
            self.assertIn(b"require --replay", child.stderr)
            self.assertFalse((self.home / "out").exists())


if __name__ == "__main__":
    unittest.main()
