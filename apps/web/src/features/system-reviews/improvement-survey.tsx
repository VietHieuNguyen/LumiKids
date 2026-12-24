"use client";

import { useState, type FormEvent } from "react";
import {
  SURVEY_TEXT_LIMIT, surveyChoices, surveyInviteSchema, type SurveyRole,
} from "@lumikids/shared";
import { classroomError, type ClassroomApi } from "../classrooms/api";
import { useResource } from "../classrooms/use-resource";
import "./improvement-survey.css";

type SurveyProps = {
  api: ClassroomApi; role: SurveyRole; siteName: string;
  busy: boolean; setBusy: (value: boolean) => void;
};

export function ImprovementSurvey(props: SurveyProps) {
  const draft = useResource(async (signal) => {
    const response = surveyInviteSchema.parse(await props.api.raw("/improvement-surveys/invite", {
      method: "POST", body: { role: props.role }, signal,
    }));
    if (!response.invitationId || response.role !== props.role) throw new Error("Không mở được phiếu góp ý.");
    return response;
  }, props.role);
  if (draft.loading) return <p role="status">Đang mở phiếu góp ý…</p>;
  if (draft.error || !draft.data) return <p role="alert">{draft.error || "Chưa mở được phiếu góp ý."} <button type="button" className="system-review-text-button" onClick={draft.reload}>Thử lại</button></p>;
  return <SurveyForm key={draft.data.invitationId} {...props} invitationId={draft.data.invitationId} again={draft.reload} />;
}

function SurveyForm({ api, role, invitationId, siteName, busy, setBusy, again }: SurveyProps & {
  invitationId: string; again: () => void;
}) {
  const teacher = role === "ROLE_TEACHER";
  const choices = surveyChoices[role];
  const [priorities, setPriorities] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  function toggle(code: string) {
    setPriorities((previous) => {
      if (previous.includes(code)) return previous.filter((value) => value !== code);
      if (code === "NONE") return [code];
      return [...previous.filter((value) => value !== "NONE"), code];
    });
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!priorities.length) {
      setError("Chọn ít nhất một phương án ở câu 3.");
      event.currentTarget.querySelector<HTMLInputElement>('input[type="checkbox"]')?.focus();
      return;
    }
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api.raw("/improvement-surveys/answer", {
        method: "POST",
        body: { invitationId, ease: fields.get("ease"), usefulness: fields.get("usefulness"), priorities, suggestion: fields.get("suggestion") },
      });
      setSaved(true);
    } catch (failure) {
      setError(classroomError(failure));
    } finally { setBusy(false); }
  }

  return (
    <section className="survey-embedded" aria-label="Góp ý cải thiện">
      <header className="survey-heading">
        <div><h3>{saved ? "Cảm ơn bạn đã góp ý!" : teacher ? "Góp ý từ giáo viên" : "Góp ý từ phụ huynh"}</h3>
          <p>{saved ? "Quản trị viên đã nhận được câu trả lời của bạn." : "Khoảng 1 phút · Chỉ quản trị viên xem được câu trả lời"}</p>
        </div>
      </header>
      {saved ? <div className="survey-actions" role="status"><button type="button" className="survey-primary" onClick={again}>Gửi góp ý khác</button></div> : (
        <form onSubmit={submit}>
          <div className="survey-questions">
            <SingleChoice name="ease" choices={choices.ease} disabled={busy}
              title={teacher ? "1. Thầy cô thấy việc giao trò chơi cho lớp có dễ không?" : "1. Bạn tìm các tính năng mình cần có dễ không?"} />
            <SingleChoice name="usefulness" choices={choices.usefulness} disabled={busy}
              title={teacher ? "2. Thầy cô có thường dùng kết quả chơi của trẻ để chọn hoạt động tiếp theo không?" : `2. ${siteName} hữu ích thế nào khi bạn đồng hành cùng trẻ?`} />
            <fieldset disabled={busy}>
              <legend>{teacher ? `3. Thầy cô muốn ${siteName} hỗ trợ tốt hơn những việc nào?` : "3. Bạn muốn chúng mình ưu tiên cải thiện điều gì?"}</legend>
              <p>Chọn một hoặc nhiều phương án.</p>
              <div className="survey-options">
                {Object.entries(choices.priorities).map(([code, label]) => (
                  <label key={code}><input type="checkbox" checked={priorities.includes(code)} onChange={() => toggle(code)} />{label}</label>
                ))}
              </div>
            </fieldset>
            <label className="survey-suggestion">{teacher ? `4. Thầy cô có đề xuất gì để ${siteName} hỗ trợ việc dạy học tốt hơn?` : `4. Bạn có đề xuất gì để ${siteName} cải thiện không?`}
              <textarea name="suggestion" disabled={busy} rows={3} maxLength={SURVEY_TEXT_LIMIT} placeholder={teacher ? "Không bắt buộc. Thầy cô có thể mô tả một khó khăn khi sử dụng trên lớp…" : "Không bắt buộc. Bạn có thể kể về một điều muốn thay đổi…"} />
            </label>
          </div>
          {error && <p role="alert" className="survey-error">{error}</p>}
          <div className="survey-actions">
            <button className="survey-primary" disabled={busy}>{busy ? "Đang gửi…" : "Gửi góp ý"}</button>
          </div>
        </form>
      )}
    </section>
  );
}

function SingleChoice({ name, title, choices, disabled }: {
  name: string; title: string; choices: Record<string, string>; disabled: boolean;
}) {
  return (
    <fieldset disabled={disabled}>
      <legend>{title}</legend>
      <div className="survey-options">
        {Object.entries(choices).map(([code, label]) => (
          <label key={code}><input type="radio" required name={name} value={code} />{label}</label>
        ))}
      </div>
    </fieldset>
  );
}
