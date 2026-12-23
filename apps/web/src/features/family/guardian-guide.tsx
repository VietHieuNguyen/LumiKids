"use client";
import { useState } from "react";
import { Dialog } from "../classrooms/classroom-shell";
import type { GuardianTabId } from "./family-child-page";

const steps = [
  {
    tab: "info",
    title: "Bắt đầu với ngày sinh",
    text: "LumiKids chọn trò theo tuổi của con, từ đủ 3 đến dưới 6 tuổi. Nếu nhập nhầm, mở Thông tin & Lớp để sửa. Với hồ sơ ở trường, hãy nhờ giáo viên kiểm tra.",
    action: "Xem thông tin",
  },
  {
    tab: "catalog",
    title: "Chọn trò đầu tiên",
    text: "Trong Kho trò chơi, chọn một trò rồi bấm Chơi để con bắt đầu. Muốn tìm trò đơn giản hơn, hãy lọc theo độ khó Dễ.",
    action: "Mở kho trò chơi",
  },
  {
    tab: "results",
    title: "Đọc kết quả của con",
    text: "Mỗi chuẩn là một nhóm kỹ năng. Mỗi chỉ số là một việc cụ thể con tập làm, như đếm đúng số quả. Bấm vào câu hỏi bên dưới tên chuẩn để xem ví dụ.",
    action: "Xem kết quả",
  },
  {
    tab: "adaptive",
    title: "Cùng con luyện thêm",
    text: "Khi con đã chơi vài lần, mở Luyện theo năng lực để xem gợi ý. Nếu chưa đủ dữ liệu, hãy chọn một trò con thích trong kho rồi quay lại sau.",
    action: "Xem gợi ý",
  },
] as const;

export function GuardianGuide({ onNavigate }: { onNavigate?: (tab: GuardianTabId) => void }) {
  const [index, setIndex] = useState<number | null>(null);
  const close = () => setIndex(null);
  const step = steps[index ?? 0]!;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setIndex(0)}
        className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-paper px-4 text-sm font-semibold text-leaf hover:border-leaf"
      >
        <span
          aria-hidden="true"
          className="grid size-5 place-items-center rounded-full border-2 border-current text-xs"
        >
          ?
        </span>
        Trợ giúp
      </button>
      {index !== null && (
        <Dialog title="Hướng dẫn phụ huynh" onClose={close}>
          <div className="flex gap-1.5" aria-hidden="true">
            {steps.map((s, i) => (
              <span key={s.tab} className={`h-1.5 flex-1 rounded-full ${i <= index ? "bg-leaf" : "bg-line"}`} />
            ))}
          </div>
          <div aria-live="polite" aria-atomic="true" className="py-5">
            <p className="text-sm font-semibold text-leaf">
              Bước {index + 1} / {steps.length}
            </p>
            <h3 className="mt-1 font-display text-xl font-bold">{step.title}</h3>
            <p className="mt-2 text-sm leading-6 text-ink-soft">{step.text}</p>
            {onNavigate && (
              <button
                type="button"
                className="mt-2 min-h-11 text-sm font-bold text-leaf underline underline-offset-4"
                onClick={() => {
                  close();
                  onNavigate(step.tab);
                }}
              >
                {step.action} →
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1 border-t border-line pt-3">
            <button type="button" onClick={close} className="min-h-11 text-sm font-semibold text-ink-soft">
              Thoát
            </button>
            <div className="flex gap-2">
              {index > 0 && (
                <button type="button" className="asset-button-secondary" onClick={() => setIndex(index - 1)}>
                  Trước
                </button>
              )}
              <button
                type="button"
                className="asset-button-primary"
                onClick={() => (index === steps.length - 1 ? close() : setIndex(index + 1))}
              >
                {index === steps.length - 1 ? "Xong" : "Tiếp theo"}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
