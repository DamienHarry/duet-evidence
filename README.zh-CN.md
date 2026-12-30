# Duet Evidence

[打开引文核对](https://damienharry.github.io/DamienHarry/demos/duet-evidence/) · [看看省略了什么](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#gaps-zh) · [English](README.md) · [文件格式和算法](docs/Anchors.md) · [MIT](LICENSE)

**试验组从 15 毫秒改成了 18 毫秒，对照组仍然是 15 毫秒。** 只搜旧句子，能找到完全一样的字，却会指向另一场实验。Duet 把原版引文、新版相同上下文中的文字，以及别处的相同句子放在一起，方便核实。

[![原版的 15 毫秒、新版的 18 毫秒和对照组的 15 毫秒分开展示](docs/anchor-zh.png)](https://damienharry.github.io/DamienHarry/demos/duet-evidence/)

## 试一下六条标注

网页无需账号或 API 密钥。可以下载 [index.html](index.html) 的原始文件，或直接在应用中点「离线版」。

1. 打开「新版」。6 条标注中 3 条已定位，另外 3 条分别遇到数字修改、重复段落和附录消失。先看第 3 条的曝光时间，再看第 2 条。两个镜头都保留了 30 帧，只有第二处属于镜头 B。
2. 点「已核对版」。6 条都能定位。勾选「要求逐字一致」，校准读数仍有一处换行差异待复核。
3. 点「核对自己的文本」。打开原版，选中一段文字添加标注，也可以导入 Web Annotation 文件。加载新版，用 J、K 切换引文。遇到多处匹配时检查前后文，必要时在新版重新选择。
4. 全部标注都有去处且没有合并到同一区间后，可以保存整套新版标注。自动判定和人工选择分别计数。未处理完时仍可下载统计。

**分享前检查内容。** 标注文件含引文、附近的文字、位置和由文档生成的标识，导出时不保留原始评论、作者、网址或标签。请保留原始文件。「仅导出统计」省略引文、位置、文件名和文档标识，仍会披露标注数量和状态。

## 两版都能找到的引文，意思还一样吗？

> 这次升级[…]耗电降低了 18%。

[打开车间示例](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#gaps-zh)。初稿与修订稿都能找到前后两段文字，每版都只有一种组合。但把省略的部分读出来，修订稿说升级没有明显效果，省电发生在更换电机后。

[![保留片段用绿色标识，省略内容用浅黄色标识，查找词“更换电机”加下划线。](docs/gaps-zh.png)](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#gaps-zh)

[试试两处匹配](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#readings-zh)。点「上限设为 12」，只能找到初稿。改为 13 就会多出修订稿。选「含查找词」后导出完整标注，可以保留所有被省略的原文。也可以打开[两处省略示例](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#multigap-zh)，逐项查看 4 种组合。

```sh
node omissions.cjs examples/omissions/readings-zh.txt examples/omissions/first-zh.txt examples/omissions/revised-zh.txt --watch examples/omissions/phrase-zh.txt --check
```

该例返回 1，提醒复核。默认统计不含原文、文件名或位置。请用 `[…]` 或 `[...]` 标明有意删节的地方，普通省略号按标点匹配。详见[使用方法与限制](docs/Omissions.md#cn-gaps)。

## 在本机或 CI 核对

在仓库根目录使用 Node.js 22+，无需安装第三方运行依赖。第一条命令查看位置，第二条有 3 个待核对项，按设计返回 1。第三条写入新的标注文件。

```sh
node anchors.cjs examples/original.txt examples/revised.txt examples/highlights.jsonld --locations
node anchors.cjs examples/original.txt examples/revised.txt examples/highlights.jsonld --check
node anchors.cjs examples/original.txt examples/resolved.txt examples/highlights.jsonld --output new.moved.jsonld
```

| 选项 | 行为 |
| --- | --- |
| 不加选项 | 输出统计，成功完成比对就返回 0。 |
| `--check` | 只读，全部已定位返回 0，有待核对项返回 1。 |
| `--output 新文件` | 必须全部通过才写入，遇到待核对项返回 1。不会覆盖已有文件。 |
| `--verbatim` | 引文本身的空格和换行必须逐字一致。 |
| `--locations` | 附加行列和区间，不附原文。 |

无效输入或文件读写失败返回 2。`--check` 和 `--output` 只能选一个。

## 从研究回答导入引文

保留了原来的 Python 重放命令。以下示例全部使用虚构材料，无需调用模型。

```sh
python duet.py example-packet.json --replay example-replay.json --counts-only --check
python duet.py examples/bench-packet.json --replay examples/bench-replay.json --export-highlights S1 bench
node anchors.cjs bench/original.txt examples/resolved.txt bench/highlights.jsonld --check
```

第一条示例故意使用不存在的 S3，返回 1。第二条只导出 S1 原文。两份回答共 6 次直接引用，合并重合位置后有 5 条标注。新建的 `bench` 目录包含**完整来源文本**和标注，未选来源、问题和回答不会被写入。可在网页中打开这两个文件，再导入新版。

- `--require-citations` 要求两份回答各自至少引用一条有摘录的资料。`--require-unique` 要求识别到的直接引文在对应摘录中只出现一次。两个选项都与 `--check` 一起使用。
- 引文形如 `“原句” [S1]` 或 `"原句" [S1]`。报告中的 `first_match` 和 `second_match` 给出前两处匹配，包含互相重叠的情况。试试[出现两次的句子](examples/both-runs.json)和[带上下文的引用](examples/quoted-run.json)。
- 如果所选来源没有直接引文、引文缺失或命中多处，导出会返回 1，不新建目录。先核对原文，必要时在网页中手动选择正确的区间。
- [Source Shelf](https://github.com/DamienHarry/source-shelf-browser) 可从选中的笔记建立资料包。[PaperTrail Bridge](https://github.com/DamienHarry/papertrail-bridge) 把已保存的回答整理成可重放文件。传入对应的 `--inventory` 可区分未知编号和只有题录、没有摘录的来源。
- `--live` 是独立的联网选项，会把资料包发送给两个服务商，可能产生费用。上述网页与重放流程都不使用它。

## 引文怎样定位

先核对原文中的位置、选中文字和前后文，再在新版查找所有出现位置。匹配时可以合并连续空白，大小写、标点、单位和数字仍须吻合。旧位置不能单独证明新版的位置。即使新版只剩一个匹配，也要检查原版里是否有无法区分的副本。两段文字之间出现新读数时只作提示，不会自动接受。

输入应为同一来源的两版 UTF-8 纯文本。每版最多 2 MB，开头的 BOM 会被移除，换行统一为 LF。标注位置从 0 起，按 Unicode 码点计算，结束位置不包含在内。显示的行列从 1 起。支持一个 [W3C 标注页](examples/highlights.jsonld)、标注数组、单条标注或兼容的 `rows` 列表，最多 4 MB、120 条标注，每条最多 4,096 个码点。超长或重复过多时，请分段核对。

网页不会读取远端网址或写入浏览器存储。Markdown 按纯文本读取。PDF 页码、网页 DOM 或图像坐标需要先转换为同一版纯文本中的位置。文字吻合不能证明结论正确，也不能认证作者身份。

## 本地验证

```sh
python -B -m unittest test_duet.py test_highlights.py
node build.cjs --check
node --test anchor.test.cjs build.test.cjs gap.test.cjs
node dev/omission_oracle.cjs
```

修改 [src](src) 后运行 `node build.cjs` 生成单文件页面。可选[浏览器测试](browser_test.py)使用 Python 和 Playwright，覆盖中英文、手工重选、异常处理、Python 导入及下载后重开。
