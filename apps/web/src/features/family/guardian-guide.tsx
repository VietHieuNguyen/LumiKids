"use client";
import { useLayoutEffect, useRef, useState } from "react";
import type { GuardianTabId } from "./family-child-page";

type Step = { target: string; title: string; text: string; tab?: GuardianTabId; action?: string };
const home: Step[] = [
  {
    target: "add",
    title: "Thêm hồ sơ của con",
    text: "Nhập ngày sinh để chọn trò cho trẻ từ đủ 3 đến dưới 6 tuổi. Bạn có thể kiểm tra và sửa lại nếu nhập nhầm.",
  },
  {
    target: "join",
    title: "Kết nối với lớp",
    text: "Nếu có mã mời của giáo viên, nhập mã tại đây. Con vẫn có thể chơi ở nhà khi chưa vào lớp.",
  },
  {
    target: "child",
    title: "Mở hồ sơ của con",
    text: "Chọn tên con để xem kết quả, tìm trò chơi và đọc nhận xét của giáo viên.",
  },
];
const child: Step[] = [
  {
    target: "info",
    tab: "info",
    title: "Kiểm tra ngày sinh",
    text: "Ngày sinh quyết định nhóm trò của con. Bạn có thể sửa hồ sơ tại nhà hoặc nhờ giáo viên kiểm tra hồ sơ ở trường.",
    action: "Xem thông tin",
  },
  {
    target: "catalog",
    tab: "catalog",
    title: "Chọn trò đầu tiên",
    text: "Chọn trò phù hợp rồi bấm Chơi để bắt đầu. Bạn có thể lọc theo độ khó Dễ.",
    action: "Mở kho trò chơi",
  },
  {
    target: "results",
    tab: "results",
    title: "Đọc kết quả của con",
    text: "Mở Kết quả để xem những kỹ năng con đã luyện và nhận xét của giáo viên.",
    action: "Xem kết quả",
  },
  {
    target: "standards",
    title: "Hiểu từng chuẩn",
    text: "Bấm dấu hỏi cạnh Phát triển nhận thức để xem từng nhóm kỹ năng và ví dụ có thể thử cùng con.",
  },
  {
    target: "adaptive",
    tab: "adaptive",
    title: "Cùng con luyện thêm",
    text: "Khi đã có đủ lượt chơi, bạn có thể xem gợi ý luyện tập theo kết quả của con.",
    action: "Xem gợi ý",
  },
];

function target(step: Step) {
  return document.querySelector<HTMLElement>(`[data-guide="${step.target}"]`);
}
export function GuardianGuide({ onNavigate }: { onNavigate?: (tab: GuardianTabId) => void }) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const spotlight = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    dialog.current?.close();
    setSteps([]);
    trigger.current?.focus();
  }
  useLayoutEffect(() => {
    const modal = dialog.current,
      box = panel.current,
      ring = spotlight.current,
      mask = shade.current;
    if (!step || !modal || !box || !ring || !mask) return;
    const element = target(step);
    if (!element) return;
    if (!modal.open) modal.showModal();
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    box.scrollTop = 0;
    const position = () => {
      const w = Math.min(modal.clientWidth, document.documentElement.clientWidth),
        h = modal.clientHeight;
      box.style.maxWidth = w - 24 + "px";
      const r = element.getBoundingClientRect();
      const left = Math.max(4, r.left - 4),
        right = Math.min(w - 4, r.right + 4);
      const top = Math.max(4, r.top - 4),
        bottom = Math.min(h - 4, r.bottom + 4);
      Object.assign(ring.style, {
        left: left + "px",
        top: top + "px",
        width: right - left + "px",
        height: bottom - top + "px",
      });
      mask.style.clipPath = `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${left}px ${top}px,${right}px ${top}px,${right}px ${bottom}px,${left}px ${bottom}px,${left}px ${top}px)`;
      const below = h - bottom >= top || h - bottom >= box.scrollHeight + 32;
      box.style.maxHeight = Math.max(110, (below ? h - bottom : top) - 26) + "px";
      box.style.top = (below ? bottom + 14 : top - box.offsetHeight - 14) + "px";
      box.style.left =
        Math.max(10, Math.min(w - box.offsetWidth - 10, (left + right - box.offsetWidth) / 2)) + "px";
    };
    const align = () => {
      const rect = element.getBoundingClientRect();
      if (
        rect.top < 72 ||
        rect.bottom > modal.clientHeight - 80 ||
        Math.max(rect.top, modal.clientHeight - rect.bottom) < Math.min(340, box.scrollHeight + 32)
      ) {
        element.scrollIntoView({ block: "center", behavior: "instant" });
      }
      position();
    };
    align();
    const observer = new ResizeObserver(position);
    observer.observe(element);
    observer.observe(box);
    window.addEventListener("resize", align);
    window.addEventListener("scroll", position, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", align);
      window.removeEventListener("scroll", position, true);
      document.documentElement.style.overflow = previous;
    };
  }, [step]);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setIndex(0);
          setSteps((onNavigate ? child : home).filter((s) => target(s)));
        }}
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
      {step && (
        <dialog
          ref={dialog}
          aria-label="Hướng dẫn phụ huynh"
          className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 backdrop:bg-transparent"
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
        >
          <div
            ref={shade}
            aria-hidden="true"
            onClick={close}
            className="absolute inset-0 bg-black/55 backdrop-blur-[3px]"
          />
          <div
            ref={spotlight}
            aria-hidden="true"
            className="pointer-events-none absolute rounded-xl ring-[3px] ring-white"
          />
          <div
            ref={panel}
            className="absolute w-[23rem] overflow-y-auto overscroll-contain rounded-2xl bg-paper px-5 pb-4 text-ink shadow-xl"
          >
            <div className="sticky top-0 flex items-center justify-between bg-paper pt-2">
              <span className="text-sm font-semibold text-leaf">
                Bước {index + 1} / {steps.length}
              </span>
              <button type="button" onClick={close} className="min-h-11 px-1 text-sm font-semibold">
                Thoát <span aria-hidden="true">×</span>
              </button>
            </div>
            <div aria-live="polite" aria-atomic="true">
              <h2 className="font-display text-xl font-bold">{step.title}</h2>
              <p className="mt-2 text-sm leading-6 text-ink-soft">{step.text}</p>
            </div>
            {step.tab && (
              <button
                type="button"
                className="min-h-11 text-sm font-bold text-leaf underline underline-offset-4"
                onClick={() => {
                  close();
                  if (step.tab) onNavigate?.(step.tab);
                }}
              >
                {step.action} →
              </button>
            )}
            <div className="mt-3 flex justify-between gap-2 border-t border-line pt-3">
              <button
                type="button"
                className="asset-button-secondary disabled:invisible"
                disabled={!index}
                onClick={() => setIndex(index - 1)}
              >
                Trước
              </button>
              <button
                type="button"
                className="asset-button-primary"
                onClick={() => (index === steps.length - 1 ? close() : setIndex(index + 1))}
              >
                {index === steps.length - 1 ? "Xong" : "Tiếp theo"}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
