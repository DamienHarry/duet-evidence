import io
import json
import unittest
import urllib.error
from unittest.mock import patch
from duet import NoRedirect, audit, packet_spec, request_answer


class EvidenceTests(unittest.TestCase):
    packet = {"question": "Why?", "sources": {"S1": "First", "S2": "Second"}}

    def test_unknown_and_shared(self):
        r = audit(self.packet, {"kimi": "Read [S1] [S9].", "deepseek": "[S1] [S1] [S2]"})
        self.assertEqual(r["cited_by_both"], ["S1"])
        self.assertEqual(r["cited_by_one"], ["S2"])
        self.assertEqual(r["responses"]["kimi"]["unknown"], ["S9"])

    def test_hash_independent_of_key_order(self):
        p = {"sources": {"S2": "Second", "S1": "First"}, "question": "Why?"}
        self.assertEqual(packet_spec(p), packet_spec(self.packet))

    def test_bad_source_id(self):
        with self.assertRaises(ValueError):
            packet_spec({"question": "Why?", "sources": {"S 1": "First"}})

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
