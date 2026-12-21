"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { communityReviewPageSchema, myReviewSchema, reviewInputSchema, REVIEW_COMMENT_LIMIT, REVIEW_PAGE_SIZE, type ReviewInput } from "@lumikids/shared";
import { classroomError, type ClassroomApi } from "../classrooms/api";
import { useClassroomSession } from "../classrooms/use-classroom-session";
import { useResource } from "../classrooms/use-resource";
import { Kitten, Star } from "./art";
import "./system-reviews.css";

const labels = ["Chọn số sao", "Rất không hài lòng", "Không hài lòng", "Bình thường", "Hài lòng", "Rất hài lòng"];

export function ReviewLauncher({ userId, siteName }: { userId: string; siteName: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(false);
  const [visited, setVisited] = useState(false);
  const key = `system-review:${userId}`;
  const pathname = usePathname();

  useEffect(() => {
    if (visited || (pathname !== "/teacher/classrooms" && pathname !== "/family")) return;
    let hide: number;
    function invite() {
      if (!document.hasFocus() || document.hidden || document.querySelector('.survey-invite, dialog[open], [aria-expanded="true"], textarea:focus, input:focus')) return;
      try {
        if (sessionStorage.getItem(key) === "opened" || Number(localStorage.getItem(key)) > Date.now()) return;
        localStorage.setItem(key, String(Date.now() + 30 * 86400000));
      } catch { return; }
      setHint(true);
      hide = window.setTimeout(() => setHint(false), 5500);
    }
    const timer = window.setTimeout(invite, 90000);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(hide);
    };
  }, [key, visited, pathname]);

  function open() {
    setVisited(true);
    setHint(false);
    try { sessionStorage.setItem(key, "opened"); } catch {}
    setOpened(true);
    dialog.current?.showModal();
  }
  return (
    <>
      <button className="system-review-launcher" type="button" aria-label="Xem và đánh giá hệ thống" aria-haspopup="dialog" data-invite={hint} onClick={open}>
        <span className="system-review-cat"><Kitten /></span>
        <span className="system-review-coin">
          <svg aria-hidden="true" width="27" height="27" viewBox="0 0 32 32" fill="none">
            <path d="M24 21.5A11.5 11.5 0 1 0 9 26.4L4.5 28l1.3-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            <path d="m16 7.5 2.4 4.8 5.3.8-3.8 3.7.9 5.2-4.8-2.5-4.8 2.5.9-5.2-3.8-3.7 5.3-.8Z" fill="#f8d77a" stroke="#fff1c7" strokeWidth="1.1" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="system-review-invite" aria-hidden="true">Bạn thấy {siteName} thế nào?<strong>Xem và đánh giá →</strong></span>
      </button>
      <dialog ref={dialog} aria-labelledby="review-title" className="system-review-dialog"
        onCancel={(event) => { if (busy) event.preventDefault(); }} onClose={() => setOpened(false)}>
        {opened && <ReviewContent siteName={siteName} busy={busy} setBusy={setBusy} close={() => dialog.current?.close()} />}
      </dialog>
    </>
  );
}

type SavingState = { busy: boolean; setBusy: (value: boolean) => void };

function CommunityReviews({ api, revision, write }: { api: ClassroomApi; revision: number; write: () => void }) {
  const [page, setPage] = useState(1);
  const reviews = useResource(async (signal) =>
    communityReviewPageSchema.parse(await api.raw(`/system-reviews?page=${page}`, { signal })), `${page}:${revision}`);
  const total = reviews.data?.total ?? 0;
  return (
    <section aria-label="Đánh giá từ cộng đồng">
      <div className="system-review-list-heading">
        <div><h3>Những chia sẻ gần đây</h3><p>{total} đánh giá được chia sẻ</p></div>
        <button type="button" className="system-review-write" onClick={write}>Viết đánh giá <span aria-hidden="true">↗</span></button>
      </div>
      {reviews.loading ? <p role="status" className="system-review-empty">Đang tải chia sẻ…</p> : reviews.error ? (
        <p role="alert">{reviews.error} <button type="button" className="system-review-text-button" onClick={reviews.reload}>Thử lại</button></p>
      ) : !total ? (
        <div className="system-review-empty"><Star size={32} /><h3>Chia sẻ đầu tiên có thể là của bạn</h3><p>Cảm nhận của bạn giúp LumiKids ngày một tốt hơn.</p></div>
      ) : (
        <ul className="system-review-list">
          {reviews.data?.items.map((item, index) => (
            <li key={`${item.updatedAt}:${index}`} className="system-review-card">
              <div className="system-review-author">
                <span className="system-review-avatar" aria-hidden="true">{item.authorName.charAt(0).toUpperCase()}</span>
                <div><strong>{item.authorName}</strong><small>{item.role === "ROLE_TEACHER" ? "Giáo viên" : "Phụ huynh"}</small></div>
                <time dateTime={item.updatedAt}>{new Date(item.updatedAt).toLocaleDateString("vi-VN")}</time>
              </div>
              <div className="system-review-card-stars" role="img" aria-label={`${item.rating} trên 5 sao`}>
                {[1, 2, 3, 4, 5].map((value) => <Star key={value} size={16} filled={value <= item.rating} />)}
              </div>
              <p>{item.comment || "Đã đánh giá, không kèm góp ý."}</p>
            </li>
          ))}
        </ul>
      )}
      {(total > REVIEW_PAGE_SIZE || page > 1) && <nav className="system-review-pagination" aria-label="Phân trang đánh giá">
        <button type="button" disabled={reviews.loading || page === 1} onClick={() => setPage(page - 1)}>Trước</button>
        <span aria-live="polite">Trang {page} / {Math.max(1, Math.ceil(total / REVIEW_PAGE_SIZE))}</span>
        <button type="button" disabled={reviews.loading || page * REVIEW_PAGE_SIZE >= total} onClick={() => setPage(page + 1)}>Sau</button>
      </nav>}
    </section>
  );
}

