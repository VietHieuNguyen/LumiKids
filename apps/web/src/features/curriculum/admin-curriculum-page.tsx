"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { LEARNING_DOMAINS } from "@lumikids/shared";
import type {
  AdminCriterionItem,
  AdminCurriculumCatalog,
  AdminSkillItem,
  AdminTopicItem,
  LearningDomainCode,
} from "@lumikids/shared";
import { classroomError } from "../classrooms/api";
import type { ClassroomApi } from "../classrooms/api";
import { ClassroomShell, Dialog, ErrorBanner, Notice, Panel, StatusPill } from "../classrooms/classroom-shell";
import { useClassroomSession } from "../classrooms/use-classroom-session";
import { useResource } from "../classrooms/use-resource";
import { gameTypeLabels } from "../game-library/labels";
import { AdminCurriculumApi } from "./api";

type CatalogTab = "skills" | "topics" | "domains";

export function AdminCurriculumPage() {
  const { session, loading, api, allowed } = useClassroomSession("MANAGE_CLASSROOMS");
  if (loading || !session || !api) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed) return <Notice>Chỉ quản trị viên được quản lý danh mục chương trình.</Notice>;
  return <CatalogBody api={api} />;
}

function CatalogBody({ api }: { api: ClassroomApi }) {
  const catalogApi = useMemo(() => new AdminCurriculumApi(api), [api]);
  const resource = useResource((signal) => catalogApi.catalog(signal), "admin-curriculum");
  const [tab, setTab] = useState<CatalogTab>("skills");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [skillDialog, setSkillDialog] = useState<{ mode: "create" } | { mode: "edit"; item: AdminSkillItem } | null>(null);
  const [criterionDialog, setCriterionDialog] = useState<{ mode: "create"; skillCode: string } | { mode: "edit"; item: AdminCriterionItem } | null>(null);
  const [topicDialog, setTopicDialog] = useState<{ mode: "create" } | { mode: "edit"; item: AdminTopicItem } | null>(null);

  async function run(action: () => Promise<AdminCurriculumCatalog>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      resource.replace(await action());
      setSkillDialog(null);
      setCriterionDialog(null);
      setTopicDialog(null);
    } catch (failure) {
      setError(classroomError(failure));
    } finally {
      setBusy(false);
    }
  }

  const data = resource.data;

  return (
    <ClassroomShell
      title="Danh mục chương trình"
      actions={
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/age-groups" className="asset-button-secondary">
            Nhóm tuổi
          </Link>
          {tab === "skills" && (
            <button type="button" className="asset-button-primary" onClick={() => setSkillDialog({ mode: "create" })}>
              + Thêm chuẩn
            </button>
          )}
          {tab === "topics" && (
            <button type="button" className="asset-button-primary" onClick={() => setTopicDialog({ mode: "create" })}>
              + Thêm chủ đề
            </button>
          )}
        </div>
      }
    >
      <div role="tablist" aria-label="Danh mục chương trình" className="mb-5 flex flex-wrap gap-1.5 rounded-lg border border-line bg-paper p-1.5 sm:w-fit">
        {(
          [
            ["skills", "Chuẩn & Chỉ số"],
            ["topics", "Chủ đề"],
            ["domains", "Lĩnh vực & Mẫu hoạt động"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            id={`curriculum-tab-${id}`}
            type="button"
            role="tab"
            tabIndex={tab === id ? 0 : -1}
            aria-selected={tab === id}
            aria-controls="curriculum-panel"
            onClick={() => setTab(id)}
            onKeyDown={(event) => {
              const tabs = ["skills", "topics", "domains"] as const;
              const index = tabs.indexOf(id);
              const target = { ArrowLeft: (index + 2) % 3, ArrowRight: (index + 1) % 3, Home: 0, End: 2 }[event.key];
              if (target === undefined) return;
              event.preventDefault();
              const next = tabs[target];
              setTab(next);
              document.getElementById(`curriculum-tab-${next}`)?.focus();
            }}
            className={`min-h-10 rounded-md px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf ${tab === id ? "bg-ink text-paper" : "text-ink-soft hover:bg-cream hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div id="curriculum-panel" role="tabpanel" aria-labelledby={`curriculum-tab-${tab}`}>
      {error && <ErrorBanner message={error} />}
      {resource.error && <ErrorBanner message={resource.error} onRetry={resource.reload} />}
      {resource.loading && !data && <p role="status" className="text-sm text-ink-soft">Đang tải danh mục…</p>}

      {data && tab === "skills" && (
        <div className="space-y-4">
          {data.skills.map((skill) => {
            const domain = LEARNING_DOMAINS.find((d) => d.code === skill.domainCode);
            return (
              <Panel
                key={skill.skillCode}
                title={`Chuẩn ${skill.skillCode} · ${skill.name}`}
                description={`${domain?.name ?? skill.domainCode} · Phiên bản v${skill.version} · ${skill.referenceCount} tham chiếu`}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill tone={skill.status === "ACTIVE" ? "green" : "slate"}>
                      {skill.status === "ACTIVE" ? "Đang dùng" : "Ngừng dùng"}
                    </StatusPill>
                    <button
                      type="button"
                      className="asset-button-secondary min-h-9 text-xs"
                      disabled={busy}
                      onClick={() => setCriterionDialog({ mode: "create", skillCode: skill.skillCode })}
                    >
                      + Chỉ số
                    </button>
                    <button
                      type="button"
                      className="asset-button-secondary min-h-9 text-xs"
                      disabled={busy}
                      onClick={() => setSkillDialog({ mode: "edit", item: skill })}
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      className="asset-button-secondary min-h-9 text-xs"
                      disabled={busy || (skill.status === "INACTIVE" && skill.domainCode !== "COGNITIVE")}
                      onClick={() =>
                        void run(() =>
                          catalogApi.updateSkill(skill.skillCode, {
                            status: skill.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                          }),
                        )
                      }
                    >
                      {skill.status === "ACTIVE" ? "Ngừng dùng" : "Kích hoạt"}
                    </button>
                    {skill.referenceCount === 0 && (
                      <button
                        type="button"
                        className="asset-button-secondary min-h-9 text-xs text-berry"
                        disabled={busy}
                        onClick={() => {
                          if (window.confirm(`Xóa chuẩn ${skill.skillCode}?`))
                            void run(() => catalogApi.deleteSkill(skill.skillCode));
                        }}
                      >
                        Xóa
                      </button>
                    )}
                  </div>
                }
              >
                <p className="mb-3 text-sm text-ink-soft">{skill.description}</p>
                {skill.criterions.length === 0 ? (
                  <p className="text-sm text-ink-soft">Chưa có chỉ số nào.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {skill.criterions.map((c) => (
                      <li key={c.criterionCode} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-ink">Chỉ số {c.criterionCode}</span>
                            <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] font-medium text-ink-soft">
                              v{c.version}
                            </span>
                            <StatusPill tone={c.status === "ACTIVE" ? "green" : "slate"}>
                              {c.status === "ACTIVE" ? "Đang dùng" : "Ngừng dùng"}
                            </StatusPill>
                            {c.referenceCount > 0 && (
                              <span className="text-xs text-ink-soft">{c.referenceCount} tham chiếu</span>
                            )}
                          </div>
                          <p className="mt-1 text-ink-soft">{c.description}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            className="asset-button-secondary min-h-8 px-2.5 text-xs"
                            disabled={busy}
                            onClick={() => setCriterionDialog({ mode: "edit", item: c })}
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            className="asset-button-secondary min-h-8 px-2.5 text-xs"
                            disabled={busy || (c.status === "INACTIVE" && skill.domainCode !== "COGNITIVE")}
                            onClick={() =>
                              void run(() =>
                                catalogApi.updateCriterion(c.criterionCode, {
                                  status: c.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                                }),
                              )
                            }
                          >
                            {c.status === "ACTIVE" ? "Ngừng dùng" : "Kích hoạt"}
                          </button>
                          {c.referenceCount === 0 && (
                            <button
                              type="button"
                              className="asset-button-secondary min-h-8 px-2.5 text-xs text-berry"
                              disabled={busy}
                              onClick={() => {
                                if (window.confirm(`Xóa chỉ số ${c.criterionCode}?`))
                                  void run(() => catalogApi.deleteCriterion(c.criterionCode));
                              }}
                            >
                              Xóa
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            );
          })}
        </div>
      )}

      {data && tab === "topics" && (
        <Panel title={`Chủ đề hoạt động (${data.topics.length})`}>
          {data.topics.length === 0 ? (
            <p className="text-sm text-ink-soft">Chưa có chủ đề nào.</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.topics.map((topic) => (
                <li key={topic.topicId} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{topic.name}</span>
                      <code className="rounded bg-cream px-1.5 py-0.5 text-xs text-ink-soft">{topic.code}</code>
                      <StatusPill tone={topic.status === "ACTIVE" ? "green" : "slate"}>
                        {topic.status === "ACTIVE" ? "Đang dùng" : "Ngừng dùng"}
                      </StatusPill>
                    </div>
                    {topic.description && <p className="mt-1 text-xs text-ink-soft">{topic.description}</p>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      className="asset-button-secondary min-h-8 px-2.5 text-xs"
                      disabled={busy}
                      onClick={() => setTopicDialog({ mode: "edit", item: topic })}
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      className="asset-button-secondary min-h-8 px-2.5 text-xs"
                      disabled={busy || (topic.status === "INACTIVE" && topic.domainCode !== "COGNITIVE")}
                      onClick={() =>
                        void run(() =>
                          catalogApi.updateTopic(topic.topicId, {
                            status: topic.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                          }),
                        )
                      }
                    >
                      {topic.status === "ACTIVE" ? "Ngừng dùng" : "Kích hoạt"}
                    </button>
                    <button
                      type="button"
                      className="asset-button-secondary min-h-8 px-2.5 text-xs text-berry"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Xóa chủ đề “${topic.name}”?`))
                          void run(() => catalogApi.deleteTopic(topic.topicId));
                      }}
                    >
                      Xóa
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {data && tab === "domains" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="5 Lĩnh vực phát triển">
            <ul className="divide-y divide-line text-sm">
              {data.domains.map((domain) => (
                <li key={domain.code} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold text-ink">{domain.name}</p>
                    <p className="text-xs text-ink-soft">
                      {domain.skillCount} chuẩn · {domain.topicCount} chủ đề
                    </p>
                  </div>
                  <StatusPill tone={domain.activeInTlcn ? "green" : "slate"}>
                    {domain.activeInTlcn ? "Đang kích hoạt" : "Chưa kích hoạt"}
                  </StatusPill>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title={`Mẫu hoạt động (${data.activityTemplates.length})`} description="Các mẫu trò chơi hiện có và chỉ số đánh giá tương ứng.">
            <ul className="divide-y divide-line text-sm">
              {data.activityTemplates.map((tpl) => (
                <li key={tpl.activityId} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-semibold text-ink">{tpl.name}</p>
                    <p className="text-xs text-ink-soft">
                      {gameTypeLabels[tpl.gameType]} · Chỉ số {tpl.criterionCode}
                    </p>
                  </div>
                  <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-medium text-ink-soft tabular-nums">
                    {tpl.activeVersionCount} bản
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}

      </div>
      {skillDialog && (
        <SkillFormDialog
          mode={skillDialog}
          busy={busy}
          onClose={() => setSkillDialog(null)}
          onSubmit={(values) => {
            if (skillDialog.mode === "create") {
              void run(() => catalogApi.createSkill(values));
            } else {
              void run(() =>
                catalogApi.updateSkill(skillDialog.item.skillCode, {
                  name: values.name,
                  description: values.description,
                  displayOrder: values.displayOrder,
                }),
              );
            }
          }}
        />
      )}

      {criterionDialog && (
        <CriterionFormDialog
          mode={criterionDialog}
          busy={busy}
          onClose={() => setCriterionDialog(null)}
          onSubmit={(values) => {
            if (criterionDialog.mode === "create") {
              void run(() => catalogApi.createCriterion(values));
            } else {
              void run(() =>
                catalogApi.updateCriterion(criterionDialog.item.criterionCode, {
                  description: values.description,
                  displayOrder: values.displayOrder,
                }),
              );
            }
          }}
        />
      )}

      {topicDialog && (
        <TopicFormDialog
          mode={topicDialog}
          busy={busy}
          onClose={() => setTopicDialog(null)}
          onSubmit={(values) => {
            if (topicDialog.mode === "create") {
              void run(() => catalogApi.createTopic(values));
            } else {
              void run(() =>
                catalogApi.updateTopic(topicDialog.item.topicId, {
                  name: values.name,
                  description: values.description,
                  displayOrder: values.displayOrder,
                }),
              );
            }
          }}
        />
      )}
    </ClassroomShell>
  );
}

function SkillFormDialog({
  mode,
  busy,
  onClose,
  onSubmit,
}: {
  mode: { mode: "create" } | { mode: "edit"; item: AdminSkillItem };
  busy: boolean;
  onClose: () => void;
  onSubmit: (values: { skillCode: string; name: string; description: string; domainCode: LearningDomainCode; displayOrder: number }) => void;
}) {
  const editing = mode.mode === "edit" ? mode.item : null;
  const [skillCode, setSkillCode] = useState(editing?.skillCode ?? "");
  const [name, setName] = useState(editing?.name ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [domainCode, setDomainCode] = useState<LearningDomainCode>(editing?.domainCode ?? "COGNITIVE");
  const [displayOrder, setDisplayOrder] = useState(String(editing?.displayOrder ?? 0));

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSubmit({
      skillCode: skillCode.trim(),
      name: name.trim(),
      description: description.trim(),
      domainCode,
      displayOrder: Math.max(0, Number.parseInt(displayOrder, 10) || 0),
    });
  }

  return (
    <Dialog title={editing ? `Sửa chuẩn ${editing.skillCode}` : "Thêm chuẩn mới"} onClose={onClose}>
      <form className="space-y-3" onSubmit={handleSubmit}>
        {!editing && (
          <>
            <div>
              <label className="asset-label" htmlFor="skill-code">Mã chuẩn</label>
              <input id="skill-code" className="asset-input mt-1 w-full" required maxLength={20} value={skillCode} onChange={(e) => setSkillCode(e.target.value)} placeholder="Ví dụ: 19" />
            </div>
            <div>
              <label className="asset-label" htmlFor="skill-domain">Lĩnh vực</label>
              <select id="skill-domain" className="asset-input mt-1 w-full" value={domainCode} onChange={(e) => setDomainCode(e.target.value as LearningDomainCode)}>
                {LEARNING_DOMAINS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name}{d.activeInTlcn ? "" : " (chưa kích hoạt)"}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
        <div>
          <label className="asset-label" htmlFor="skill-name">Tên chuẩn</label>
          <input id="skill-name" className="asset-input mt-1 w-full" required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="asset-label" htmlFor="skill-desc">Mô tả</label>
          <textarea id="skill-desc" className="asset-input mt-1 w-full" rows={3} required maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div>
          <label className="asset-label" htmlFor="skill-order">Thứ tự hiển thị</label>
          <input id="skill-order" type="number" min={0} max={999} className="asset-input mt-1 w-32" value={displayOrder} onChange={(e) => setDisplayOrder(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="asset-button-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="asset-button-primary" disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function CriterionFormDialog({
  mode,
  busy,
  onClose,
  onSubmit,
}: {
  mode: { mode: "create"; skillCode: string } | { mode: "edit"; item: AdminCriterionItem };
  busy: boolean;
  onClose: () => void;
  onSubmit: (values: { criterionCode: string; skillCode: string; description: string; displayOrder: number }) => void;
}) {
  const editing = mode.mode === "edit" ? mode.item : null;
  const skillCode = mode.mode === "edit" ? mode.item.skillCode : mode.skillCode;
  const [criterionCode, setCriterionCode] = useState(editing?.criterionCode ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [displayOrder, setDisplayOrder] = useState(String(editing?.displayOrder ?? 0));

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSubmit({
      criterionCode: criterionCode.trim(),
      skillCode,
      description: description.trim(),
      displayOrder: Math.max(0, Number.parseInt(displayOrder, 10) || 0),
    });
  }

  return (
    <Dialog title={editing ? `Sửa chỉ số ${editing.criterionCode} (v${editing.version})` : `Thêm chỉ số cho Chuẩn ${skillCode}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={handleSubmit}>
        {!editing && (
          <div>
            <label className="asset-label" htmlFor="criterion-code">Mã chỉ số</label>
            <input id="criterion-code" className="asset-input mt-1 w-full" required maxLength={20} value={criterionCode} onChange={(e) => setCriterionCode(e.target.value)} placeholder="Ví dụ: 55" />
          </div>
        )}
        <div>
          <label className="asset-label" htmlFor="criterion-desc">Mô tả chỉ số</label>
          <textarea id="criterion-desc" className="asset-input mt-1 w-full" rows={3} required maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div>
          <label className="asset-label" htmlFor="criterion-order">Thứ tự hiển thị</label>
          <input id="criterion-order" type="number" min={0} max={999} className="asset-input mt-1 w-32" value={displayOrder} onChange={(e) => setDisplayOrder(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="asset-button-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="asset-button-primary" disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function TopicFormDialog({
  mode,
  busy,
  onClose,
  onSubmit,
}: {
  mode: { mode: "create" } | { mode: "edit"; item: AdminTopicItem };
  busy: boolean;
  onClose: () => void;
  onSubmit: (values: { code: string; name: string; description: string; domainCode: LearningDomainCode; displayOrder: number }) => void;
}) {
  const editing = mode.mode === "edit" ? mode.item : null;
  const [code, setCode] = useState(editing?.code ?? "");
  const [name, setName] = useState(editing?.name ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [domainCode, setDomainCode] = useState<LearningDomainCode>(editing?.domainCode ?? "COGNITIVE");
  const [displayOrder, setDisplayOrder] = useState(String(editing?.displayOrder ?? 0));

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSubmit({
      code: code.trim(),
      name: name.trim(),
      description: description.trim(),
      domainCode,
      displayOrder: Math.max(0, Number.parseInt(displayOrder, 10) || 0),
    });
  }

  return (
    <Dialog title={editing ? `Sửa chủ đề ${editing.code}` : "Thêm chủ đề mới"} onClose={onClose}>
      <form className="space-y-3" onSubmit={handleSubmit}>
        {!editing && (
          <>
            <div>
              <label className="asset-label" htmlFor="topic-code">Mã chủ đề</label>
              <input id="topic-code" className="asset-input mt-1 w-full" required maxLength={40} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ví dụ: VEHICLES" />
            </div>
            <div>
              <label className="asset-label" htmlFor="topic-domain">Lĩnh vực</label>
              <select id="topic-domain" className="asset-input mt-1 w-full" value={domainCode} onChange={(e) => setDomainCode(e.target.value as LearningDomainCode)}>
                {LEARNING_DOMAINS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name}{d.activeInTlcn ? "" : " (chưa kích hoạt)"}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
        <div>
          <label className="asset-label" htmlFor="topic-name">Tên chủ đề</label>
          <input id="topic-name" className="asset-input mt-1 w-full" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="asset-label" htmlFor="topic-desc">Mô tả</label>
          <textarea id="topic-desc" className="asset-input mt-1 w-full" rows={2} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div>
          <label className="asset-label" htmlFor="topic-order">Thứ tự hiển thị</label>
          <input id="topic-order" type="number" min={0} max={999} className="asset-input mt-1 w-32" value={displayOrder} onChange={(e) => setDisplayOrder(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="asset-button-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="asset-button-primary" disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
