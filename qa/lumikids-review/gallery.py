"""Offline evidence viewer. Only reads local screenshot metadata, never session state."""
from base64 import b64encode
from pathlib import Path
import json
from html import escape
from collections import Counter

labels = dict(teacher='Giáo viên',guardian='Phụ huynh',child='Trẻ',admin='Quản trị',public='Công khai')
items=[]
for role in labels:
    for f in sorted(Path('evidence').glob(role+'-*.json')):
        item=json.loads(f.read_text())
        assert item['file']==f.stem and item['role']==role
        items.append(item)
by_id={i['file']:i for i in items}
assert len(items)==100
assert 'Nháp riêng lớp' in by_id['teacher-40']['text']
assert 'Nháp riêng lớp' not in by_id['teacher-41']['text']
assert 'Trần Bảo Chi' not in by_id['teacher-42']['text']
assert 'Kiểm tra lịch sử nội bộ' not in by_id['guardian-02']['text']
assert 'Đã lưu kết quả' in by_id['child-13']['text']
assert 'Đã mở bài luyện phù hợp' in by_id['guardian-15']['text']
assert 'Còn 2 lượt' in by_id['teacher-39']['text']
counts=Counter(i['role'] for i in items)
head="""<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>LumiKids · 100 ảnh nghiệm thu</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f6ef;color:#183829;font:16px/1.52 system-ui}
main{margin:auto;max-width:1460px;padding:28px 4%}b,small{color:#416854}h1{font-size:clamp(28px,4vw,50px);line-height:1.1;margin:.35em 0}
p{max-width:950px}aside{padding:15px 20px;background:#ffeac6;border-left:5px solid #af6224;border-radius:10px;max-width:1100px}
nav{position:sticky;top:0;background:#f5f6eff7;padding:14px 0;display:flex;gap:7px;flex-wrap:wrap;z-index:1}
button,input{font:inherit;padding:8px 14px;background:white;border:1px solid #ccd6ca;border-radius:12px;color:inherit;cursor:pointer}
button:hover,button.active{background:#18563e;color:white}input{flex:1;min-width:150px;cursor:text}
section{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,310px),1fr));gap:19px}
article{border-radius:18px;border:1px solid #dce5d9;overflow:hidden;background:white;cursor:zoom-in}
article img{width:100%;aspect-ratio:1.58;object-fit:cover;object-position:top;display:block;border-bottom:1px solid #ddd}article div{padding:12px 17px 17px}
article:hover{box-shadow:0 6px 24px #113a2014}h3{font-size:16px;margin:4px 0}
dialog{padding:0;width:96vw;max-width:1540px;height:95vh;border:none;border-radius:14px;color:inherit}
dialog::backdrop{background:#0b251ee0}dialog header{position:sticky;top:0;display:flex;background:white;align-items:center;padding:12px;gap:8px}
strong{flex:1}dialog img{display:block;width:100%;cursor:zoom-in}dialog img.zoom{width:auto;max-width:none;cursor:zoom-out}a{color:#235a48}
</style><main><b>LumiKids &nbsp; / &nbsp; 13.12.2026 &nbsp; / &nbsp; 68e3f77</b>
<h1>100 ảnh nghiệm thu</h1>
<p>Ảnh chụp trên Chromium với dữ liệu mẫu. Chọn ảnh để xem toàn trang, bấm lần nữa để phóng to. Dùng ← → để chuyển ảnh, Esc để đóng.</p>
<aside><strong>Lỗi hiển thị trò Xem giờ</strong> · Ảnh Trẻ 08, 11 và 12. Mặt đồng hồ có kích thước 0 × 0 ở bốn khổ màn hình. Ảnh 13 ghi nhận kết quả sau khi dùng bàn phím. Thiết bị thử nghiệm thiếu giọng đọc tiếng Việt.</aside>
<p>Nháp dùng mẫu có sẵn. Chưa thử Gemini, gửi email thật, dịch vụ lưu trữ ảnh ngoài hoặc tải đồng thời ở quy mô trường. Ảnh ghi lại từng trạng thái trong quá trình chạy, dữ liệu cuối có thể khác.</p>
<div id="quick"></div><nav><button data-role="" class="active">Tất cả</button>"""
for role,label in labels.items():
    head+=f'<button data-role="{role}">{label} · {counts[role]}</button>'
head+='''<input id="q" type="search" placeholder="Tìm trong nội dung ảnh" aria-label="Tìm kiếm"></nav>
<section></section><dialog><header><button id="prev">←</button><button id="next">→</button><strong></strong><a download>Tải PNG</a><button id="close">Đóng</button></header><img alt="Ảnh toàn trang"></dialog></main>'''
body=''
for i in items:
    png=Path('evidence',i['file']+'.png').read_bytes()
    assert png.startswith(b'\x89PNG')
    name=labels[i['role']]+' · '+i['file'].split('-')[1]
    body+=f"""<article tabindex="0" role="button" id="{i['file']}" data-role="{i['role']}" data-text="{escape(i['text'])}"><img loading="lazy" alt="{escape(i['title'])}" src="data:image/png;base64,{b64encode(png).decode()}"><div><small>{name}</small><h3>{escape(i['title'])}</h3></div></article>"""
script="""<script>
const $=x=>document.querySelector(x), all=[...document.querySelectorAll('article')],d=$('dialog'),im=$('dialog img');
let selected='',pos,visible=all;
const clean=t=>t.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replaceAll('đ','d');
function filter(){visible=all.filter(a=>{a.hidden=!!((selected&&a.dataset.role!==selected)||!clean(a.innerText+a.dataset.text).includes(clean($('#q').value)));return !a.hidden});}
function show(i){pos=(i+visible.length)%visible.length;const a=visible[pos];im.src=a.querySelector('img').src;im.className='';$('dialog strong').textContent=a.querySelector('small').textContent+' · '+a.querySelector('h3').textContent;$('dialog a').href=im.src;$('dialog a').download=a.id+'.png';if(!d.open)d.showModal();d.scrollTo(0,0)}
for(const a of all){a.onclick=()=>show(visible.indexOf(a));a.onkeydown=e=>{if(e.key==='Enter')a.click()}}
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>{$('nav .active').classList.remove('active');b.classList.add('active');selected=b.dataset.role;filter()}
$('#q').oninput=filter;im.onclick=()=>im.classList.toggle('zoom');$('#close').onclick=()=>d.close();$('#prev').onclick=()=>show(pos-1);$('#next').onclick=()=>show(pos+1);
d.onkeydown=e=>{if(e.key==='ArrowLeft')show(pos-1);if(e.key==='ArrowRight')show(pos+1)}
for(const [name,id] of Object.entries({'Hết lượt':'child-02','Cấp lượt':'teacher-31','Xin cả hai':'teacher-38','Người sửa':'guardian-02','Chuyển lớp':'teacher-40','Khóa mã':'admin-21','Lỗi đồng hồ':'child-11'})){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{$('#q').value='';$('nav button').click();$('#'+id).click()};$('#quick').append(b,' ')}
</script></html>"""
Path('LumiKids-100.html').write_text(head.replace('<section></section>',f'<section>{body}</section>')+script)
print(counts)
