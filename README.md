# ApprovalLedger

A local-first, append-only ledger that records who approved what agent/tool action — the cost and outcome — so approvals are auditable instead of buried in chat.

> No network, no accounts, no paid services. Plain JSONL files you can back up, diff and verify.

## Why it is better than the alternatives

| Tool | What it does | What it misses |
| --- | --- | --- |
| Chat threads | Approvals live in messages | Unverifiable, unstructured, no cost/outcome tracking |
| diurnix | Policy engine | No portable, auditable ledger |
| monomem | Sealed notes | No cost/outcome tracking |
| ledgerforge | Money-focused ledger | Not agent-action focused |
| **ApprovalLedger** | Append-only, hash-chained, schema-versioned ledger of agent/tool approvals | — |

## Features

- Append-only JSONL ledger with hash-chained entries (verifiable audit trail)
- Schema-versioned entries: agent, tool, action, approver, timestamp, cost, outcome
- CLI to record, list, verify, check (budget/policy), export and replay
- Per-agent budget limits with allow/ask/deny policy
- Deterministic replay and byte-identical CSV/Markdown export
- Local-first: no network, no accounts, plain files
- VS Code webview panel as the UI, core logic in a separate package

## Install & build

Requires Node.js >= 20 and npm >= 10.

```sh
npm install
npm run build
```

## Run the CLI

The CLI is available via the workspace bin (`node packages/cli/dist/cli.js ...`) or as `approvalledger` after install.

```sh
# Record an approval (prints the full entry JSON to stdout on success)
node packages/cli/dist/cli.js record \
  --agent coder --tool shell --action "npm test" \
  --approver alice --cost 0.42 --outcome approved

# List entries
node packages/cli/dist/cli.js list
node packages/cli/dist/cli.js list --json

# Verify the hash chain (reports entries, corrupt lines; exit 1 if missing/failed)
node packages/cli/dist/cli.js verify

# Check budget/policy for an agent (exit 1 on deny)
node packages/cli/dist/cli.js check --agent coder --cost 0.50 --budget 5.00

# Export (deterministic, byte-identical)
node packages/cli/dist/cli.js export --format csv
node packages/cli/dist/cli.js export --format markdown

# Deterministic replay summary
node packages/cli/dist/cli.js replay
```

All commands accept `--ledger <path>` (default: `ledger.jsonl`, or `$APPROVALLEDGER_LEDGER`) and `--help` for per-command usage, options and exit codes.

### Exit codes

- `0` success
- `1` verify failed / missing ledger / policy deny
- `2` bad input or usage error

## Library usage

```ts
import {
  appendEntry, readEntries, verifyLedger, evaluatePolicy,
  toCsv, toMarkdown, replay,
} from '@approvalledger/core';
```

## VS Code extension

`packages/vscode-extension` is a thin webview panel that shells out to the CLI.

- Command: `ApprovalLedger: Open Panel`
- The panel runs `approvalledger list --json` and renders the entries.

### Plugin-wrapping guide

1. Build the workspace (`npm install && npm run build`).
2. Open `packages/vscode-extension` in VS Code and press F5 (or run `code --extensionDevelopmentPath=packages/vscode-extension`).
3. Run `ApprovalLedger: Open Panel` from the Command Palette.
4. To package: `npm run build` in the extension folder, then `vsce package` (install `@vscode/vsce`) from `packages/vscode-extension`.
5. The extension resolves the CLI at `packages/cli/dist/cli.js` relative to its own `dist/` folder; keep the workspace layout intact or set the CLI path accordingly.

## Tests

```sh
npm test          # vitest, all packages
npm run typecheck
```

## Data format

Each entry is a JSON object (one per line) with: `version`, `id`, `agent`, `tool`, `action`, `approver`, `timestamp`, `cost`, `outcome` (`approved|denied|failed`), `prevHash`, `hash`. The `hash` is a SHA-256 over the canonical JSON of the entry without `hash`; `prevHash` links to the previous entry, forming a verifiable chain.

## Repository layout

```
packages/core             @approvalledger/core — library (schema, hash chain, policy, export)
packages/cli              @approvalledger/cli  — `approvalledger` binary
packages/vscode-extension VS Code webview panel (thin shell over the CLI)
```
