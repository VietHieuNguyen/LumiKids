from pathlib import Path
import shutil
root=Path(__file__).resolve().parent
for name in ['collect.mjs','tables.mjs']:
 p=root/name;backup=root/(name+'.round3')
 if not backup.exists():shutil.copyfile(p,backup)
 text=backup.read_text('utf8').replace('output/c6-round3/','output/c6-round4/').replace('e2e-local-full-matrix-c6-r3/','e2e-local-full-matrix-c6-r4/').replace('e2e-local-teachers-atomic10-','e2e-local-teachers-lists10-')
 if name=='collect.mjs':
  text=text.replace("const hashes={};","const hashes={};\nfor(const p of ['apps/api/src/modules/classrooms/classrooms.repository.ts','apps/api/src/modules/lesson-plans/lesson-plans.repository.ts','qa/performance/teacher.js','qa/performance/teachers.mjs','qa/performance/profile.mjs','output/chuong6-preparation/run_local_e2e.py'])sources.add(p);")
 else:
  text=text.replace('Gộp trạng thái phiên, tài khoản và quyền thành một SQL không cache. Kiểm tra phiên hết hạn, thu hồi và sai chủ. Đo ba lượt cùng CPU và event loop.','Gộp kiểm tra phiên và quyền, trả sớm khi danh sách rỗng, đọc quan hệ song song khi có dữ liệu. Có test payload, 52 giáo án, phân trang và cách ly người dùng. Ba lượt tải giữ nguyên 60 giây.')
 p.write_text(text,encoding='utf8')
print('Existing workbook builder now reads round 4')
