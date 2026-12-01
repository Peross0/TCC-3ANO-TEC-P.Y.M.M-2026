import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.js';
import { requireRole } from '../../middlewares/requireRole.js';
import { validate } from '../../middlewares/validate.js';
import { listActivitiesSchema } from './schemas.js';
import { listActivities } from './service.js';

// Somente leitura: não existe rota para alterar ou excluir registros.
const router = Router();
router.use(authMiddleware, requireRole('ADMIN'));
router.get('/', validate(listActivitiesSchema), async (req, res) => {
  res.json(await listActivities(req.validated.query));
});

export default router;
