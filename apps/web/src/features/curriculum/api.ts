import { adminCurriculumCatalogSchema } from "@lumikids/shared";
import type {
  CreateCriterionInput,
  CreateSkillInput,
  CreateTopicInput,
  UpdateCriterionInput,
  UpdateSkillInput,
  UpdateTopicInput,
} from "@lumikids/shared";
import type { ClassroomApi } from "../classrooms/api";

const id = (value: string) => encodeURIComponent(value);

/** FR-1.6: Admin management client for domains, skills, criteria, topics, and activity templates. */
export class AdminCurriculumApi {
  constructor(private readonly api: ClassroomApi) {}

  async catalog(signal?: AbortSignal) {
    return adminCurriculumCatalogSchema.parse(
      await this.api.raw("/admin/curriculum", { signal }),
    );
  }

  async createSkill(input: CreateSkillInput) {
    return adminCurriculumCatalogSchema.parse(
      await this.api.raw("/admin/curriculum/skills", { method: "POST", body: input }),
    );
  }

  async updateSkill(skillCode: string, input: UpdateSkillInput) {
    return adminCurriculumCatalogSchema.parse(
      await this.api.raw(`/admin/curriculum/skills/${id(skillCode)}`, {
        method: "PATCH",
        body: input,
      }),
    );
  }

  async deleteSkill(skillCode: string) {
    return adminCurriculumCatalogSchema.parse(
      await this.api.raw(`/admin/curriculum/skills/${id(skillCode)}`, {
        method: "DELETE",
      }),
    );
  }

  async createCriterion(input: CreateCriterionInput) {
    return adminCurriculumCatalogSchema.parse(
      await this.api.raw("/admin/curriculum/criteria", { method: "POST", body: input }),
    );
  }

  async updateCriterion(criterionCode: string, input: UpdateCriterionInput) {
    return adminCurriculumCatalogSchema.parse(
      await this.api.raw(`/admin/curriculum/criteria/${id(criterionCode)}`, {
        method: "PATCH",
        body: input,
      }),
    );
  }

  async deleteCriterion(criterionCode: string) {
    return adminCurriculumCatalogSchema.parse(
      await this.api.raw(`/admin/curriculum/criteria/${id(criterionCode)}`, {
        method: "DELETE",
      }),
    );
  }

  async createTopic(input: CreateTopicInput) {
    return adminCurriculumCatalogSchema.parse(
      await this.api.raw("/admin/curriculum/topics", { method: "POST", body: input }),
    );
  }

  async updateTopic(topicId: string, input: UpdateTopicInput) {
    return adminCurriculumCatalogSchema.parse(
      await this.api.raw(`/admin/curriculum/topics/${id(topicId)}`, {
        method: "PATCH",
        body: input,
      }),
    );
  }

  async deleteTopic(topicId: string) {
    return adminCurriculumCatalogSchema.parse(
      await this.api.raw(`/admin/curriculum/topics/${id(topicId)}`, {
        method: "DELETE",
      }),
    );
  }
}
