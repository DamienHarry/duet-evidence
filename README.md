# Duet Evidence

[Open the quote review](https://damienharry.github.io/DamienHarry/demos/duet-evidence/) · [Check an ellipsis](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#gaps) · [中文说明](README.zh-CN.md) · [Offline CLI](docs/Anchors.md) · [MIT](LICENSE)

**The trial changed from 15 ms to 18 ms. The control still says 15 ms.** Searching for the old words finds a real sentence in the wrong experiment. Duet shows the original, what now appears between the same phrases, and other places the quote occurs.

[![Original and revised trial readings, with the unchanged control shown separately](docs/anchor-en.png)](https://damienharry.github.io/DamienHarry/demos/duet-evidence/)

## Move highlights between editions

Open the [single-file app](index.html) in a modern browser or use **Save app**. No sign-in, upload, provider key or build is required for text review.

1. Try **New edition**. Three of six highlights can be placed. Inspect the different reading, a duplicated note and a missing appendix.
2. Pick **Reconciled**. All six are located. Enable **Require verbatim text** and the line break in the calibration note puts one back into review.
3. Choose **Compare your texts**. Open the original text, select passages or import a Web Annotation page. Add your revision. Review competing matches, make any new selections by hand and save the complete set.

Use the [Node.js 22+ CLI](docs/Anchors.md) for the same comparison in CI. The example below exits 1 because three items need review. Replace `revised.txt` with `resolved.txt` to see a passing check.

```sh
node anchors.cjs examples/original.txt examples/revised.txt examples/highlights.jsonld --check
```

**Counts only** omits excerpts, positions and document identifiers. An annotation page contains text, neighboring words and locations. Export creates fresh highlights and omits original comments and identities. Keep your source files. A match verifies a passage of text. Read the original before relying on a conclusion.

## What did the quote leave out?

> The upgrade […] cut electricity use by 18%.

This quote matches both workshop reports, in just one place each. [See the missing words](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#gaps). The correction attributes the saving to a motor replacement. Every word that survived the ellipsis still matches.

[![The first text says the upgrade alone saved electricity. The second says the upgrade had no effect.](docs/gaps-en.png)](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#gaps)

Try [Two readings](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#readings). At 46 characters per omission, one interpretation fits. At 47, a second one hides “Replacing the motor”. Choose **Phrase omitted**, save the complete highlight and compare it across editions.

```sh
node omissions.cjs examples/omissions/readings.txt examples/omissions/first.txt examples/omissions/revised.txt --watch examples/omissions/phrase.txt --check
```

This example exits 1 for review. The default report omits text, file names and positions. [See the exact rules, CLI, privacy and independent tests](docs/Omissions.md). Ordinary punctuation stays literal. The new check requires explicit `[…]` or `[...]` markers and makes no judgment about a writer’s intent.

## Compare two saved answers

Python 3.9+ and the standard library. Run from this project directory.

```sh
python duet.py example-packet.json --replay example-replay.json
python -m unittest -v
```

The hand-written fixture deliberately invents S3 in one answer. The report flags it, lists S1 as shared and shows which answer cited S2. Direct quotes of the form “text” [S1] are matched against that excerpt with normalized whitespace. Try changing just one word inside a quotation.

## Use replay in an automated check

```sh
python duet.py example-packet.json --replay example-replay.json --check
```

The bundled example intentionally exits with status `1` because the Kimi draft cites `S3`. Change `[S3]` to `[S2]` in a copy of the replay file and run the same command with that file to compare the result.

| Exit status | Meaning |
| --- | --- |
| `0` | No unknown source IDs or unmatched direct quotations were detected. |
| `1` | At least one cited ID is unknown or one recognized quotation did not match its source. |
| `2` | Check the command and input files. The check requires offline replay. |

The report still goes to standard output. It contains the drafts, so keep it private when working with your own data. An answer with no citations can pass. This check does not judge completeness or whether a claim follows from a source.

## Locate a quote and check a handoff

A quote match includes `answer_at` and `first_match`. Locations use 1-based
line and column numbers. The latter also includes 0-based `start` and
exclusive `end` offsets into the original excerpt, counting Unicode code
points. The first match survives normalization of CRLF, tabs, repeated
spaces and different line breaks. A missing match returns null.

```sh
python duet.py example-packet.json --replay example-replay.json --counts-only --check --require-citations
python duet.py paired-review/packet.json --replay paired-review/replay.json --inventory paired-review/inventory.json
```

The first command returns **1** on the bundled unknown source. The second
uses a saved [PaperTrail Bridge](https://github.com/DamienHarry/papertrail-bridge)
directory. Without an inventory, IDs absent from the packet are unknown.
An inventory with a matching packet fingerprint and excerpt IDs separates
metadata-only references. These also trigger `--check` because no text can
be checked. A mismatched inventory exits 2. The digest identifies the
packet only. It does not establish who wrote the answers or prove that
the metadata is authentic.

- Add `--require-unique` to `--check` to flag direct quotations found more than once in the cited excerpt. `second_match` shows the next location, including overlapping occurrences. Unquoted claims are outside this option.
- Add `--require-citations` to `--check` to require at least one cited
  excerpt per answer.
- `--counts-only` omits all input text, source IDs and digests. It keeps
  fixed provider labels, counts of distinct IDs and numbers of quote checks.
- These options only work with `--replay`. Each saved JSON file is limited
  to 16 MB. Duplicate object keys are errors. For large inputs the search
  is bounded to 128 million normalized excerpt characters across checks.

[Source Shelf](https://github.com/DamienHarry/source-shelf-browser) can
build a packet from selected notes without submitting a provider request.

## From a saved answer to the next edition

```sh
python duet.py examples/bench-packet.json --replay examples/bench-replay.json --export-highlights S1 bench
node anchors.cjs bench/original.txt examples/resolved.txt bench/highlights.jsonld --check
```

Six quotations share five ranges. Python writes a **new** directory containing the complete S1 excerpt and five highlights. The other source, question and answers stay out. If a selected quotation is absent or occurs more than once, the export stops before writing. See [the full example](docs/Anchors.md#python-handoff) for privacy, limits and how to review a repeated citation.

## Working with your own data

A packet contains a question and an object mapping source IDs to excerpts you may use. A replay contains one answer string under each provider name, deepseek and kimi. SHA-256 identifies the exact question and excerpts independent of JSON key order. A valid source ID or matching quote alone cannot establish that a conclusion follows. IDs must appear as individual bracketed tokens. Other citation styles, indirect quotes, semantic entailment and paper retrieval are outside this tool. The two models run independently; this project distributes no weights.

For live runs set DEEPSEEK_API_KEY and MOONSHOT_API_KEY in your environment, then run `python duet.py example-packet.json --live --deepseek-model MODEL_ID --kimi-model MODEL_ID` with model IDs enabled on your own accounts. Both providers receive the same packet in two potentially billable requests. The other request may complete even if one fails. Use replay for an offline demonstration. [DeepSeek API](https://api-docs.deepseek.com/api/create-chat-completion/) · [Kimi API](https://platform.kimi.ai/docs/api/chat).

## Local verification

```sh
python -B -m unittest test_duet.py test_highlights.py
node build.cjs --check
node --test anchor.test.cjs build.test.cjs gap.test.cjs
node dev/omission_oracle.cjs
```

Edit [src](src) and regenerate the single-file app with `node build.cjs`. Optional [highlight checks](browser_test.py) and [omission checks](gap_browser.py) use Playwright and local fixtures. Set `TEST_ENGINE` to `chromium`, `firefox` or `webkit` and run `python browser_test.py`.

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).

## Project history

[Original project files and history](https://github.com/DamienHarry/DamienHarry/tree/c6c83db4aa981607a092350eeecd2d77cecf84d5/projects/duet-evidence).
