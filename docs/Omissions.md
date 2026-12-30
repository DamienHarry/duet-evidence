# Read the missing words

[Open the two editions](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#gaps) · [Try two omissions](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#multigap) · [中文操作](#cn-gaps) · [Project guide](../README.md)

## One more character can admit a different account

The [workshop notes](../examples/omissions/both.txt) contain two paragraphs that fit the same [abridged quotation](../examples/omissions/readings.txt). The example is fictional. Its purpose is to make every match checkable by eye.

- The [initial report](../examples/omissions/first.txt) reads “The upgrade **alone** cut electricity use by 18%.”
- The [correction](../examples/omissions/revised.txt) reads “The upgrade **had no measurable effect. Replacing the motor** cut electricity use by 18%.”

Both start with “The upgrade” and end with “cut electricity use by 18%.” The omitted strings are 7 and 47 code points long, including the spaces next to the surviving words.

[![Two readings of the same abbreviated quote. The first omission containing the watched phrase requires a cap of 47.](readings-en.png)](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#readings)

1. Choose **Two readings**. Set the maximum per gap to 46. The initial sentence is the only permitted placement.
2. Set it to 47. Choose **Phrase omitted**. You can now see the corrected report. The newly admitted placement omits [the phrase](../examples/omissions/phrase.txt) you looked for.
3. Use 280 and allow paragraph breaks. A third possibility joins the beginning of the first report to the end of the second. It also omits the watched phrase. Going back to the default paragraph rule eliminates that splice.
4. Choose **Correction**. Use **Compare full quote** to pass the current selection from A to the ordinary [highlight review](Anchors.md). The highlighted passage now includes the missing words.
5. In **Two gaps**, the three fragments have four possible placements. Three hide the word “pilot”. Each placement counts once even when it omits the search term twice.

These are questions about the quoted characters. A source may be wrong, a change may be harmless, or a writer may deliberately be quoting only a part of a sentence. Read the passage in context before drawing a conclusion.

## Use your own quotation

Open the single-file app, choose **Omissions**, then **Check your own quote**. Paste a quotation with 2–16 fragments separated by `[…]` or `[...]`. Omit outer quotation marks. A bare ellipsis is literal punctuation. Open or paste a plain-text source in A. Optionally put a revision in B. A search phrase is optional.

The comparison uses UTF-8 text. It removes an initial byte order mark and converts CRLF and CR to LF. For matching only, whitespace runs collapse to a single space, and surrounding whitespace is removed from each fragment and the search phrase. Characters remain case sensitive. Punctuation and combining marks matter. A match can occur inside a word. Text extracted from a PDF may have different line breaks, ligatures or hyphenation. Inspect the actual input.

- A placement assigns each fragment a source interval in the same order as the quotation. Intervals cannot overlap. The same outer endpoints can have several interior placements.
- Each omitted interval begins immediately after one retained fragment and ends before the next. Spaces and punctuation count. Adjacent fragments may leave a zero-length gap, shown as ∅. The per-gap limit is independent of the total number of characters in all omissions.
- By default, all retained fragments and all gaps must fit within a paragraph. A blank line, possibly containing whitespace, is a boundary. A single newline can wrap text inside a paragraph.
- A phrase counts only if it falls entirely inside one gap. An occurrence split by a retained word does not count. Select the group containing the phrase, the group without it, or all placements. The first occurrence in each gap is underlined. Use the arrows or enter a 1-based number to jump. The order is lexicographic by the vector of fragment positions.
- The two minima are independent of the current cap. Each is the smallest integer limit that admits at least one placement of that kind. A missing minimum means no cap can admit that kind under the current paragraph rule.
- Two editions are compared only when each has a single placement. The result checks the omitted strings, including spaces after newline normalization. For ambiguity, inspect the choices in each edition separately. Placement numbers do not imply a correspondence across versions.

## Save and reopen

The counts JSON includes rules, numbers of placements, thresholds and the verdict. It omits the words, offsets, search term, identifiers and file names. Counts and thresholds can still reveal patterns. The **Source text** download is the normalized input. The HTML download is a clean copy of the app.

**Full highlight** creates an [AnnotationPage](https://www.w3.org/TR/annotation-model/) for the complete passage from the first through the last retained character of the displayed placement. It includes the intervening text, nearby context and a document identifier. Use it with the corresponding normalized source. The other view recognizes these quote and position selectors. Clearing the omissions view leaves any copy sent to the highlights view intact. Clear each view or close the tab when done.

## Command line

Run from the repository root with Node.js 22 or 24. No packages are required. Quote and watch files contain plain text. Keep sensitive text out of shell arguments.

```sh
node omissions.cjs examples/omissions/readings.txt examples/omissions/both.txt --watch examples/omissions/phrase.txt --gap 46 --check
node omissions.cjs examples/omissions/readings.txt examples/omissions/both.txt --watch examples/omissions/phrase.txt --gap 47 --check
node omissions.cjs examples/omissions/readings.txt examples/omissions/both.txt --watch examples/omissions/phrase.txt --kind hidden --locations
node omissions.cjs examples/omissions/readings.txt examples/omissions/both.txt --pick 2 --annotation full.jsonld
```

The first check returns 0. The second returns 1. The third shows where the correction appears. The fourth writes a new Web Annotation page. Existing files are never overwritten.

- Provide the quote, original and optional revision in that order. Use `--across` for paragraph breaks. The default `--gap` is 280.
- `--check` reports a missing placement, several placements, a change in omitted words or any placement hiding the watched phrase with exit code 1. Without `--check`, a valid report returns 0 even if attention is needed. Invalid input or a failed export returns 2.
- Use `--locations` for numeric spans or `--show` to include the actual words. The default selection is the first placement in the last edition. `--edition 1` inspects the first text. Offsets start at zero and ends are exclusive. Line and column numbers start at one. All count Unicode code points after newline normalization.
- `--kind hidden` and `--kind clear` require a search phrase and restrict the selection to one group. `--pick N` selects within that group. This does not change the verdict on all placements.
- `--annotation FILE` requires an explicit `--pick` if several placements are eligible. It cannot be combined with `--check`. To replay the example against the same original source, use `node anchors.cjs examples/omissions/both.txt examples/omissions/both.txt full.jsonld --check`.

The Python answer checker handles contiguous quotations. It does not silently interpret bracketed ellipses. Use this separate command when you intend to allow omissions.

## Implementation and tests

The [matcher](../src/gaps.cjs) builds a sorted list of occurrences for each fragment. At a given cap, possible starts of the next fragment form a contiguous interval. The first complete occurrence of the search phrase after the current fragment splits that interval into two parts. A backwards pass with prefix sums counts all paths and those still clear of the phrase. The difference counts the paths with at least one hit. Counts use integers of arbitrary precision. Binary search on the sums retrieves a chosen path without materializing all paths.

A separate forward pass tracks two reachable states at each occurrence. For each right endpoint, the most recent complete search phrase tells us which earlier positions would hide it. Moving the cap upwards only adds placements. Binary search for each state's first feasible cap works even when there is no match at the current setting.

Text is limited to 2,000,000 bytes per edition, the quotation to 8,192 code points and the search phrase to 512. Each edition has a budget of 80,000 literal occurrences including watch hits. A Web Annotation requires a passage of at most 4,096 code points. Try a more distinctive fragment or a shorter excerpt when a limit is reached.

```sh
node --test gap.test.cjs
node dev/omission_oracle.cjs 35000
python gap_browser.py
```

The independent oracle brute-forces every valid path in small generated texts. It checks count, rank, exact offsets, the first hidden occurrence and both thresholds. The optional Playwright test serves the HTML in memory and exercises the CLI, both languages, saved copies, stale file reads and handoff to Highlights. Set `TEST_ENGINE` to `chromium`, `firefox` or `webkit`.

## <a name="cn-gaps"></a>中文操作

[打开两处匹配](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#readings-zh) · [查看中文示例的原始文本](../examples/omissions/both-zh.txt)

![上限为 12 和 13 时出现的两种结果。筛选含查找词的组合后可以看到省略的“更换电机”。](readings-zh.png)

1. 选择「引文省略」。用 `[…]` 或 `[...]` 分开引文中保留的 2 至 16 个片段，外面不要加引号。粘贴原文 A，可选填修订稿 B。按「核对引文」。
2. 默认不能跨越空行。每处上限为 280 个字符，包含空格和标点。统一换行后按 Unicode 码点计数。片段按顺序出现，互不重叠。匹配时合并连续空白，大小写与标点需一致。
3. 在中文示例中，原稿省略的是“使六个工位合计”，共 7 个字符。修订稿省略的是“没有明显效果。更换电机后，”，共 13 个字符。即使当前上限只容许一种解释，页面也能给出另一种解释首次出现的上限。
4. 输入“更换电机”，选择「含查找词」。查找词必须完整落在同一处省略中。每种组合计一次，每处标记首个命中。可输入序号跳转。命中只表示文字位置，仍需阅读上下文判断。
5. 两版各有一种组合时才逐字比较省略内容。「核对完整引文」将原稿中选中的整段文字送到标注迁移页面。「完整标注」会导出被省去的原文、相邻文字和位置。只分享数量时选「统计 JSON」。两个页面分别清空。
6. 命令行用 `--check` 可在不存在匹配、存在多种组合、省略内容变化或存在省去查找词的组合时返回 1。默认报告不含文字与位置。`--locations` 添加位置，`--show` 会写出原文。`--annotation` 只能新建文件。
