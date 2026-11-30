import type { GeneratedGame } from "./types";

export const shapePromptSuggestions = [
  { title: "Gợi ý prompt cho trò chơi hình phẳng", prompt: "Bạn hãy tạo cho tôi một trò chơi giúp trẻ xác định hình phẳng của những đồ vật quen thuộc như đồng hồ treo tường, đĩa tròn, cửa sổ, cánh cửa, miếng pizza, biển báo tam giác và bánh quy. Trẻ quan sát từng đồ vật và chọn hình phẳng tương ứng gồm hình tròn, hình vuông, hình tam giác hoặc hình chữ nhật." },
  { title: "Gợi ý prompt cho trò chơi hình khối", prompt: "Bạn hãy tạo cho tôi một trò chơi giúp trẻ nhận biết hình khối thông qua những đồ vật quen thuộc như quả bóng, xúc xắc, khối Rubik, lon nước ngọt, hộp đựng giày, viên gạch và mũ sinh nhật. Trẻ quan sát từng đồ vật và chọn hình khối tương ứng gồm khối cầu, khối lập phương, khối trụ, khối hộp chữ nhật hoặc khối nón." },
  { title: "Gợi ý prompt kết hợp hình phẳng và hình khối", prompt: "Bạn hãy tạo cho tôi một trò chơi giúp trẻ nhận biết cả hình phẳng và hình khối thông qua các đồ vật quen thuộc như đồng hồ, cánh cửa, miếng pizza, quả bóng, xúc xắc, lon nước ngọt, khối Rubik và hộp đựng giày. Hãy trộn các câu hỏi hình phẳng và hình khối trong cùng một trò chơi, không cần chia thành hai phần riêng biệt. Mỗi câu hiển thị một đồ vật và các hình tương ứng để trẻ lựa chọn." },
];
/** Suggested prompts only: the mode and the objects come from the prompt, the difficulty is chosen after the preview. */
export function ShapePromptCards({ selected, onSelect }: { selected?: string; onSelect: (prompt: string) => void }) {
  return <div className="mt-4 grid gap-3 sm:grid-cols-3" role="group" aria-label="Gợi ý mô tả Nhận biết hình">
    {shapePromptSuggestions.map(({ title, prompt }, index) => <button key={title} type="button" aria-pressed={selected?.trim() === prompt} className={`min-h-24 rounded-2xl border-2 p-4 text-left text-sm font-semibold text-ink hover:border-leaf focus-visible:outline-leaf ${selected?.trim() === prompt ? "border-leaf bg-leaf-soft" : "border-line bg-cream"}`} onClick={() => onSelect(prompt)}><span aria-hidden="true" className="mb-2 block text-2xl text-leaf">{["◯ △", "◒ ◇", "◯ ◇"][index]}</span>{title}</button>)}
  </div>;
}
export function ShapeGenerationWarnings({ generation }: { generation: GeneratedGame["generation"] }) {
  const messages: string[] = [];
  if (generation.warnings.includes("SHAPE_OBJECTS_UNAVAILABLE")) messages.push(`Chưa có học liệu: ${generation.unavailableRequests?.join(", ") || "một số đồ vật được yêu cầu"}`);
  if (generation.warnings.includes("SHAPE_OBJECTS_SKIPPED")) messages.push("Một số đồ vật chưa tạo được câu hỏi rõ ràng nên đã bỏ qua");
  if (generation.warnings.includes("SHAPE_MIXED_COMPLETED")) messages.push("Đã thêm một câu loại còn lại để trò có cả hình phẳng và hình khối");
  return messages.length ? <ul role="status" className="space-y-2 rounded-2xl border border-sun-edge/30 bg-sun-soft p-4 text-sm leading-6 text-ink">{messages.map((message) => <li key={message}>{message}</li>)}</ul> : null;
}
