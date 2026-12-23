"use client";
import { useId, useState } from "react";
import { Dialog } from "../classrooms/classroom-ui";

const standards = [
  {
    code: "15",
    name: "Số, đếm, đo và biểu thị kết quả",
    scope: "Chỉ số 42–44",
    text: "Con tập tách, gộp, so sánh, thêm bớt trong phạm vi 10 và đo bằng đồ vật quen thuộc.",
    example: "Mình có ba quả cam. Nếu thêm một quả nữa thì có tất cả mấy quả?",
  },
  {
    code: "16",
    name: "Hình dạng, quy tắc sắp xếp, định hướng trong không gian và thời gian",
    scope: "Chỉ số 45–48 ở nhóm 3–4 tuổi, 45–49 ở nhóm 4–6 tuổi",
    text: "Con nhận biết hình, tìm quy luật và xác định vị trí, thứ tự các ngày. Từ 4 tuổi, con tập xem giờ đúng.",
    example: "Khăn đỏ, khăn xanh, khăn đỏ, khăn xanh… Tiếp theo là khăn màu gì?",
  },
  {
    code: "17",
    name: "Hiểu biết và khám phá khoa học",
    scope: "Chỉ số 51",
    text: "LumiKids chỉ ghi nhận cách con ghép đôi và phân nhóm, chưa đánh giá khả năng gọi tên nhóm.",
    example: "Con tìm giúp bố mẹ những chiếc tất giống nhau rồi ghép thành từng đôi nhé!",
  },
];

export function GuardianStandard() {
  const [expanded, setExpanded] = useState<string[] | null>(null);
  const prefix = useId();
  return (
    <>
      <button
        type="button"
        aria-label="Giải thích các chuẩn phát triển nhận thức"
        aria-haspopup="dialog"
        onClick={() => setExpanded(["15"])}
        className="inline-grid size-11 place-items-center rounded-full text-leaf hover:bg-cream"
      >
        <span
          className="grid size-5 place-items-center rounded-full border-[1.5px] border-current text-xs font-bold"
          aria-hidden="true"
        >
          ?
        </span>
      </button>
      {expanded && (
        <Dialog title="Phát triển nhận thức" onClose={() => setExpanded(null)} wide stickyHeader>
          <p className="text-sm leading-6 text-ink-soft">
            <strong className="text-ink">Chuẩn</strong> là nhóm kỹ năng. <strong className="text-ink">Chỉ số</strong> là việc con có thể làm, như so sánh hai nhóm đồ vật.
          </p>
          <div className="flex justify-end">
            <button type="button" className="min-h-11 text-sm font-semibold text-leaf"
              onClick={() => setExpanded(expanded.length === standards.length ? [] : standards.map(s => s.code))}>
              {expanded.length === standards.length ? "Thu gọn tất cả" : "Mở tất cả"}
            </button>
          </div>
          <div className="divide-y divide-line border-y border-line">
            {standards.map((s) => {
              const open = expanded.includes(s.code);
              const id = prefix + s.code;
              return (
                <section key={s.code}>
                  <h3>
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={id}
                      className="flex w-full items-center justify-between gap-3 py-3 text-left"
                      onClick={() => setExpanded(open && expanded.length === 1 ? [] : [s.code])}
                    >
                      <span>
                        <span className="block text-xs font-semibold text-leaf">Chuẩn {s.code}</span>
                        <span className="block font-semibold leading-snug">{s.name}</span>
                      </span>
                      <span aria-hidden="true" className="text-xl text-leaf">
                        {open ? "−" : "+"}
                      </span>
                    </button>
                  </h3>
                  <div hidden={!open} id={id} className="pb-4 text-sm leading-6">
                    <p className="text-ink-soft">{s.text}</p>
                    <p className="mt-2 text-xs font-semibold text-leaf">{s.scope}</p>
                    <p className="mt-3 rounded-xl bg-sun-soft px-4 py-3">
                      <strong className="block">Thử cùng con</strong>“{s.example}”
                    </p>
                  </div>
                </section>
              );
            })}
          </div>
          <details className="mt-1 text-xs leading-5 text-ink-soft">
            <summary className="cursor-pointer py-3 text-sm font-semibold">Nguồn và phạm vi áp dụng</summary>
            LumiKids chọn chỉ số theo độ tuổi, tham khảo Chương trình giáo dục mầm non (01/VBHN-BGDĐT)
            và Bộ chuẩn phát triển trẻ em 5 tuổi (Quyết định 4222/QĐ-BGDĐT ngày 27/12/2024).
          </details>
        </Dialog>
      )}
    </>
  );
}
