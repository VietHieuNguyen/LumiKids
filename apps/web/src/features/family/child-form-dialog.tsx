"use client";
import { useState } from "react";
import type { FormEvent } from "react";
import type { FamilyChild } from "@lumikids/shared";
import { classroomError } from "../classrooms/api";
import { Dialog } from "../classrooms/classroom-shell";
import { familyAge } from "./family-age";
import type { FamilyApi } from "./api";

/** Add a child profile, or edit one the family manages (name, birthday, gender). */
export function ChildFormDialog({ family, child, onClose, onSaved }: { family: FamilyApi; child?: FamilyChild; onClose: () => void; onSaved: (child: FamilyChild) => void }) {
  const [fullName, setFullName] = useState(child?.fullName ?? "");
  const [dob, setDob] = useState(child?.dob ?? "");
  const [gender, setGender] = useState<"MALE" | "FEMALE">(child?.gender ?? "FEMALE");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const { warning, today, months } = familyAge(dob);
  const blocked = !dob || months < 0 || (!!warning && !acknowledged && dob !== child?.dob);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || blocked) return;
    setBusy(true);
    setError("");
    try {
      const input = { fullName: fullName.trim(), dob, gender };
      onSaved(child ? await family.updateChild(child.childId, input) : await family.createChild(input));
    } catch (failure) {
      setError(classroomError(failure));
      setBusy(false);
    }
  }
  return (
    <Dialog stickyHeader title={child ? `Sửa hồ sơ ${child.fullName}` : "Thêm hồ sơ của con"} onClose={onClose}>
      <form className="space-y-2 sm:space-y-4" onSubmit={submit}>
        <div>
          <label className="asset-label" htmlFor="family-child-name">Họ và tên của con</label>
          <input id="family-child-name" className="asset-input mt-1" required maxLength={120} autoComplete="off" value={fullName} onChange={(event) => setFullName(event.target.value)} disabled={busy} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
          <div>
            <label className="asset-label" htmlFor="family-child-dob">Ngày sinh</label>
            <input id="family-child-dob" type="date" className="asset-input mt-1" required aria-describedby="dob-help" max={today} value={dob} onChange={(event) => { setDob(event.target.value); setAcknowledged(false); }} disabled={busy} />
          </div>
          <div>
            <label className="asset-label" htmlFor="family-child-gender">Giới tính</label>
            <select id="family-child-gender" className="asset-input mt-1" value={gender} onChange={(event) => setGender(event.target.value as "MALE" | "FEMALE")} disabled={busy}>
              <option value="FEMALE">Nữ</option>
              <option value="MALE">Nam</option>
            </select>
          </div>
        </div>
        <div className={warning ? "rounded-2xl bg-sun-soft p-3 text-sm leading-5 text-ink sm:p-4 sm:leading-6" : "text-sm leading-6 text-ink-soft"}>
          <p id="dob-help" aria-live="polite">{warning && <strong className="block">{warning}</strong>}Độ tuổi chơi từ đủ 3 đến dưới 6 tuổi.</p>
          {warning && <button type="button" className="min-h-11 font-semibold text-leaf underline underline-offset-4" onClick={() => document.getElementById("family-child-dob")?.focus()}>Kiểm tra lại ngày sinh</button>}
          {warning && months >= 0 && dob !== child?.dob && <label className="flex min-h-11 cursor-pointer items-start gap-2 border-t border-sun-edge pt-2">
            <input type="checkbox" className="mt-1 size-4 shrink-0 accent-leaf" checked={acknowledged} onChange={e=>setAcknowledged(e.target.checked)} />
            Ngày sinh đã đúng. Vẫn lưu hồ sơ.
          </label>}
        </div>
        {error && <p role="alert" className="asset-error">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="asset-button-secondary" onClick={onClose} disabled={busy}>Hủy</button>
          <button className="asset-button-primary" disabled={busy || !fullName.trim() || blocked}>{busy ? "Đang lưu…" : child ? "Lưu" : "Thêm hồ sơ"}</button>
        </div>
      </form>
    </Dialog>
  );
}
