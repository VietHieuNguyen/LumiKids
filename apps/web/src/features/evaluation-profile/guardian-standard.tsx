"use client";
import { useId, useState } from "react";
import { Dialog } from "../classrooms/classroom-ui";

const standards = [
  {
    code: "15",
    name: "Số, đếm, đo và biểu thị kết quả",
    scope: "Chỉ số 42–44",
    text: "Con tập tách, gộp, so sánh và thay đổi số lượng trong phạm vi 10. Con có thể dùng vật quen thuộc để đo độ dài hoặc dung tích.",
    example: "Mình có ba quả cam. Nếu thêm một quả nữa thì có tất cả mấy quả?",
  },
  {
    code: "16",
    name: "Hình dạng, quy tắc sắp xếp, định hướng trong không gian và thời gian",
    scope: "Chỉ số 45–48 ở nhóm 3–4 tuổi, 45–49 ở nhóm 4–6 tuổi",
    text: "Con nhận biết hình, tìm quy luật, xác định vị trí và sắp xếp ngày trước, ngày sau. Từ nhóm 4–5 tuổi, LumiKids tính thêm việc xem giờ đúng.",
    example: "Khăn đỏ, khăn xanh, khăn đỏ, khăn xanh… Tiếp theo là khăn màu gì?",
  },
  {
    code: "17",
    name: "Hiểu biết và khám phá khoa học",
    scope: "Chỉ số 51",
    text: "LumiKids ghi nhận một phần của chuẩn này qua trò ghép đôi và phân loại theo đặc điểm chung. Trò chơi chưa đánh giá việc con tự gọi tên nhóm bằng lời.",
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
        <Dialog title="Phát triển nhận thức" onClose={() => setExpanded(null)} wide>
          <p className="text-sm leading-6 text-ink-soft">
            <strong className="text-ink">Chuẩn</strong> là một nhóm kỹ năng.{" "}
            <strong className="text-ink">Chỉ số</strong> mô tả một việc con có thể làm, như so sánh hai nhóm đồ
            vật.
          </p>
          <div className="flex flex-wrap justify-end gap-4 py-1 text-sm font-semibold text-leaf">
            <button
              type="button"
              className="min-h-11 disabled:text-ink-soft"
              disabled={expanded.length === standards.length}
              onClick={() => setExpanded(standards.map((s) => s.code))}
            >
              Mở tất cả
            </button>
            <button
              type="button"
              className="min-h-11 disabled:text-ink-soft"
              disabled={!expanded.length}
              onClick={() => setExpanded([])}
            >
              Thu gọn tất cả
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
          <p className="mt-4 text-xs leading-5 text-ink-soft">
            LumiKids tham khảo Chương trình giáo dục mầm non (01/VBHN-BGDĐT) và Bộ chuẩn phát triển trẻ em 5 tuổi
            (Quyết định 4222/QĐ-BGDĐT ngày 27/12/2024). Các chỉ số trên là phần LumiKids sử dụng theo độ tuổi của
            con.
          </p>
          <button type="button" className="asset-button-secondary mt-4 w-full" onClick={() => setExpanded(null)}>
            Đã hiểu
          </button>
        </Dialog>
      )}
    </>
  );
}
