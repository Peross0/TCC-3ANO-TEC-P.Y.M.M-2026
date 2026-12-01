import { Router } from 'express';
import authRoutes from '../modules/auth/routes.js';
import userRoutes from '../modules/users/routes.js';
import candidateRoutes from '../modules/candidates/routes.js';
import recruiterRoutes from '../modules/recruiters/routes.js';
import adminRoutes from '../modules/admin/routes.js';
import messageRoutes from '../modules/messages/routes.js';
import companyRoutes from '../modules/companies/routes.js';

import { feedbackRouter, adminFeedbackRouter } from '../modules/feedback/routes.js';

import { activityLogger } from '../modules/activity/middleware.js';
import activityRoutes from '../modules/activity/routes.js';

export const routes = Router();

routes.use(activityLogger);
routes.use('/auth', authRoutes);
routes.use('/admin/activity-logs', activityRoutes);
routes.use('/feedback', feedbackRouter);
routes.use('/admin/feedbacks', adminFeedbackRouter);
routes.use('/users', userRoutes);
routes.use('/candidates', candidateRoutes);
routes.use('/recruiters', recruiterRoutes);
routes.use('/admin', adminRoutes);
routes.use('/messages', messageRoutes);
routes.use('/companies', companyRoutes);