function ReviewContent({ siteName, close, busy, setBusy }: SavingState & { siteName: string; close: () => void }) {
  const { api } = useClassroomSession("READ_OWN_ACCOUNT");
  const result = useResource(api ? async (signal) => myReviewSchema.parse(await api.raw("/system-reviews/me", { signal })) : null, "mine");
  const [saved, setSaved] = useState(false);
  const [view, setView] = useState<"community" | "mine">("community");
  const [revision, setRevision] = useState(0);
  return (
    <>
      <header className="system-review-hero">
        <button type="button" className="system-review-close" aria-label="Đóng" onClick={close} disabled={busy}>×</button>
        <div className="system-review-mascot"><Kitten /></div>
        <h2 id="review-title">Cùng {siteName} tốt hơn</h2>
        {result.data && <p>{result.data.average === null ? "Hãy là người đầu tiên đánh giá" : <><Star size={16} /> <b>{result.data.average.toFixed(1).replace(".", ",")}/5</b> · {result.data.total} lượt đánh giá</>}</p>}
      </header>
      <nav className="system-review-tabs" aria-label="Nội dung đánh giá">
        <button type="button" aria-pressed={view === "community"} disabled={busy} onClick={() => setView("community")}>Mọi người đánh giá</button>
        <button type="button" aria-pressed={view === "mine"} disabled={busy} onClick={() => { setSaved(false); setView("mine"); }}>Đánh giá của bạn</button>
      </nav>
      <div className="system-review-body">
        {view === "community" ? api && <CommunityReviews api={api} revision={revision} write={() => { setSaved(false); setView("mine"); }} /> : saved ? (
          <div className="grid gap-5 text-center" role="status">
            <p>Đã lưu đánh giá của bạn. Bạn có thể cập nhật bất cứ lúc nào.</p>
            <button type="button" className="system-review-submit" onClick={() => setView("community")}>Xem đánh giá của mọi người</button>
            <button type="button" className="system-review-text-button" onClick={() => setSaved(false)}>Chỉnh sửa đánh giá của bạn</button>
          </div>
        ) : result.loading ? <p role="status">Đang tải đánh giá…</p> : result.error ? (
          <div role="alert">{result.error} <button className="underline" onClick={result.reload}>Thử lại</button></div>
        ) : api && result.data && (
          <ReviewForm api={api} mine={result.data.mine} busy={busy} setBusy={setBusy} onSaved={() => { setSaved(true); result.reload(); setRevision((value) => value + 1); }} />
        )}
      </div>
    </>
  );
}

function ReviewForm({ api, mine, busy, setBusy, onSaved }: SavingState & {
  api: ClassroomApi; mine: ReviewInput | null; onSaved: () => void;
}) {
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(mine?.comment ?? "");
  const [isPublic, setIsPublic] = useState(mine?.isPublic ?? true);
  const [error, setError] = useState("");
  const unchanged = rating === mine?.rating && comment.trim() === mine.comment && isPublic === mine.isPublic;
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!rating || busy || unchanged) return;
    setBusy(true);
    setError("");
    try {
      reviewInputSchema.parse(await api.raw("/system-reviews/me", { method: "PUT", body: { rating, comment, isPublic } }));
      onSaved();
    } catch (failure) {
      setError(classroomError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy} className="text-center">
        <legend className="w-full font-semibold">{mine ? "Đánh giá của bạn" : "Bạn hài lòng ở mức nào?"}</legend>
        <div className="system-review-stars" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} onMouseEnter={() => setHover(value)}>
              <input className="sr-only" type="radio" name="rating" required value={value} checked={rating === value} onChange={() => { setRating(value); setHover(0); }} aria-label={`${value} sao · ${labels[value]}`} />
              <Star size={37} filled={value <= (hover || rating)} />
            </label>
          ))}
        </div>
        <p className="system-review-caption" aria-live="polite">{labels[hover || rating]}</p>
      </fieldset>
      <label className="block font-semibold" htmlFor="review-comment">Góp ý <span className="font-normal text-ink-soft">(không bắt buộc)</span></label>
      <textarea id="review-comment" className="system-review-comment" rows={3} disabled={busy} maxLength={REVIEW_COMMENT_LIMIT}
        placeholder="Điều bạn thích hoặc muốn chúng mình cải thiện…" value={comment} onChange={(event) => setComment(event.target.value)} />
      <div className="mb-3 text-right text-xs text-ink-soft">
        <span>{comment.length}/{REVIEW_COMMENT_LIMIT}</span>
      </div>
      <label className="system-review-share"><input type="checkbox" checked={isPublic} disabled={busy} onChange={(event) => setIsPublic(event.target.checked)} />
        <span>Chia sẻ đánh giá với giáo viên và phụ huynh khác<small>Hiển thị tên gọi, số sao và góp ý của bạn. Bỏ chọn để chỉ gửi cho quản trị viên.</small></span>
      </label>
      {error && <p role="alert" className="mb-3 text-red-700">{error}</p>}
      <button className="system-review-submit" disabled={busy || !rating || unchanged}>{busy ? "Đang lưu…" : mine ? "Cập nhật đánh giá" : "Gửi đánh giá"}</button>
    </form>
  );
}
