import re,shutil
from PIL import Image
P='un/word/document.xml'; x=open(P,encoding='utf8').read()
rels=open('un/word/_rels/document.xml.rels').read()
D='/Users/nguyenhongson/Documents/Learning/TutorMatching/docs/report/'
T=lambda s:''.join(re.findall(r'<w:t[^>]*>([^<]*)</w:t>',s))
paras=lambda: list(re.finditer(r'<w:p[ >](?:(?!<w:p[ >]).)*?</w:p>',x,re.S))
def para_idx(prefix):
    ps=paras(); hits=[i for i,m in enumerate(ps) if T(m.group(0)).startswith(prefix)]; assert len(hits)==1,(prefix,hits); return ps,hits[0]
# --- image swaps (before renumbering)
for cap,src in [('Hình 5.1. ',D+'diagrams/uc_all.png'),('Hình 5.12.',D+'diagrams/erd.png'),('Hình 7.13. Trang tổng quan',D+'hinh_7_12_tong_quan_gia_su.png')]:
    ps,i=para_idx(cap); img=ps[i-1].group(0); assert '<w:drawing' in img,cap
    rid=re.search(r'r:embed="(rId\d+)"',img).group(1)
    tgt=re.search(r'Id="%s"[^>]*Target="([^"]+)"'%rid,rels) or re.search(r'Target="([^"]+)"[^>]*Id="%s"'%rid,rels)
    tgt=tgt.group(1); assert tgt.endswith('.png'),tgt
    shutil.copy(src,'un/word/'+tgt)
    w,h=Image.open(src).size
    cx=int(re.search(r'<wp:extent cx="(\d+)"',img).group(1)); cy=int(cx*h/w)
    new=re.sub(r'(<wp:extent cx="\d+" cy=")\d+',r'\g<1>%d'%cy,img)
    new=re.sub(r'(<a:ext cx="\d+" cy=")\d+',r'\g<1>%d'%cy,new)
    x=x.replace(img,new,1); print('img',cap,tgt,cy)
# --- delete Hình 7.8 block (description, image, caption)
ps,i=para_idx('Hình 7.8. Trang nhu cầu đã đăng')
assert '<w:drawing' in ps[i-1].group(0) and T(ps[i-2].group(0)).startswith('Trang “Nhu cầu đã đăng”')
x=x[:ps[i-2].start()]+x[ps[i].end():]
def ren(m):
    n=int(m.group(1)); return f'Hình 7.{n-1}.' if n>=9 else m.group(0)
x=re.sub(r'Hình 7\.(\d+)\.',ren,x)
# --- BR-13 row: clone BR-12 row
rows=re.findall(r'<w:tr\b(?:(?!<w:tr\b).)*?</w:tr>',x,re.S)
r12=[r for r in rows if T(r).startswith('BR-12')]; assert len(r12)==1
t12=T(r12[0]); old_rule=t12[len('BR-12'):]
r13=r12[0].replace('>BR-12<','>BR-13<',1).replace(old_rule,'Khóa tài khoản không xóa lịch sử yêu cầu thuê và tin nhắn; tài khoản bị khóa không đăng nhập được.',1)
r13=re.sub(r' w14:paraId="[0-9A-F]+"','',r13)
assert r13!=r12[0] and 'BR-13' in T(r13)
x=x.replace(r12[0],r12[0]+r13,1)
# --- text edits
E=[('gia sư phù hợp nhận thông báo và ứng tuyển.','gia sư phù hợp nhận thông báo về nhu cầu đó.'),
('câu mô tả được lưu thành bài đăng nhu cầu; gia sư phù hợp nhận thông báo và gửi lời ứng tuyển, người học xem hồ sơ rồi chọn người để gửi yêu cầu thuê.','câu mô tả được lưu thành bài đăng nhu cầu và gửi thông báo tới các gia sư phù hợp; người học xem hồ sơ các gia sư được gợi ý rồi chọn người để gửi yêu cầu thuê.'),
('bài hiển thị 30 ngày; mỗi gia sư phù hợp ứng tuyển một lần cho mỗi bài.','bài được gửi tới các gia sư phù hợp và hiển thị 30 ngày.'),
('đăng nhu cầu và xem gia sư ứng tuyển,','đăng nhu cầu tìm gia sư,'),
('nhận bài đăng nhu cầu phù hợp và ứng tuyển','nhận thông báo bài đăng nhu cầu phù hợp'),
('demand_applications, ',''),('lời ứng tuyển của gia sư, ',''),
('muốn đăng nhu cầu cho gia sư ứng tuyển thì cần đăng nhập.','muốn lưu nhu cầu và gửi tới các gia sư phù hợp thì cần đăng nhập.'),
('yêu cầu thuê, nhu cầu đã đăng, gia sư của tôi','yêu cầu thuê, gia sư của tôi'),
('danh sách nhu cầu phù hợp để gia sư ứng tuyển.','danh sách nhu cầu của học viên phù hợp với hồ sơ.'),
('về nhu cầu phù hợp và ứng tuyển.','về nhu cầu phù hợp.'),
('04/09 – 04/10/2026','23/09 – 04/10/2026'),
('Bảng 2.2. Công cụ quản lý dự án','Hình 2.1. Công cụ quản lý dự án'),
('Build, chạy, kiểm thử backend và frontend','Build, chạy và kiểm thử backend (frontend dùng npm)'),
('yêu cầu thuê qua, thông báo','yêu cầu thuê, thông báo'),
('Gia sư  chọn','Gia sư chọn'),('diagram  language','diagram language'),
('nhóm tôi','nhóm chúng em'),('>Sheet<','>Google Sheet<'),
('Edora.click','edora.click'),('www.edora.click','edora.click'),
('Hình 5.12.','Hình 5.11.'),
]
for o,n in E:
    assert x.count(o)==1,(o,x.count(o)); x=x.replace(o,n)
open(P,'w',encoding='utf8').write(x)
print('ung tuyen left:',T(x).count('ứng tuyển'), 'Nhu cầu đã đăng' in T(x))
print(re.findall(r'Hình 7\.\d+\. [^<]{0,40}',x))
