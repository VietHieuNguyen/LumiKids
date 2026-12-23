const examples: Record<string, { title: string; example: string; ask: string }> = {
  "15": {
    title: "Đếm và so sánh",
    example: "Con đếm từng quả, so sánh hai nhóm hoặc dùng các khối vuông để đo chiều dài.",
    ask: "Mình có ba quả cam. Nếu thêm một quả nữa thì có tất cả mấy quả?",
  },
  "16": {
    title: "Nhận ra hình và quy luật",
    example: "Con tìm hình giống đồ vật quen thuộc, đoán hình tiếp theo hoặc sắp xếp sự việc theo thời gian.",
    ask: "Khăn đỏ, khăn xanh, khăn đỏ, khăn xanh… Tiếp theo là khăn màu gì?",
  },
  "17": {
    title: "Quan sát và phân nhóm",
    example: "Con quan sát điểm giống và khác nhau để ghép cặp hoặc xếp đồ vật vào từng nhóm.",
    ask: "Con tìm giúp bố mẹ những chiếc tất giống nhau rồi ghép thành từng đôi nhé!",
  },
};

export function GuardianStandard({ code }: { code: string }) {
  const info = examples[code];
  if (!info) return null;
  return (
    <details className="group rounded-xl bg-cream px-3 text-sm leading-6">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-leaf focus-visible:outline-2">
        Chuẩn {code} là gì?
        <span aria-hidden="true" className="text-lg group-open:hidden">
          +
        </span>
        <span aria-hidden="true" className="hidden text-lg group-open:inline">
          −
        </span>
      </summary>
      <div className="pb-3">
        <p className="font-semibold">{info.title}</p>
        <p className="mt-1 text-ink-soft">{info.example}</p>
        <p className="mt-3 border-l-2 border-sun-edge pl-3">
          <strong className="block">Thử cùng con</strong>“{info.ask}”
        </p>
      </div>
    </details>
  );
}
