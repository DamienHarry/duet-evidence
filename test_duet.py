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
        files = [json.dumps(self.packet), json.dumps(replay)]
        output = io.StringIO()
        code = 0
        with patch("sys.argv", argv), patch("duet.Path.read_text", side_effect=files), redirect_stdout(output):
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
            with patch("duet.Path.read_text") as read, self.assertRaises(SystemExit) as error:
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
