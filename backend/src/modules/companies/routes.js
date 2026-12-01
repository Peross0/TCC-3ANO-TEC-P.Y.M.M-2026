import { Router } from 'express';
import { getKnex } from '../../config/database.js';
import { authMiddleware } from '../../middlewares/auth.js';
import { requireRole } from '../../middlewares/requireRole.js';

const router = Router();

router.get('/', authMiddleware, requireRole('CANDIDATE', 'RECRUITER'), async (req, res) => {
  const knex = getKnex();
  const companies = await knex('users')
    .where({ user_type: 'RECRUITER' })
    .whereNull('deleted_at')
    .select(
      'id', 'full_name', 'company_name', 'company_description',
      'company_sector', 'company_location', 'company_logo_url', 'email', 'phone',
    )
    .orderBy('company_name')
    .orderBy('id');

  const applications = req.user.type === 'CANDIDATE'
    ? await knex('interests')
      .join('vacancies', 'interests.vacancy_id', 'vacancies.id')
      .where('interests.user_id', req.user.id)
      .whereNot('interests.origin', 'DEMO')
      .whereNull('vacancies.deleted_at')
      .select(
        'vacancies.user_id as recruiter_id', 'interests.id', 'interests.status',
        'interests.created_at as interested_at', 'vacancies.id as vacancy_id',
        'vacancies.job_title', 'vacancies.location', 'vacancies.contract_type',
        'vacancies.contract_type_override',
      )
      .orderBy('interests.created_at', 'desc')
    : [];

  const applicationsByCompany = new Map();
  for (const application of applications) {
    const { recruiter_id, contract_type_override, ...details } = application;
    const list = applicationsByCompany.get(recruiter_id) || [];
    list.push({ ...details, contract_type: contract_type_override || details.contract_type });
    applicationsByCompany.set(recruiter_id, list);
  }

  res.json({
    companies: companies.map(({ full_name, ...company }) => ({
      ...company,
      company_name: company.company_name || full_name,
      applications: applicationsByCompany.get(company.id) || [],
    })),
  });
});

export default router;
