# @recall-org/recap

`@recall-org/recap` generates a local-first AI coding year-in-review for [Recall](https://github.com/samzong/Recall). It builds an 8-card mobile-first Recap Story Deck, a 7-chapter desktop web report, and bilingual (`zh` and `en`) PNG share cards for X.

Try the interactive public showcase at [https://recall-org.github.io/recap/](https://recall-org.github.io/recap/).

## Quick start

Install Node.js 22.5 or newer and the Recall CLI before you run `@recall-org/recap`.

1. Install Recall and index your local coding sessions:

```bash
brew install samzong/tap/recall && recall sync --project all
```

2. Run the recap CLI to start a local preview on `127.0.0.1`:

```bash
npx @recall-org/recap
```

3. If you do not have Recall installed yet, run the synthetic showcase locally:

```bash
npx @recall-org/recap --demo
```

## Recall extension

Recap can also run as a managed Recall extension. It uses the same collector and report code as the npm CLI.
The extension requires Recall 1.0.0 or newer and includes its own Node runtime.
After the first extension release enters the official catalog, install and run it with:

```bash
recall ext install recap
recall recap --year 2026
recall recap --json
```

Until that catalog entry is published, use the npm quick start above.
Recall manages extension upgrades with `recall ext upgrade recap` and removal with `recall ext remove recap`.
Installing the npm package alone does not register an extension with Recall.

## CLI options

The CLI binds the preview server strictly to `127.0.0.1` and uses an ephemeral port by default.

| Flag | Default | Description |
| --- | --- | --- |
| `--year <YYYY>` | Current year | Filter sessions and token usage to the given calendar year. |
| `--port <N>` | `0` | Bind the loopback preview server on `127.0.0.1:<N>`. |
| `--no-open` | `false` | Print the preview URL without opening a browser window. |
| `--sync` | `false` | Run Recall incremental sync before collecting sessions. |
| `--out <path>` | Unset | Write one self-contained HTML file to `<path>` and exit. |
| `--json` | `false` | Write the `RewindPayload` JSON document to stdout and exit. |
| `--lang <zh\|en>` | `zh` | Set the initial interface language (`zh` or `en`). |
| `--demo` | `false` | Render synthetic showcase personas without calling `recall`. |
| `-h`, `--help` | `false` | Print command usage and exit. |
| `-v`, `--version` | `false` | Print the package version from `package.json` and exit. |

## Browser-only `usage.json` preview

If you want to preview your own token, agent, model, and daily heatmap numbers without running the Node CLI, export your Recall usage report locally:

```bash
recall usage --json --project all --time all > usage.json
```

Open [https://recall-org.github.io/recap/](https://recall-org.github.io/recap/) and drop `usage.json` onto the showcase page. The page parses the file inside browser memory with `FileReader` and uploads zero bytes. Prompt bookends, catchphrases, operator corrections, and longest-night timelines require the local CLI because `usage.json` contains aggregate usage data only.

## Privacy and local-first architecture

All data collection, HTML generation, and PNG rendering run on your machine with zero runtime npm dependencies and zero cloud uploads.

- The primary collector reads [Recall](https://github.com/samzong/Recall) through its CLI Protocol 2 commands (`recall info --format json`, `recall usage --json --project all --time all`, `recall session list --project all --all --format jsonl`, and `recall session show`).
- Optional voiceprint enrichment opens `recall.db` strictly in read-only mode (`{ open: true, readOnly: true }` and `PRAGMA query_only = ON`) through the built-in `node:sqlite` module. If `node:sqlite` or `recall.db` is missing, unreadable, or changed, the CLI falls back to CLI-only output.
- A fail-closed scrubber removes API keys, GitHub/AWS/Slack/Google tokens, `Bearer` headers, bare JWTs, PEM private keys, key/value secrets, URL credentials, and inline local home paths before data enters the HTML bundle.

## Development

Run the required checks locally with Node 22.5+ and pnpm:

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm run build:site
```

For a browser smoke test, run `node dist/src/cli.js --demo --no-open --lang en` after the build and open the printed URL.
Use a browser whose default number locale is `de-DE`. The English showcase total must display `3,692` in the cards and web report.
Press Right Arrow, open the web report, then return to the cards. Card 2 must remain selected.
Inspect both PNG ratios and copy the plain-text receipt. Their session totals must display `3,692`, including after a language switch.
Stop the preview with Ctrl+C. This path used synthetic data on December 9, 2026, and passed after the number-format correction.

### Build and validate the Recall extension

Use the official Node.js 26.13.1 distribution for extension builds. Some system packages disable Node single-executable applications.
The npm CLI continues to support Node.js 22.5 or newer.

```bash
pnpm run build:extension
pnpm run verify:extension "$(command -v recall)"
```

The verifier uses a temporary HOME and an empty PATH. It seeds a managed extension installation and imports one synthetic session.
On Windows, run this verifier on a disposable GitHub-hosted runner without an existing Recall data directory.
The verifier queries the Windows roaming folder and redirects the new Recall directory into its sandbox with a temporary junction.
It refuses to replace an existing directory and removes its junction after validation.
It exercises `recall recap --json`, HTML export, and the standalone loopback preview, then removes its temporary data.
It checks for one session, 150 tokens, schema version 1, and an unchanged Recall database.
This path passed on macOS arm64 with Recall 1.0.0 on December 11, 2026.
It validates local dispatch; it does not publish a catalog entry or test a production catalog installation.

CI builds and runs this path on Linux x64, macOS x64, macOS arm64, and Windows x64.
The release workflow validates the tag against `package.json` before building the four extension archives and the npm package.
Each archive contains `recall-recap` or `recall-recap.exe`. The GitHub release also includes `checksums.txt`.
After an authorized stable release, dispatch `catalog-sync.yml` in `recall-org/extensions` with `extension=recap` and its release tag.
Prereleases stay outside the stable extension catalog. Never replace published release assets or reuse a published version.

## License

MIT. See [LICENSE](LICENSE).
