import { z } from "zod";

export const updateProfileSchema = z.object({
  body: z.object({
    full_name: z.string().min(2).max(255).optional(),
    phone: z.string().max(20).nullable().optional(),
    active_notification: z.boolean().optional(),
  }),
});

export const updateCompanySchema = z.object({
  body: z.object({
    company_name: z.string().trim().min(2).max(255),
    company_description: z.string().trim().max(1000).optional(),
    company_sector: z.string().max(100),
    location: z.string().max(255),
    phone: z.string().trim().max(20).nullable().optional(),
  }),
});

export const createVacancySchema = z.object({
  body: z
    .object({
      job_title: z.string().min(3).max(255),
      company_name: z.string().min(2).max(255),
      company_description: z.string().trim().max(1000).optional(),
      company_sector: z.string().max(100).optional(),
      job_description: z.string().min(10),
      requirements: z.string().max(1000).optional(),
      benefits: z.string().max(1000).optional(),
      location: z.string().max(255).optional(),
      work_model: z.enum(["REMOTE", "HYBRID", "ONSITE"]).default("ONSITE"),
      contract_type: z
        .enum([
          "CLT",
          "PJ",
          "INTERNSHIP",
          "APPRENTICE",
          "FREELANCE",
          "TEMPORARY",
        ])
        .default("CLT"),
      experience_level: z
        .enum(["FIRST_JOB", "NO_EXPERIENCE", "EXPERIENCED"])
        .optional(),
      work_schedule: z.enum(["PART_TIME", "FULL_TIME", "FLEXIBLE"]).optional(),
      salary_min: z.coerce.number().positive().optional(),
      salary_max: z.coerce.number().positive().optional(),
    })
    .refine(
      (data) => {
        if (data.salary_min && data.salary_max) {
          return data.salary_min <= data.salary_max;
        }
        return true;
      },
      {
        message: "salary_min deve ser menor ou igual a salary_max",
        path: ["salary_min"],
      },
    ),
});

export const updateVacancySchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z
    .object({
      job_title: z.string().min(3).max(255).optional(),
      company_name: z.string().min(2).max(255).optional(),
      company_description: z.string().trim().max(1000).optional(),
      company_sector: z.string().max(100).optional(),
      job_description: z.string().min(10).optional(),
      requirements: z.string().max(1000).optional(),
      benefits: z.string().max(1000).optional(),
      location: z.string().max(255).optional(),
      work_model: z.enum(["REMOTE", "HYBRID", "ONSITE"]).optional(),
      contract_type: z
        .enum([
          "CLT",
          "PJ",
          "INTERNSHIP",
          "APPRENTICE",
          "FREELANCE",
          "TEMPORARY",
        ])
        .optional(),
      experience_level: z
        .enum(["FIRST_JOB", "NO_EXPERIENCE", "EXPERIENCED"])
        .nullable()
        .optional(),
      work_schedule: z
        .enum(["PART_TIME", "FULL_TIME", "FLEXIBLE"])
        .nullable()
        .optional(),
      salary_min: z.union([z.coerce.number().positive(), z.null()]).optional(),
      salary_max: z.union([z.coerce.number().positive(), z.null()]).optional(),
      status: z.enum(["OPEN", "CLOSED"]).optional(),
    })
    .refine(
      (data) => {
        if (data.salary_min && data.salary_max) {
          return data.salary_min <= data.salary_max;
        }
        return true;
      },
      {
        message: "salary_min deve ser menor ou igual a salary_max",
        path: ["salary_min"],
      },
    ),
});

export const vacancyParamsSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
});

export const candidateDocumentParamsSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
    documentId: z.coerce.number().int().positive(),
  }),
});

export const updateCandidateStatusSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive(),
    userId: z.coerce.number().int().positive(),
  }),
  body: z.object({
    status: z.enum(["ACCEPTED", "REJECTED"]),
  }),
});

export const listCandidatesSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(50).default(10),
    status: z.enum(["ALL", "OPEN", "CLOSED"]).default("ALL"),
  }),
});

export const publicVacancyFiltersSchema = z.object({
  query: z
    .object({
      q: z.string().trim().optional(),
      company_sector: z.string().trim().max(100).optional(),
      salary_min: z.coerce.number().optional(),
      salary_max: z.coerce.number().optional(),
      city: z.string().trim().max(120).optional(),
      state: z.string().trim().max(100).optional(),
      work_models: z.preprocess(
        (value) =>
          typeof value === "string" ? value.split(",").filter(Boolean) : value,
        z.array(z.enum(["REMOTE", "HYBRID", "ONSITE"])).optional(),
      ),
      contract_types: z.preprocess(
        (value) =>
          typeof value === "string" ? value.split(",").filter(Boolean) : value,
        z
          .array(
            z.enum([
              "CLT",
              "PJ",
              "INTERNSHIP",
              "APPRENTICE",
              "FREELANCE",
              "TEMPORARY",
            ]),
          )
          .optional(),
      ),
      experience_levels: z.preprocess(
        (value) =>
          typeof value === "string" ? value.split(",").filter(Boolean) : value,
        z
          .array(z.enum(["FIRST_JOB", "NO_EXPERIENCE", "EXPERIENCED"]))
          .optional(),
      ),
      work_schedules: z.preprocess(
        (value) =>
          typeof value === "string" ? value.split(",").filter(Boolean) : value,
        z.array(z.enum(["PART_TIME", "FULL_TIME", "FLEXIBLE"])).optional(),
      ),
      work_model: z.enum(["REMOTE", "HYBRID", "ONSITE"]).optional(),
      contract_type: z
        .enum([
          "CLT",
          "PJ",
          "INTERNSHIP",
          "APPRENTICE",
          "FREELANCE",
          "TEMPORARY",
        ])
        .optional(),
      page: z.coerce.number().int().positive().default(1),
      limit: z.coerce.number().int().positive().max(50).default(10),
    })
    .optional(),
});
