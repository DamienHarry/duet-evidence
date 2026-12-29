# Review highlights across editions

[Open the review](https://damienharry.github.io/DamienHarry/demos/duet-evidence/) · [Project](../README.md) · [中文说明](../README.zh-CN.md)

A quote can stay in the document and still point at the wrong experiment. Use two plain-text snapshots of the same work and a set of highlights over the first snapshot.

## Run the example

With Node.js 22+ in the repository root, try these in order.

```sh
node anchors.cjs examples/original.txt examples/revised.txt examples/highlights.jsonld --locations
node anchors.cjs examples/original.txt examples/resolved.txt examples/highlights.jsonld --check
node anchors.cjs examples/original.txt examples/resolved.txt examples/highlights.jsonld --output new.moved.jsonld
node anchors.cjs examples/resolved.txt examples/resolved.txt new.moved.jsonld --check
```

The first report shows six decisions. Positions refer to [original.txt](../examples/original.txt) and [revised.txt](../examples/revised.txt) after decoding UTF-8 and converting line endings to LF.

| # | Original | Revision | What to inspect |
| ---: | --- | --- | --- |
| 1 | Line 2 | Line 2 | The focus note stays in place. |
| 2 | Line 6 | Line 6 | Character offsets moved. Both lenses kept 30 frames. Only the second occurrence belongs to B. |
| 3 | Line 8 | Line 8 | The trial now says 18 ms. The unchanged 15 ms on line 15 is a control. |
| 4 | Line 10 | Lines 12–13 | The same calibration result is split by a newline. |
| 5 | Line 12 | Lines 10 and 17 | Two identical field notes fit. A reviewer has to identify the right one. |
| 6 | Line 14 | Absent | The appendix is missing. |

The [reconciled revision](../examples/resolved.txt) is a second synthetic fixture with one field note, the original trial reading and a restored appendix. It still wraps the calibration text. `--verbatim --check` exits 1 for that change. The third command creates a new file. The last command proves the saved highlights can be read against that exact revision.

## CLI contract

```text
node anchors.cjs ORIGINAL.txt REVISED.txt HIGHLIGHTS.jsonld
    [--check | --output NEW.jsonld] [--locations] [--verbatim]
```

- Without `--check` or `--output` the command prints counts and returns 0 after a successful comparison, including when review is needed.
- `--check` is read-only and returns 1 when anything needs review.
- `--output` writes only when all highlights are eligible. It returns 1 when review prevents export. Existing files are never replaced.
- `--locations` adds input positions, context flags and the possible edited range where available. No selected text is printed. Positions and counts can still be sensitive.
- `--verbatim` requires the selected words and whitespace to be identical. The surrounding context still uses whitespace folding. This check can tighten a workflow without moving highlights.
- Invalid arguments, data or files and write failures return 2. Keep inputs local and use a new path in a trusted directory.

## Matching rules

1. Verify the original selection before looking at the revision. If both a position and a quote are supplied, they must agree. A quote without a position must identify one range in the original using any supplied prefix and suffix.
2. Find exact sequences, including overlaps, in a search copy where each whitespace run occupies one space. Preserve the mapping to the actual characters. Case, decimal points, punctuation and Unicode composition are significant.
3. Compare both sides of the selection. A repeated quote can have one compatible context. If the original had identical copies and only one survives, the survivor may be the wrong one. An unchanged document can keep the exact original offset. An isolated word or number cannot move into the middle of another word or number.
4. If there is no compatible quote, two sufficiently long surrounding phrases may identify a gap. The gap must be unique, bounded and within one paragraph. It is a review hint. It can never be used as an automatic replacement.
5. Block ambiguous locations, text changes, missing passages, excessively long matches and two highlights trying to move to one range. In the app, a person can explicitly select text in the revision. Verbatim mode also applies to that choice. The CLI accepts no manual choices.

The [core](../src/anchor.cjs) uses linear substring matching per search. The checks can flag a legitimate quote whose neighboring words changed. Conversely, matching words and context do not establish that an author, measurement or conclusion is correct.

## Web Annotation subset

The [example file](../examples/highlights.jsonld) is a [Web Annotation](https://www.w3.org/TR/annotation-model/) page. Each item targets one plaintext document with a [TextQuoteSelector](https://www.w3.org/TR/annotation-model/#text-quote-selector) and a [TextPositionSelector](https://www.w3.org/TR/annotation-model/#text-position-selector).

- Import one annotation, a list, an `AnnotationPage.items` array or a compatible `rows` array. A one-item `target` array is supported. The target needs a source string or object with an `id`, plus a text quote, a text position or both. All highlights must be from one source. Other selector types cannot identify a range on their own. Refined text selectors and duplicate ranges are refused.
- Supply the same extracted plain text. An HTML page’s DOM, PDF coordinates, XPath and page-level fragments are outside this tool. Markdown is treated as literal text. Some apps count UTF-16 units or change whitespace during extraction. Conflicting coordinates or context fail the import. Reselect the text against a trusted original.
- A single UTF-8 BOM is removed. CRLF and bare CR become LF. Positions start at zero, count Unicode code points and exclude the end. Displayed lines and columns start at one. Avoid dividing a combining sequence or emoji. Manual selections trim outer whitespace. Imported highlights must have none.
- New highlights use at most 32 neighboring code points on either side within a paragraph. The exported `ni:///sha-256;…` identifier is derived from the plain text using the [Named Information URI](https://www.rfc-editor.org/rfc/rfc6920) format. Local imports verify it. Another source identifier only groups records and is never dereferenced. It cannot establish authenticity.
- The app uses a fixed subset of JSON directly. It never fetches a JSON-LD context or source URL. It creates new, body-free highlights without original comments, identifiers, authors, tags or URLs. It cannot serve as a backup of an annotation service.
- In the browser, **Counts only** keeps the original automatic counts. After manual choices, `reviewedByHand` and `remaining` describe the current session. The annotation file contains the text you approved. Your private source and surrounding text can still identify a document.

Each text fits 2,000,000 UTF-8 bytes. Annotation JSON fits 4,000,000 bytes and 64 nested levels. Use 1–120 distinct highlights, each up to 4,096 code points and at most 180,000 in total. Imported prefixes and suffixes can have up to 512 code points each. A search budget limits scan work to 120 million UTF-16 units and 20,000 found positions per phase. Split large or highly repetitive inputs when necessary.

## Python handoff

The original replay CLI checks citations in two answers. It can produce the exact two files needed to review a selected source in the browser.

```sh
python duet.py examples/bench-packet.json --replay examples/bench-replay.json --export-highlights S1 bench
node anchors.cjs bench/original.txt examples/resolved.txt bench/highlights.jsonld --check
```

The [packet](../examples/bench-packet.json) has two sources. The [answers](../examples/bench-replay.json) have six direct quotations from S1. Two references select the same passage. The new directory gets the entire normalized S1 excerpt and five distinct highlights. Open `original.txt` in the app, load `highlights.jsonld`, then choose the revision.

Try the [ambiguous answer](../examples/both-runs.json) separately.

```sh
python duet.py examples/bench-packet.json --replay examples/both-runs.json --counts-only --check --require-unique
```

The command returns 1. “Exposure was 15 ms.” occurs in both the control and trial. The [longer quote](../examples/quoted-run.json) includes the trial label and surrounding sentence, so it can be located uniquely. Inspect the source before adding any context to a quotation.

Export is a separate offline operation. No direct quote from the selected source, any missing quote or a repeated one blocks the entire export with exit 1. Malformed input or an existing destination returns 2. The export does not evaluate claims about other sources. Never share the full excerpt without permission.
