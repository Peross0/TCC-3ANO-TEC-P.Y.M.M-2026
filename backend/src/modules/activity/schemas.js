import { z } from 'zod';
import { CATEGORIES } from './service.js';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use o formato AAAA-MM-DD.');

export const listActivitiesSchema = z.object({
  query: z.object({
    account_type: z.enum(['CANDIDATE', 'RECRUITER']).optional(),
    category: z.enum(CATEGORIES).optional(),
    search: z.string().trim().max(100).optional(),
    date_from: isoDate.optional(),
    date_to: isoDate.optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(25),
  }),
});
