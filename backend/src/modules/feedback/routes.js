import { Router } from 'express';
import * as controller from './controller.js';
import * as schemas from './schemas.js';
import { authMiddleware } from '../../middlewares/auth.js';
import { requireRole } from '../../middlewares/requireRole.js';
import { validate } from '../../middlewares/validate.js';

export const feedbackRouter = Router();
feedbackRouter.use(authMiddleware);
feedbackRouter.post('/', requireRole('CANDIDATE', 'RECRUITER'), validate(schemas.createFeedbackSchema), controller.create);
feedbackRouter.get('/mine', requireRole('CANDIDATE', 'RECRUITER'), controller.listOwn);
feedbackRouter.get('/mine/:id', requireRole('CANDIDATE', 'RECRUITER'), validate(schemas.feedbackParamsSchema), controller.getOwn);

export const adminFeedbackRouter = Router();
adminFeedbackRouter.use(authMiddleware, requireRole('ADMIN'));
adminFeedbackRouter.get('/', validate(schemas.adminListSchema), controller.listAdmin);
adminFeedbackRouter.post('/notifications/retry', controller.retryNotifications);
adminFeedbackRouter.get('/:id', validate(schemas.feedbackParamsSchema), controller.getAdmin);
adminFeedbackRouter.patch('/:id/status', validate(schemas.updateStatusSchema), controller.updateStatus);
adminFeedbackRouter.put('/:id/response', validate(schemas.respondSchema), controller.respond);
