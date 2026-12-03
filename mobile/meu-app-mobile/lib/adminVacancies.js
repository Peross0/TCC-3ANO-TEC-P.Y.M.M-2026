export async function loadAdminVacancies(apiFetch) {
  const vacancies = [];
  let page = 1;
  let totalPages;

  do {
    const data = await apiFetch(`/admin/vacancies?status=OPEN&limit=50&page=${page}`);
    if (!Array.isArray(data.vacancies) || !Number.isInteger(data.pagination?.totalPages) || data.pagination.totalPages < 0) {
      throw new Error("O servidor retornou uma lista de vagas inválida.");
    }
    vacancies.push(...data.vacancies);
    totalPages = data.pagination.totalPages;
    page += 1;
  } while (page <= totalPages);

  return vacancies.filter((vacancy) => !vacancy.deleted_at);
}

export function filterAdminVacancies(vacancies, filters, search) {
  const text = (value) => String(value || "").toLocaleLowerCase("pt-BR");
  const includes = (value, query) => text(value).includes(text(query).trim());
  const query = search.trim();

  return vacancies.filter((vacancy) => {
    const location = text(vacancy.location);
    const contractType = vacancy.contract_type_override || vacancy.contract_type;
    return (
      (!query || [
        vacancy.job_title, vacancy.company_name, vacancy.company_sector,
        vacancy.job_description, vacancy.requirements, vacancy.benefits, vacancy.location,
      ].some((value) => includes(value, query))) &&
      (!filters.workModels.length || filters.workModels.includes(vacancy.work_model)) &&
      (!filters.contractTypes.length || filters.contractTypes.includes(contractType)) &&
      (!filters.experienceLevels.length || filters.experienceLevels.includes(vacancy.experience_level)) &&
      (!filters.workSchedules.length || filters.workSchedules.includes(vacancy.work_schedule)) &&
      (!filters.salaryMin || (vacancy.salary_max != null && Number(vacancy.salary_max) >= Number(filters.salaryMin))) &&
      (!filters.salaryMax || (vacancy.salary_min != null && Number(vacancy.salary_min) <= Number(filters.salaryMax))) &&
      (!filters.city.trim() || includes(location, filters.city)) &&
      (!filters.state.trim() || location.endsWith(` - ${text(filters.state).trim()}`)) &&
      (!filters.sector.trim() || includes(vacancy.company_sector, filters.sector))
    );
  });
}
