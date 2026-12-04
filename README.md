# Duet Evidence

Compare two research answers against one fingerprinted evidence packet. 逐条核对 DeepSeek 与 Kimi 的引用编号和直接引文，可在本地重放。

## Try it

Python 3.9+ and the standard library. Run from this project directory.

```sh
python duet.py example-packet.json --replay example-replay.json
python -m unittest -v
```

The hand-written fixture deliberately invents S3 in one answer. The report flags it, lists S1 as shared and shows which answer cited S2. Direct quotes of the form “text” [S1] are matched against that excerpt with normalized whitespace. Try changing just one word inside a quotation.

## Working with your own data

A packet contains a question and an object mapping source IDs to excerpts you may use. A replay contains one answer string under each provider name, deepseek and kimi. SHA-256 identifies the exact question and excerpts independent of JSON key order. A valid source ID or matching quote alone cannot establish that a conclusion follows. IDs must appear as individual bracketed tokens. Other citation styles, indirect quotes, semantic entailment and paper retrieval are outside this tool. The two models run independently; this project distributes no weights.

For live runs set DEEPSEEK_API_KEY and MOONSHOT_API_KEY in your environment, then run `python duet.py example-packet.json --live --deepseek-model MODEL_ID --kimi-model MODEL_ID` with model IDs enabled on your own accounts. Both providers receive the same packet in two potentially billable requests. The other request may complete even if one fails. Use replay for an offline demonstration. [DeepSeek API](https://api-docs.deepseek.com/api/create-chat-completion/) · [Kimi API](https://platform.kimi.ai/docs/api/chat).

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).

## Project history

[Original project files and history](https://github.com/DamienHarry/DamienHarry/tree/c6c83db4aa981607a092350eeecd2d77cecf84d5/projects/duet-evidence).
