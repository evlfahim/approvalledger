import { z } from 'zod';

export const SCHEMA_VERSION = 1;

export const outcomeSchema = z.enum(['approved', 'denied', 'failed']);

export const entrySchema = z.object({
  version: z.literal(SCHEMA_VERSION),
  id: z.string().min(1),
  agent: z.string().min(1),
  tool: z.string().min(1),
  action: z.string().min(1),
  approver: z.string().min(1),
  timestamp: z.string().datetime({ offset: true }),
  cost: z.number().finite().nonnegative(),
  outcome: outcomeSchema,
  prevHash: z.string().length(64),
  hash: z.string().length(64),
});

export type LedgerEntry = z.infer<typeof entrySchema>;

export type NewEntry = Omit<LedgerEntry, 'version' | 'id' | 'prevHash' | 'hash'>;
