import { SHARING_CONSENT_SCOPE, SHARING_CONSENT_VERSION } from "@lumikids/shared";
import { consentScopeLabels } from "./api";

export function SharingConsent({ accepted, onChange, disabled }: {
  accepted: boolean;
  onChange: (value: boolean) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="min-w-0 space-y-2 text-sm leading-6" disabled={disabled}>
      <legend className="font-semibold">Thông tin giáo viên phụ trách được xem</legend>
      <ul className="list-disc pl-5">
        {SHARING_CONSENT_SCOPE.map((scope) => <li key={scope}>{consentScopeLabels[scope]}</li>)}
      </ul>
      <p>Khi con chuyển lớp trong cùng trường, giáo viên lớp mới tiếp tục được xem các thông tin trên. Giáo viên lớp cũ mất quyền xem. Bạn có thể cho con rời lớp bất cứ lúc nào để dừng chia sẻ.</p>
      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-sun-soft p-3 text-ink">
        <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-leaf" checked={accepted} onChange={(event) => onChange(event.target.checked)} />
        <span>Tôi là người giám hộ của con và đồng ý chia sẻ trong phạm vi trường như trên (phiên bản {SHARING_CONSENT_VERSION.replace("consent-v", "")}).</span>
      </label>
    </fieldset>
  );
}
