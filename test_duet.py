import io
import json
import unittest
from contextlib import redirect_stderr, redirect_stdout
import urllib.error
from unittest.mock import patch
from duet import NoRedirect, audit, main, packet_spec, request_answer


class EvidenceTests(unittest.TestCase):
    packet = {"question": "Why?", "sources": {"S1": "First", "S2": "Second"}}

    def test_unknown_and_shared(self):
        r = audit(self.packet, {"kimi": "Read [S1] [S9].", "deepseek": "[S1] [S1] [S2]"})
        self.assertEqual(r["cited_by_both"], ["S1"])
        self.assertEqual(r["cited_by_one"], ["S2"])
        self.assertEqual(r["responses"]["kimi"]["unknown"], ["S9"])

    def run_check(self, answer):
        replay = {"deepseek": answer, "kimi": "[S1]"}
        argv = ["duet.py", "packet.json", "--replay", "replay.json", "--check"]
        files = [self.packet, replay]
        output = io.StringIO()
        code = 0
        with patch("sys.argv", argv), patch("duet.load_json", side_effect=files), redirect_stdout(output):
            try:
                main()
            except SystemExit as exc:
                code = exc.code
        report = json.loads(output.getvalue())
        self.assertEqual(report["mode"], "replay")
        return code

    def test_check_exit_status_and_json(self):
        self.assertEqual(self.run_check('"First" [S1]'), 0)
        self.assertEqual(self.run_check("[S9]"), 1)
        self.assertEqual(self.run_check('"Second" [S1]'), 1)
        self.assertEqual(self.run_check('“  ” [S2]'), 1)

    def test_check_rejects_live_before_reading_data(self):
        with patch("sys.argv", ["duet.py", "packet.json", "--live", "--check"]), redirect_stderr(io.StringIO()):
            with patch("duet.load_json") as read, self.assertRaises(SystemExit) as error:
                main()
        self.assertEqual(error.exception.code, 2)
        read.assert_not_called()

    def test_hash_independent_of_key_order(self):
        p = {"sources": {"S2": "Second", "S1": "First"}, "question": "Why?"}
        self.assertEqual(packet_spec(p), packet_spec(self.packet))

    def test_bad_source_id(self):
        with self.assertRaises(ValueError):
            packet_spec({"question": "Why?", "sources": {"S 1": "First"}})

    def test_blank_quotes_never_match_even_with_an_unknown_source(self):
        answers = {"kimi": '“   ” [S9] and " " [S1]', "deepseek": "None"}
        result = audit(self.packet, answers)["responses"]["kimi"]
        self.assertEqual(result["unknown"], ["S9"])
        self.assertEqual([q["exact_text_found"] for q in result["quote_checks"]], [False, False])

    def test_quote_checks_still_normalize_internal_whitespace(self):
        packet = {"question": "Why?", "sources": {"S1": "First   sample"}}
        answers = {"kimi": '“First sample” [S1] and "First sample" [S9]', "deepseek": "None"}
        rows = audit(packet, answers)["responses"]["kimi"]["quote_checks"]
        self.assertEqual([q["exact_text_found"] for q in rows], [True, False])

    def test_verbatim_quotes_use_the_cited_source(self):
        report = audit(self.packet, {"kimi": '“First” [S1] and "First" [S2]', "deepseek": "None"})
        rows = report["responses"]["kimi"]["quote_checks"]
        self.assertEqual([r["exact_text_found"] for r in rows], [True, False])

    @patch("duet.urllib.request.build_opener")
    def test_request_contract(self, opener):
        opener.return_value.open.return_value = io.BytesIO(b'{"choices":[{"message":{"content":"text"}}]}')
        self.assertEqual(request_answer("kimi", "model", "packet", "test-key"), "text")
        req = opener.return_value.open.call_args.args[0]
        self.assertEqual(json.loads(req.data)["model"], "model")
        self.assertEqual(req.full_url, "https://api.moonshot.ai/v1/chat/completions")

    @patch("duet.urllib.request.build_opener")
    def test_http_status_and_redirect(self, opener):
        opener.return_value.open.side_effect = urllib.error.HTTPError("https://example.org", 401, "", {}, None)
        with self.assertRaisesRegex(ValueError, "HTTP 401"):
            request_answer("deepseek", "model", "packet", "test-key")
        self.assertIsNone(NoRedirect().redirect_request(None, None, 302, "", {}, "https://example.org"))


