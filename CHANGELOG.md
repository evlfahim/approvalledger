# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-01

### Added

- Append-only JSONL ledger with hash-chained entries (SHA-256 over canonical JSON)
- Schema-versioned entries (zod): agent, tool, action, approver, timestamp, cost, outcome
- CLI commands: `record`, `list`, `verify`, `check`, `export`, `replay`, each with `--help`
- Per-agent budget limits with allow/ask/deny policy evaluation
- Deterministic replay and byte-identical CSV/Markdown export
- Verify reports corrupt-line count and distinguishes missing vs empty ledger
- VS Code webview panel (thin shell over the CLI) with CSP nonce
- Vitest test suite across core, CLI and extension
