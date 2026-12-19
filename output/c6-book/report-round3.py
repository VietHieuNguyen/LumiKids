from pathlib import Path
import re
p=Path(__file__).with_name('report-round2.py')
text=p.read_text('utf8')
text=text.replace('output/c6-round2/','output/c6-round3/').replace('e2e-local-full-matrix-c6-r2/','e2e-local-full-matrix-c6-r3/')
text=text.replace('functional+4','functional+2*len(series)').replace('{4-failed}','{2*len(series)-failed}').replace('| 2 | 4 |','| 2 | {2*len(series)} |')
text=text.replace('| 172 | 172 | 172 |','| 177 | 177 | 177 |')
text=text.replace('Hai lượt đo tải sau tối ưu','Ba lượt đo tải sau tối ưu').replace('Hai lượt xác nhận dưới đây','Ba lượt xác nhận dưới đây').replace('hai lượt đo phía trên','ba lượt đo phía trên').replace('hai lượt mới','ba lượt mới')
text=text.replace('codex/test/qa/chapter-6-offline-evidence','test/gameplay/offline-catalog-and-performance').replace('Commit 861ca68','Commit 4f671e4')
text=text.replace('Kiểm tra phiên đăng nhập vẫn được thực hiện trước bước đọc tài khoản.','Trạng thái phiên và tài khoản được kiểm tra cùng quyền trong một truy vấn. JWT vẫn bắt buộc có sid, kiểm tra chữ ký và hạn dùng ở guard.')
needle='Hai ca PostgreSQL mới đối chiếu với kết quả ORM, người dùng không có vai trò, người dùng không tồn tại, tài khoản bị khóa, quyền trùng và thu hồi vai trò ngay lập tức.'
text=text.replace(needle,needle+' Vòng bổ sung có năm ca kiểm tra phiên hợp lệ, hết hạn, đã thu hồi, không tồn tại và sai chủ sở hữu. Tổng bộ tích hợp hiện có 177 ca.')
text=text.replace('gộp đọc tài khoản, vai trò và quyền thành một SELECT','gộp kiểm tra phiên cùng đọc tài khoản, vai trò và quyền thành một SELECT')
text=text.replace('Kịch bản ghi thêm p95 theo từng API.','Kịch bản ghi thêm p95 theo từng API. Cấu hình C6_PROFILE của launcher ghi CPU, RSS và độ trễ event loop theo từng khoảng 10 giây vào process-metrics.json. Ba lượt đo được xác định trước khi chạy. Metric dùng cặp có mức tăng lớn nhất, không chọn riêng kết quả tốt nhất.')
text=text.replace("'Đạt cả hai lượt mới'","'Đạt cả ba lượt mới'").replace("'Chưa đạt đồng thời cả hai lượt mới'","'Chưa đạt đồng thời cả ba lượt mới'")
# Execute the existing report writer with current data and the amended text.
exec(compile(text,str(p),'exec'))