class LocatorTests(unittest.TestCase):
    def test_first_normalized_match_maps_to_exact_original_source_slice(self):
        text = "Header\r\n  💡 类别   two\nwords here.\r\n类别 two words"
        packet = {"question":"Q","sources":{"S1":text}}
        answer = "Lead\r\n  “类别 two words” [S1]."
        report = audit(packet,{"deepseek":answer,"kimi":"None"})
        row = report["responses"]["deepseek"]["quote_checks"][0]
        self.assertEqual(row["answer_at"],{"line":2,"column":3})
        place = row["first_match"]
        self.assertEqual((place["line"],place["column"]),(2,5))
        self.assertEqual(text[place["start"]:place["end"]],"类别   two\nwords")

    def test_source_coordinates_reconstruct_300_random_whitespace_variants(self):
        import random
        rng=random.Random(25)
        for _ in range(300):
            words=["sample", "光", "Data", "O₂", "😀"]
            gaps=["\r\n"," \n\t ","\u2003","  ","\t","\r"]
            prefix="  preface"+rng.choice(gaps)
            body="".join(w+rng.choice(gaps) for w in words[:-1])+words[-1]
            packet={"question":"Q","sources":{"S1":prefix+body+"  end."}}
            answer='"'+" ".join(words)+'" [S1]'
            row=audit(packet,{"kimi":answer,"deepseek":"n/a"})["responses"]["kimi"]["quote_checks"][0]
            point=row["first_match"]
            self.assertEqual((point["start"],point["end"]),(len(prefix),len(prefix+body)))

    def test_inventory_metadata_only_and_unknown_stay_separate(self):
        from duet import failed
        packet={"question":"Q","sources":{"S1":"A"}}
        hint={"duet_packet_sha256":packet_spec(packet)[1],
              "sources":{"S1":{"has_excerpt":True},"S2":{"has_excerpt":False}}}
        outputs={"deepseek":"[S1]","kimi":'“x” [S2] and [S9]'}
        report=audit(packet,outputs,hint)
        self.assertTrue(failed(report))
        row=report["responses"]["kimi"]
        self.assertEqual(row["unknown"],["S9"])
        self.assertEqual(row["metadata_only"],["S2"])
        self.assertIsNone(row["quote_checks"][0]["first_match"])
        with self.assertRaisesRegex(ValueError,"disagree"):
            audit({**packet,"question":"Other?"},outputs,hint)
        with self.assertRaisesRegex(ValueError,"same excerpt IDs"):
            audit(packet,outputs,{**hint,"sources":{}})

    def test_counts_only_summary_has_no_input_strings_or_fingerprint(self):
        from duet import counts_only,failed
        packet={"question":"Q_PRIVATE","sources":{"PRIVATE_ID":"PRIVATE_VALUE"}}
        outputs={"deepseek":'“PRIVATE_VALUE” [PRIVATE_ID]',"kimi":"PRIVATE_ANSWER"}
        full=audit(packet,outputs)
        self.assertFalse(failed(full))
        self.assertTrue(failed(full,require_citations=True))
        result=counts_only(full)
        self.assertNotIn("PRIVATE",json.dumps(result))
        self.assertNotIn(full["packet_sha256"],json.dumps(result))
        self.assertEqual(result["responses"]["deepseek"]["unmatched"],0)
        self.assertEqual(result["responses"]["kimi"]["cited"],0)

    def test_offline_cli_rejects_duplicate_fields_and_requires_citations_on_request(self):
        from pathlib import Path
        import subprocess
        import tempfile
        import sys
        root=Path(__file__).parent
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/"replay.json"
            args=[sys.executable,str(root/"duet.py"),str(root/"example-packet.json"),
                  "--replay",str(path),"--check","--counts-only","--require-citations"]
            for data,status in [('{"deepseek":"[S1]","kimi":"[S2]"}',0),
                                ('{"deepseek":"NONE","kimi":"[S2]"}',1),
                                ('{"deepseek":"[S1]","kimi":"[S2]","kimi":"[S1]"}',2)]:
                path.write_text(data,encoding="utf-8-sig")
                result=subprocess.run(args,capture_output=True,text=True)
                self.assertEqual(result.returncode,status,result.stderr)
                if status == 2:
                    self.assertEqual(result.stdout,"")
                else:
                    self.assertIn("duet.citation-counts.v1",result.stdout)
