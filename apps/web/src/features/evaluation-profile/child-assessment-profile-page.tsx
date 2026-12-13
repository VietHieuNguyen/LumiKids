"use client";
import Link from "next/link";
import { ChildFrame } from "../gameplay/child-frame";
import { givenName } from "../gameplay/child-format";
import { useGameplaySession } from "../gameplay/use-gameplay-session";
import { AssessmentProfilePanel } from "./assessment-profile-panel";

export function ChildAssessmentProfilePage({ childId }: { childId: string }) {
  const { session, api, logout } = useGameplaySession();
  const own = session?.child.childId === childId;
  return (
    <ChildFrame childName={session ? givenName(session.child.fullName) : undefined} logout={logout}>
      <main className="ck-main min-w-0">
        <Link href="/child/me" className="ck-back min-h-11">Góc của con</Link>
        <h1 className="ck-helloTitle mt-6 mb-5">Hồ sơ của con</h1>
        {!session || !api ? <p role="status">Đang kiểm tra phiên đăng nhập…</p> :
          own ? <AssessmentProfilePanel key={childId} childId={childId} load={(signal) => api.assessmentProfile(childId, signal)} /> :
            <p role="alert">Con chỉ xem được hồ sơ của mình.</p>}
      </main>
    </ChildFrame>
  );
}
