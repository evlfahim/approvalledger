# ApprovalLedger VS Code extension

Thin webview panel that shells out to the `@approvalledger/cli` binary.

- Command: `ApprovalLedger: Open Panel`
- The panel runs `approvalledger list --json` and renders the entries.
- Core logic lives in `packages/core`; the CLI in `packages/cli`.

## Build

```sh
npm run build
```

## Smoke test

```sh
npx vitest run packages/vscode-extension
```
