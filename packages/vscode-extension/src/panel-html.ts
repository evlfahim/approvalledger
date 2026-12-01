import { randomBytes } from 'node:crypto';

export function generateNonce(): string {
  return randomBytes(16).toString('base64');
}

export function panelHtml(nonce: string = generateNonce()): string {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>ApprovalLedger</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>body{font-family:var(--vscode-font-family);padding:12px;color:var(--vscode-foreground);}table{border-collapse:collapse;width:100%;}td,th{border:1px solid var(--vscode-panel-border);padding:4px 6px;text-align:left;font-size:12px;}</style>
</head><body>
<h2>ApprovalLedger</h2>
<button id="refresh">Refresh</button>
<pre id="out">Loading…</pre>
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  const out = document.getElementById('out');
  function load(){ vscode.postMessage({command:'list'}); }
  document.getElementById('refresh').addEventListener('click', load);
  window.addEventListener('message', (e) => {
    const m = e.data;
    if (m.type === 'list') {
      const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const rows = (m.entries||[]).map(e => '<tr><td>'+esc(e.timestamp)+'</td><td>'+esc(e.agent)+'</td><td>'+esc(e.tool)+'</td><td>'+esc(e.approver)+'</td><td>'+esc(e.cost)+'</td><td>'+esc(e.outcome)+'</td></tr>').join('');
      out.innerHTML = '<table><thead><tr><th>time</th><th>agent</th><th>tool</th><th>approver</th><th>cost</th><th>outcome</th></tr></thead><tbody>'+rows+'</tbody></table>';
    } else if (m.type === 'error') { out.textContent = 'Error: ' + m.message; }
  });
  load();
</script></body></html>`;
}
