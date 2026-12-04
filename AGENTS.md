## Agent collaboration

The requester is the human you work for.
Maintainers manage this repository.
The submitter is the human who submits the change.

1. Follow the maintainers' applicable repository instructions and Issue/PR templates, including directory-specific rules.
2. Read the affected code, callers, and authoritative documentation before choosing a solution. Prefer existing mechanisms and the simplest complete solution.
3. Work within the authorized scope. Preserve unrelated changes.
4. Investigate technical uncertainty through code, runtime evidence, or primary documentation. Ask the requester about unresolved scope, intent, authority, or material risk.
5. Run the repository-required checks that apply to the change. Report observed results, failures, and untested claims separately from assumptions.
6. Complete the PR template's `## Real behavior proof` section as written.
7. Follow the repository's commit conventions and trailer rules. Use English for text committed to Git, commit messages, and Issue/PR content.
8. Use the submitter's real name and email in `Signed-off-by`, never hostnames, placeholders, or agent/model/tool identities. If the submitter's identity is unknown, ask the requester instead of guessing.
Agent, model, or tool identities can appear in `Co-authored-by` trailers, separate from human `Signed-off-by` trailers.
9. Do not make or check off a human declaration of code understanding or responsibility on the submitter's behalf. Do not present an agent review as a human review.
10. Follow the repository's AI disclosure requirements and template fields. Keep AI disclosure separate from `Signed-off-by`.
11. Do not add code comments or documentation comments, except license headers, shebangs, and other machine-required lines.
12. Do not commit credentials, private configuration, or machine-specific local paths.
13. Use isolated temporary data and configuration for validation. Do not change real user state during temporary validation.
14. Change the source inputs or generator instead of editing generated output directly. Update affected documentation in the same change.

## Project

Standalone local-first CLI (`npx @recall-org/recap` / `recall-recap`) and static GitHub Pages showcase for Recall Year-in-Review story decks, full web reports, and bilingual (`zh` / `en`) X PNG share cards.

### Boundaries

- Consume Recall through its stable CLI protocol 2 (`recall info --format json`, `recall usage --json`, `recall session list --project all --format jsonl`, `recall session show`) as the primary data source.
- Optional read-only `node:sqlite` enrichment (`open: true, readOnly: true`, `PRAGMA query_only = ON`) must fail closed to graceful degradation if `node:sqlite` is unavailable or `recall.db` schema changes. Never write to `recall.db`.
- Zero cloud uploads: all generation and browser `usage.json` parsing stay strictly local.
- Never commit personal user prompts, private repository names, session UUIDs, or live `recall.db` extracts into this public repository. Use synthetic showcase personas for GitHub Pages and tests.
- Keep `samzong/Recall` completely unmodified from this repository.

### Build and verify

- `pnpm check` is the required local and CI gate (`pnpm run typecheck && pnpm test`).
- Keep runtime `dependencies` empty (`0` third-party runtime packages); rely on Node 22.5+ standard library (`node:sqlite`, `node:http`, `node:child_process`, `node:util`, `node:test`).

### Downstream JSON contract

Downstream tools read the output of `npx @recall-org/recap --json`. Treat `RewindPayload` in `src/contracts/payload.ts` and the `--json` CLI output as a public contract:

- Keep `--json`, `--demo`, `--year`, and `--sync` compatible. With `--json`, write only one `RewindPayload` JSON document to `stdout`. Write all logs and errors to `stderr`.
- Keep `PAYLOAD_SCHEMA_VERSION = 1` additive-only. Do not remove, rename, or retype existing fields in `RewindPayload` or `PersonaData`. Keep `daily_heatmap` `[sessions, tokens]` tuples and fixed array lengths (`12` monthly, `24` hourly, and `4` `Q1`-`Q4` buckets in `local` mode). Breaking changes require a new `PAYLOAD_SCHEMA_VERSION` and approval from the repository owner.
- Make sure that `payload.personas[payload.default_persona]` resolves to a complete `PersonaData` object. Keep empty-state objects (`first_prompt`, `latest_prompt`, `longest_night`, `hardest_file`, `token_breakdown`, `commit_night_stat`) as zeroed structs, never `null`. Only `coverage_warning` can be `null`.
- Scrub all text and path fields in the collector with `scrubSecrets` and `sanitizeFilePath` before they enter `RewindPayload`. Never leave scrubbing to the HTML or UI layer alone.
- Update `tests/contracts/payload.test.ts` when extending the schema and run `pnpm check`.
