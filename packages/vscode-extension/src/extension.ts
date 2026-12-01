import * as vscode from 'vscode';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolveCliPath } from './cli-path.js';
import { panelHtml } from './panel-html.js';

const run = promisify(execFile);

export function activate(context: vscode.ExtensionContext): void {
  const disposable = vscode.commands.registerCommand('approvalledger.openPanel', () => {
    const panel = vscode.window.createWebviewPanel(
      'approvalledger',
      'ApprovalLedger',
      vscode.ViewColumn.One,
      { enableScripts: true }
    );
    panel.webview.html = panelHtml();
    panel.webview.onDidReceiveMessage(async (msg: { command?: string }) => {
      if (msg?.command === 'list') {
        const cli = resolveCliPath();
        try {
          const { stdout } = await run('node', [cli, 'list', '--json'], { timeout: 10000 });
          panel.webview.postMessage({ type: 'list', entries: JSON.parse(stdout) });
        } catch (err: any) {
          panel.webview.postMessage({ type: 'error', message: err?.message ?? String(err) });
        }
      }
    });
  });
  context.subscriptions.push(disposable);
}

export function deactivate(): void {}
