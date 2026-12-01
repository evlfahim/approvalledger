export const CORE_VERSION = '0.1.0';

export interface LedgerEntry {
  id: string;
  agent: string;
  tool: string;
  action: string;
  approver: string;
  timestamp: string;
  cost: number;
  outcome: 'approved' | 'denied' | 'failed';
}

export function createEntry(partial: Omit<LedgerEntry, 'id'>): LedgerEntry {
  return { ...partial, id: `${partial.timestamp}:${partial.agent}:${partial.tool}:${partial.action}` };
}
