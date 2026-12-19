# Đo API giáo viên trên máy local ngày 19/12/2026

| Lượt đo | p95 10 VU | p95 50 VU | Thay đổi | TECH-01 ≤ 2 giây | TECH-02 ≤ 20% |
|---|---:|---:|---:|---|---|
| [Trước](before.jsonl) | 15,60 ms | 27,69 ms | +77,52% | Đạt | Chưa đạt |
| [Sau 1](after-1.jsonl) | 9,94 ms | 15,54 ms | +56,31% | Đạt | Chưa đạt |
| [Sau 2](after-2.jsonl) | 14,37 ms | 13,39 ms | −6,85% | Đạt | Đạt |

Bản đầu build từ dev c0e518f. Hai bản sau có thay đổi truy vấn phiên và quyền trong bfb9b72. PostgreSQL 16 tạm, pool 10, k6 1.4.2, Linux với Podman. Mỗi lượt có 600 và 3.000 kiểm tra thành công ở 10 và 50 VU. Mỗi hồ sơ có 5 yêu cầu khởi động riêng ở 1 VU.

Hai lượt đầu dùng lệnh tạm gọi k6 qua container. Lượt cuối dùng lệnh trong [hướng dẫn QA](../../../README.md). Cả ba dùng cùng teacher.js và tài khoản giả chưa có dữ liệu lớp và giáo án riêng. Có hoạt động kiểm thử khác trên máy trong lúc đo lượt đầu. Đây là số đo thăm dò, chưa cô lập được tác động của thay đổi SQL. LOAD-02 còn mở vì mức tăng p95 chưa ổn định. Cần lặp lại trên máy riêng với dữ liệu đại diện và theo dõi thời gian chờ pool, truy vấn và độ trễ event loop.

Chạy từ gốc repo để kiểm tra lại số liệu. Mã trả về 1 phản ánh các lần không đạt.

```bash
node qa/metrics/check-load.mjs qa/performance/results/2026-12-19/*.jsonl
```
