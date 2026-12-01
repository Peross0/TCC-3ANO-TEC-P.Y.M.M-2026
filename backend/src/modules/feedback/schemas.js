import { z } from 'zod';

export const CATEGORIES = ['SUGGESTION', 'CRITICISM', 'PROBLEM', 'PRAISE', 'OTHER'];
export const STATUSES = ['PENDING', 'IN_REVIEW', 'ANSWERED', 'DONE'];

const idParams = z.object({ id: z.coerce.number().int().positive() });

export const createFeedbackSchema = z.object({
  body: z.object({
    category: z.enum(CATEGORIES, { message: 'Selecione uma categoria válida.' }),
    subject: z.string().trim().min(3, 'O assunto deve ter pelo menos 3 caracteres.').max(150, 'O assunto deve ter no máximo 150 caracteres.'),
    message: z.string().trim().min(10, 'A mensagem deve ter pelo menos 10 caracteres.').max(3000, 'A mensagem deve ter no máximo 3000 caracteres.'),
  }),
});

export const feedbackParamsSchema = z.object({ params: idParams });

export const adminListSchema = z.object({
  query: z.object({
    user_type: z.enum(['CANDIDATE', 'RECRUITER']).optional(),
    status: z.enum(STATUSES).optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  }),
});

export const updateStatusSchema = z.object({
  params: idParams,
  body: z.object({ status: z.enum(STATUSES, { message: 'Status inválido.' }) }),
});

export const respondSchema = z.object({
  params: idParams,
  body: z.object({
    response: z.string().trim().min(2, 'Escreva uma resposta.').max(3000, 'A resposta deve ter no máximo 3000 caracteres.'),
    status: z.enum(['ANSWERED', 'DONE']).default('ANSWERED'),
  }),
});
