import { ageInMonths, vietnamDate } from "@lumikids/shared";

export function familyAge(dob: string, now = new Date()) {
  const today = vietnamDate(now);
  const months = ageInMonths(dob, today);
  const warning = !dob
    ? ""
    : months < 0
      ? "Ngày sinh không thể ở tương lai."
      : months < 36
        ? "Con chưa đủ 3 tuổi. Kho trò chơi sẽ mở từ sinh nhật 3 tuổi."
        : months >= 72
          ? "Con đã qua độ tuổi của kho trò chơi."
          : "";
  return { warning, today: today.toISOString().slice(0, 10), months };
}
