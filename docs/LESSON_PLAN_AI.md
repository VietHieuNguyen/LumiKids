# AI cho giáo án (UC-AI-01, phần viết lại của UC-AI-02)

Cập nhật 11/12/2026. Không đổi DB. Chưa gọi Gemini thật lần nào.

## Luồng
- **Soạn nháp:** `/teacher/lesson-plans` → "Soạn với AI" → xem bản nháp → "Lưu nháp và chỉnh sửa". API `POST /teacher/lesson-plans/ai-draft` không lưu gì; giáo án chỉ được tạo ở bước cuối bằng `POST /teacher/lesson-plans`.
- **Viết lại một phần:** nút "AI viết lại" dưới từng phần và từng hoạt động trong trình soạn. API `POST /teacher/lesson-plans/:id/ai-rewrite` chỉ trả về văn bản; nội dung đổi khi giáo viên bấm "Thay nội dung", có "Hoàn tác", và chỉ lưu khi bấm Lưu.
- Web → Nest (`lesson-ai.service.ts`) → FastAPI (`services/ai/app/lesson_plan.py`: `/v1/lesson-plan-drafts`, `/v1/lesson-section-rewrites`) → Gemini.

## Quy tắc
- Quyền `MANAGE_LESSON_PLANS`; viết lại chỉ với giáo án của mình.
- Tối đa 2 lần gọi model mỗi yêu cầu, tổng 30 giây; không thử lại khi lỗi khóa, hạn mức hoặc cấu hình. Mỗi giáo viên một yêu cầu tại một thời điểm.
- Thiếu một trong bốn phần hoặc loại trò ngoài chuẩn đã chọn thì bản nháp không hợp lệ. Số phút các hoạt động được chỉnh để cộng đúng thời lượng.
- Trò chơi AI gợi ý chỉ là loại trò trong `ACTIVITY_CATALOG`, ghi "cần tạo hoặc chọn từ kho" trong nội dung hoạt động; không tự gắn `versionId`. Ngay trong bản nháp, giáo viên chọn được một trò ACTIVE cùng loại, cùng nhóm tuổi trong kho để gắn luôn; hệ thống không tự chọn vì kho không có thông tin chủ đề.
- BR-08: trước khi gửi, server thay họ tên đầy đủ của trẻ trong các lớp giáo viên phụ trách bằng "bé", ẩn email và số điện thoại. Tên gọi một từ (An, Hoa) không lọc được vì trùng từ thường; form nhắc không nhập tên trẻ.
- Chưa cấu hình AI thì báo `AI_NOT_CONFIGURED`, không hiện nội dung mẫu thay thế.
- Lượt gọi ghi `AiTokenUsage` với `LESSON_PLAN_DRAFT` / `LESSON_PLAN_REWRITE`. `promptVersion` (`lesson-plan-v1`) chỉ có trong log của dịch vụ AI, chưa có cột DB.

## Chưa làm
- Nhãn "Gợi ý AI" và bản gốc AI không còn sau khi lưu (cần thêm cột DB).
- Chưa đo mốc 20 giây (AC-01) và chất lượng nội dung với Gemini thật.
- UC-AI-03, UC-AI-05, UC-AI-06 và lịch dạy của UC-AI-04.
