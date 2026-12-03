import assert from "node:assert/strict";
import test from "node:test";
import { filterAdminVacancies, loadAdminVacancies } from "./adminVacancies.js";

const emptyFilters = {
  workModels: [],
  contractTypes: [],
  experienceLevels: [],
  workSchedules: [],
  salaryMin: "",
  salaryMax: "",
  city: "",
  state: "",
  sector: "",
};

test("loads all admin pages and excludes deleted vacancies", async () => {
  const paths = [];
  const vacancies = await loadAdminVacancies(async (path) => {
    paths.push(path);
    return paths.length === 1
      ? { vacancies: [{ id: 1 }, { id: 2, deleted_at: "2026-01-01" }], pagination: { totalPages: 2 } }
      : { vacancies: [{ id: 3 }], pagination: { totalPages: 2 } };
  });
  assert.deepEqual(vacancies.map((vacancy) => vacancy.id), [1, 3]);
  assert.deepEqual(paths, [
    "/admin/vacancies?status=OPEN&limit=50&page=1",
    "/admin/vacancies?status=OPEN&limit=50&page=2",
  ]);
});

test("surfaces API errors and invalid pagination", async () => {
  await assert.rejects(loadAdminVacancies(async () => { throw new Error("Acesso negado"); }), /Acesso negado/);
  await assert.rejects(loadAdminVacancies(async () => ({ vacancies: [] })), /inválida/);
});

test("filters admin vacancies using search and advanced filters", () => {
  const vacancies = [
    {
      id: 1, job_title: "Desenvolvedor", company_sector: "Tecnologia",
      location: "São Paulo - SP", work_model: "REMOTE", contract_type: "CLT",
      contract_type_override: "APPRENTICE", experience_level: "FIRST_JOB",
      work_schedule: "PART_TIME", salary_min: 1000, salary_max: 2000,
    },
    { id: 2, job_title: "Designer", location: "São Paulo - SP", work_model: "ONSITE" },
  ];
  const filters = {
    ...emptyFilters, workModels: ["REMOTE"], contractTypes: ["APPRENTICE"],
    experienceLevels: ["FIRST_JOB"], workSchedules: ["PART_TIME"],
    salaryMin: "1500", salaryMax: "1800", city: "são paulo", state: "sp", sector: "tecnologia",
  };
  assert.deepEqual(filterAdminVacancies(vacancies, filters, "desenvolvedor").map((item) => item.id), [1]);
  assert.deepEqual(filterAdminVacancies(vacancies, { ...filters, salaryMin: "2500" }, ""), []);
  assert.deepEqual(filterAdminVacancies(vacancies, { ...filters, state: "RJ" }, ""), []);
  assert.deepEqual(filterAdminVacancies(vacancies, emptyFilters, "designer").map((item) => item.id), [2]);
});
