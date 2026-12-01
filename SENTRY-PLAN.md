# ApprovalLedger

> A local-first, append-only ledger that records who approved what agent/tool action, the cost and outcome, so approvals are auditable instead of buried in chat.

Task: ApprovalLedger: local-first approval ledger for agent/tool actions recording who approved what, cost and outcome, better than chat by making approvals auditable, later a VS Code plugin #productivity #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- chat threads where approvals are unverifiable
- diurnix (policy engine but no portable auditable ledger)
- monomem (sealed notes but no cost/outcome tracking)
- ledgerforge (money-focused, not agent-action focused)

## Features
- Append-only JSONL ledger with hash-chained entries (verifiable audit trail)
- Schema-versioned entries recording agent, tool, action, approver, timestamp, cost, outcome
- CLI to record, list, verify and export approvals
- Spending/budget limits per agent with ask/deny/allow policy
- Deterministic replay and byte-identical export for audit
- Local-first: no network, no accounts, plain files
- VS Code webview panel as the UI, core logic in a separate package

## Stack
TypeScript/Node (core library + CLI), plain web/HTML webview for VS Code, JSONL storage, no paid services

## Becoming a plugin
VS Code extension: core logic lives in a standalone @approvalledger/core package (CLI + library); the extension is a thin webview panel that calls the core via child process or bundled module

## Steps
- [x] 1. Scaffold npm workspace with core package and CLI, add vitest, run npm test
- [x] 2. Define entry schema (zod) and JSONL append/read/verify with hash chain, add tests
- [x] 3. Implement CLI record/list/verify commands, add integration tests
- [x] 4. Add per-agent budget and policy (allow/ask/deny) evaluation, add tests
- [x] 5. Add export command (CSV/Markdown) and deterministic replay, add tests
- [x] 6. Add VS Code extension scaffold (package.json, webview panel) that shells out to the CLI, add smoke test
- [x] 7. Write README with run instructions and plugin-wrapping guide, run full test suite
- [x] 8. Remove committed cli.js/cli.d.ts from packages/cli/src and ensure dist/ is gitignored
- [x] 9. Add a proper CSP meta tag with a random nonce (not Date.now()) to the webview HTML
- [ ] 10. Make verify report corrupt-line count and distinguish missing ledger from empty ledger (non-zero exit or explicit warning)
- [ ] 11. Add per-command --help output and document record's stdout output in the README
