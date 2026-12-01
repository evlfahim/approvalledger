# ApprovalLedger

Local-first, append-only ledger that records who approved what agent/tool action, the cost and outcome — so approvals are auditable instead of buried in chat.

## Why it is better than chat

- Chat threads make approvals unverifiable; ApprovalLedger keeps an append-only, hash-chained JSONL trail.
- No accounts, no network, no paid services — plain files you can back up and diff.
- Schema-versioned entries with deterministic replay and byte-identical export for audit.

## Layout

```
packages/core             @approvalledger/core — library (schema, hash chain, policy, export)
packages/cli              @approvalledger/cli  — `approvalledger` binary
packages/vscode-extension VS Code webview panel (thin shell over the CLI)
```

## Requirements

- Node.js >= 20
- npm >= 10

## Install & build

```sh
npm install
npm run build
```

## Run the CLI

The CLI is available via the workspace bin (`node packages/cli/dist/cli.js ...`) or after `npm install` as `approvalledger`.

```sh
# Record an approval
node packages/cli/dist/cli.js record \
  --agent coder --tool shell --action "npm test" \
  --approver alice --cost 0.42 --outcome approved
# On success, record prints the full entry JSON to stdout (version, id, agent, tool,
# action, approver, timestamp, cost, outcome, prevHash, hash). Exit 2 on bad input.

# List entries
node packages/cli/dist/cli.js list
node packages/cli/dist/cli.js list --json

# Verify the hash chain
node packages/cli/dist/cli.js verify
# Output: entries: N, corrupt lines: M, then "verify: OK" / "verify: FAILED" / "verify: MISSING"
# Missing ledger exits 1; empty ledger is OK with entries: 0; corrupt lines are counted and reported

# Check budget/policy for an agent (exit 1 on deny)
node packages/cli/dist/cli.js check --agent coder --cost 0.50 --budget 5.00

# Export (deterministic, byte-identical)
node packages/cli/dist/cli.js export --format csv
node packages/cli/dist/cli.js export --format markdown

# Deterministic replay summary
node packages/cli/dist/cli.js replay
```

All commands accept `--ledger <path>` (default: `ledger.jsonl`, or `$APPROVALLEDGER_LEDGER`).

Every command supports `--help` (e.g. `approvalledger record --help`) for per-command usage, options and exit codes.

### Exit codes

- `0` success
- `1` verify failed / missing ledger / policy deny
- `2` bad input or usage error

## Library usage

```ts
import { appendEntry, readEntries, verifyLedger, evaluatePolicy, toCsv, toMarkdown, replay } from '@approvalledger/core';
```

## VS Code extension

`packages/vscode-extension` is a thin webview panel that shells out to the CLI.

- Command: `ApprovalLedger: Open Panel`
- The panel runs `approvalledger list --json` and renders the entries.

### Plugin-wrapping guide

1. Build the workspace (`npm install && npm run build`).
2. Open `packages/vscode-extension` in VS Code and press F5 (or run `code --extensionDevelopmentPath=packages/vscode-extension`).
3. Run the command `ApprovalLedger: Open Panel` from the Command Palette.
4. To package: `npm run build` in the extension folder, then use `vsce package` (install `@vscode/vsce`) from `packages/vscode-extension`.
5. The extension resolves the CLI at `packages/cli/dist/cli.js` relative to its own `dist/` folder; keep the workspace layout intact or set the CLI path accordingly.

## Tests

```sh
npm test          # vitest, all packages
npm run typecheck
```

## Data format

Each entry is a JSON object (one per line) with: `version`, `id`, `agent`, `tool`, `action`, `approver`, `timestamp`, `cost`, `outcome` (`approved|denied|failed`), `prevHash`, `hash`. The `hash` is a SHA-256 over the canonical JSON of the entry without `hash`; `prevHash` links to the previous entry, forming a verifiable chain.
