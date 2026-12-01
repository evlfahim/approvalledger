import type { LedgerEntry } from './schema.js';

export type PolicyDecision = 'allow' | 'ask' | 'deny';

export interface PolicyInput {
  agent: string;
  cost: number;
  budget: number;
  entries: LedgerEntry[];
  /** fraction of budget at which to require human approval (default 0.8) */
  askThreshold?: number;
}

export interface PolicyResult {
  decision: PolicyDecision;
  agent: string;
  budget: number;
  spent: number;
  projected: number;
  reason: string;
}

export function spentForAgent(entries: LedgerEntry[], agent: string): number {
  return entries.filter((e) => e.agent === agent).reduce((sum, e) => sum + e.cost, 0);
}

export function evaluatePolicy(input: PolicyInput): PolicyResult {
  const { agent, cost, budget, entries } = input;
  const askThreshold = input.askThreshold ?? 0.8;
  if (!Number.isFinite(budget) || budget < 0) throw new Error('budget must be a non-negative number');
  if (!Number.isFinite(cost) || cost < 0) throw new Error('cost must be a non-negative number');
  const spent = spentForAgent(entries, agent);
  const projected = spent + cost;
  if (projected > budget) {
    return { decision: 'deny', agent, budget, spent, projected, reason: `projected spend ${projected} exceeds budget ${budget}` };
  }
  if (projected > budget * askThreshold) {
    return { decision: 'ask', agent, budget, spent, projected, reason: `projected spend ${projected} is above ${askThreshold * 100}% of budget ${budget}` };
  }
  return { decision: 'allow', agent, budget, spent, projected, reason: `projected spend ${projected} within budget ${budget}` };
}
