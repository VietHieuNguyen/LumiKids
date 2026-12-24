"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  SURVEY_TEXT_LIMIT, surveyChoices, surveyInviteSchema, type SurveyRole,
} from "@lumikids/shared";
import { classroomError, type ClassroomApi } from "../classrooms/api";
import { useSiteSettings } from "@/components/site-settings-provider";
import { useAuth } from "@/components/auth-provider";
import { Kitten } from "./art";
import "./improvement-survey.css";

// Temporary demo cadence. Keep the interruption checks below enabled.
const IDLE_MS = 2 * 60_000;

function available() {
  return document.visibilityState === "visible" && document.hasFocus() && !document.fullscreenElement &&
    !document.querySelector('dialog[open], [aria-modal="true"], [aria-expanded="true"], [aria-busy="true"], input:focus, textarea:focus, select:focus, [contenteditable]:focus, video, canvas');
}

// Mounted only after the teacher or guardian overview has loaded successfully.
export function ImprovementSurvey({ api, role }: { api: ClassroomApi; role: SurveyRole }) {
  const { siteName } = useSiteSettings().settings;
  const userId = useAuth().session?.user.userId;
  const [invitation, setInvitation] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const card = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!userId || invitation) return;
    const abort = new AbortController();
    let timer: number;
    let lastActivity = Date.now();
    let checking = false;
    function reset() {
      lastActivity = Date.now();
      window.clearTimeout(timer);
      if (!checking && !document.hidden) timer = window.setTimeout(check, IDLE_MS);
    }
    async function check() {
      if (checking) return;
      if (!available()) { reset(); return; }
      checking = true;
      let shown = false;
      try {
        const data = surveyInviteSchema.parse(await api.raw("/improvement-surveys/invite", {
          method: "POST", body: { role }, signal: abort.signal,
        }));
        if (!abort.signal.aborted && data.invitationId && data.role === role && available() && Date.now() - lastActivity >= IDLE_MS) {
          // Avoid following the survey immediately with the star-rating prompt.
          try { localStorage.setItem(`system-review:${userId}`, String(Date.now() + 30 * 86400000)); } catch {}
          shown = true;
          setOpen(false);
          setInvitation(data.invitationId);
        }
      } catch { /* An optional invitation must never interrupt the overview. */ }
      finally {
        checking = false;
        if (!shown && !abort.signal.aborted) reset();
      }
    }
    const events = ["pointerdown", "keydown", "scroll", "focus", "blur", "visibilitychange"];
    for (const event of events) window.addEventListener(event, reset, true);
    reset();
    return () => {
      abort.abort();
      window.clearTimeout(timer);
      for (const event of events) window.removeEventListener(event, reset, true);
    };
  }, [api, userId, role, invitation]);

  useEffect(() => {
    if (!invitation || open) return;
    function dismiss(event: Event) {
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      if (event instanceof PointerEvent && card.current?.contains(event.target as Node)) return;
      setInvitation(null);
    }
    const timer = window.setTimeout(() => {
      if (!card.current?.matches(":focus-within, :hover")) setInvitation(null);
    }, 45_000);
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("keydown", dismiss);
    document.addEventListener("visibilitychange", dismiss);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("keydown", dismiss);
      document.removeEventListener("visibilitychange", dismiss);
    };
  }, [invitation, open]);

  if (!invitation) return null;
  if (open) return <SurveyForm api={api} role={role} invitationId={invitation} siteName={siteName} close={() => setInvitation(null)} />;
  return (
    <aside ref={card} className="survey-invite" aria-label="Lời mời khảo sát">
      <div className="survey-invite-art"><Kitten /></div>
      <div role="status"><strong>{role === "ROLE_TEACHER" ? "Thầy cô có một phút không?" : "Bạn có một phút không?"}</strong>
        <p>{role === "ROLE_TEACHER"
          ? `Thầy cô góp ý để ${siteName} hỗ trợ việc giao bài và theo dõi lớp tốt hơn nhé!`
          : `Giúp ${siteName} chọn điều cần cải thiện qua 3 câu trắc nghiệm và một góp ý tùy chọn.`}</p>
      </div>
      <div className="survey-actions">
        <button type="button" onClick={() => setInvitation(null)}>Bỏ qua</button>
        <button type="button" className="survey-primary" onClick={() => setOpen(true)}>Làm khảo sát</button>
      </div>
    </aside>
  );
}

function SurveyForm({ api, role, invitationId, siteName, close }: {
  api: ClassroomApi; role: SurveyRole; invitationId: string; siteName: string; close: () => void;
}) {
  const teacher = role === "ROLE_TEACHER";
  const choices = surveyChoices[role];
  const [priorities, setPriorities] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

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
    <dialog ref={dialog} className="survey-dialog" aria-labelledby="survey-title"
      onCancel={(event) => { event.preventDefault(); if (!busy) close(); }}>
      <header className="survey-heading">
        <Kitten />
        <div><h2 id="survey-title">{saved ? "Cảm ơn bạn đã góp ý!" : `Góp ý cho ${siteName}`}</h2>
          <p>{saved ? "Quản trị viên đã nhận được câu trả lời của bạn." : "Khoảng 1 phút · Chỉ quản trị viên xem được câu trả lời"}</p>
        </div>
        <button type="button" aria-label="Đóng khảo sát" disabled={busy} onClick={close}>×</button>
      </header>
      {saved ? <div className="survey-actions" role="status"><button className="survey-primary" onClick={close}>Xong</button></div> : (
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
            <button type="button" disabled={busy} onClick={close}>Bỏ qua</button>
            <button className="survey-primary" disabled={busy}>{busy ? "Đang gửi…" : "Gửi góp ý"}</button>
          </div>
        </form>
      )}
    </dialog>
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
