export const PARTNER_SCHOOLS = [
  "ĐH Bách Khoa Hà Nội",
  "ĐH Ngoại Thương (FTU)",
  "ĐH Quốc Gia Hà Nội",
  "ĐH Sư Phạm Hà Nội",
  "THPT Chuyên Hà Nội - Amsterdam",
  "THPT Chuyên Khoa Học Tự Nhiên",
  "ĐH Quốc Gia TP.HCM",
  "THPT Chuyên Lê Hồng Phong",
];

export const PLATFORM_PORTRAITS = [
  {
    id: "tutors",
    title: "Đội ngũ Gia sư Tinh hoa",
    description:
      "Mọi hồ sơ gia sư được quản trị viên kiểm duyệt trước khi hiển thị và nhận lớp.",
    ctaLabel: "Khám phá đội ngũ Gia sư",
    ctaHref: "/tutors",
    image:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=900&auto=format&fit=crop",
    badgeTitle: "ThS. Hoàng Minh Đức",
    badgeSubtitle: "Gia sư Toán Chuyên · ĐH Sư Phạm",
    badgeMetric: "Hồ sơ đã duyệt",
  },
  {
    id: "tuition",
    title: "Học phí Minh bạch & Hiệu quả",
    description:
      "Tối ưu ngân sách học tập của gia đình với học phí theo buổi công khai trên hồ sơ và thương lượng trực tiếp với gia sư.",
    ctaLabel: "Xem lộ trình & Học phí",
    ctaHref: "/tutors",
    image:
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?q=80&w=900&auto=format&fit=crop",
    badgeTitle: "Nguyễn Hải Đăng",
    badgeSubtitle: "Học sinh Lớp 9 · Quận Cầu Giấy",
    badgeMetric: "Học phí công khai",
  },
  {
    id: "ai-agents",
    title: "Trợ lý AI Ghép nối Tức thì",
    description:
      "Trí tuệ nhân tạo phân tích mục tiêu, lịch rảnh và phong cách học tập để đề xuất gia sư phù hợp nhất chỉ trong 30 giây.",
    ctaLabel: "Trải nghiệm Trợ lý AI",
    ctaHref: "#ai-concierge",
    image:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=900&auto=format&fit=crop",
    badgeTitle: "Edora AI Agent",
    badgeSubtitle: "Độ tương thích chuyên môn 99.4%",
    badgeMetric: "Gợi ý theo nhu cầu",
  },
];

export const PERSONA_TABS = [
  {
    id: "parents",
    label: "Học sinh & Phụ huynh",
    eyebrow: "DÀNH CHO GIA ĐÌNH & HỌC VIÊN",
    title: "Tìm đúng người thầy truyền cảm hứng chỉ sau một câu mô tả.",
    description:
      "Không còn mất hàng tuần tìm kiếm trên các hội nhóm. Trợ lý AI của Edora đối chiếu mục tiêu điểm số, tính cách của con và ngân sách gia đình để chọn ra 3 gia sư xuất sắc nhất.",
    bullets: [
      "Hồ sơ gia sư được quản trị viên duyệt",
      "Học thử 2 buổi đầu tiên để đánh giá mức độ phù hợp",
      "Báo cáo tiến độ và nhận xét sau từng buổi học",
    ],
    ctaLabel: "Tìm gia sư cho con ngay",
    ctaHref: "/tutors",
    image:
      "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?q=80&w=1000&auto=format&fit=crop",
    overlayHeader: "Đề xuất Gia sư Toán Lớp 9 — Cầu Giấy",
    overlayItems: [
      {
        name: "Nguyễn Tuấn Anh",
        role: "ĐH Bách Khoa · 4 năm KN",
        score: "Phù hợp",
      },
      {
        name: "Trần Thu Hà",
        role: "ĐH Sư Phạm · Giải Nhất HSG",
        score: "Phù hợp",
      },
    ],
  },
  {
    id: "tutors",
    label: "Gia sư Tài năng",
    eyebrow: "DÀNH CHO GIÁO VIÊN & SINH VIÊN GIỎI",
    title: "Phát triển sự nghiệp giảng dạy 1-1 chuyên nghiệp, không lo phí ẩn.",
    description:
      "Hệ thống tự động thông báo các lớp học đúng chuyên môn, khu vực và mức học phí kỳ vọng của bạn. Tập trung vào giảng dạy, mọi thủ tục quản lý lịch học đã có AI hỗ trợ.",
    bullets: [
      "Nhận lớp đúng chuyên môn và khu vực ưu tiên",
      "Nhắn tin trực tiếp và theo dõi lịch dạy từng buổi",
      "Xây dựng thương hiệu cá nhân với hồ sơ đánh giá thực tế",
    ],
    ctaLabel: "Đăng ký làm Gia sư",
    ctaHref: "/register",
    image:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=1000&auto=format&fit=crop",
    overlayHeader: "Lớp mới phù hợp với Hồ sơ của bạn",
    overlayItems: [
      {
        name: "Toán 12 Luyện thi ĐH",
        role: "Quận Đống Đa · 300k/buổi",
        score: "Mới đăng 5 phút",
      },
      {
        name: "Tư duy Logic AMC8",
        role: "Học Online · 280k/buổi",
        score: "Ưu tiên cao",
      },
    ],
  },
  {
    id: "exam-prep",
    label: "Luyện thi & Quốc tế",
    eyebrow: "ÔN THI CHUYÊN, ĐẠI HỌC & IELTS / SAT",
    title: "Lộ trình tăng tốc điểm số cùng các Thủ khoa & Thạc sĩ.",
    description:
      "Chinh phục kỳ thi vào lớp 10 Chuyên, Đánh giá năng lực ĐHQG, IELTS 7.5+ và SAT 1500+ với giáo trình cá nhân hóa theo từng giai đoạn nước rút.",
    bullets: [
      "Ngân hàng đề thi thử chuẩn cấu trúc mới nhất 2026",
      "Phân tích lỗi sai chi tiết bằng AI sau mỗi bài kiểm tra",
      "Cam kết đầu ra bằng hợp đồng đào tạo minh bạch",
    ],
    ctaLabel: "Khám phá lộ trình luyện thi",
    ctaHref: "/tutors",
    image:
      "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?q=80&w=1000&auto=format&fit=crop",
    overlayHeader: "Lộ trình Nước rút 12 Tuần — IELTS & Chuyên",
    overlayItems: [
      {
        name: "IELTS Writing & Speaking",
        role: "Mục tiêu 7.5+ · GV 8.5 IELTS",
        score: "Luyện thi",
      },
      {
        name: "Toán Chuyên vào Lớp 10",
        role: "Chuyên KHTN & Ams",
        score: "Luyện thi chuyên",
      },
    ],
  },
  {
    id: "management",
    label: "Quản lý & Theo dõi",
    eyebrow: "LỊCH HỌC & BUỔI HỌC",
    title: "Mọi tương tác giữa Gia đình và Gia sư trong một không gian số.",
    description:
      "Theo dõi lịch từng buổi, xác nhận buổi đã học, nhắn tin và đánh giá gia sư ngay trên điện thoại hoặc máy tính.",
    bullets: [
      "Lịch học từng buổi và thông báo khi lớp có thay đổi",
      "Xác nhận buổi đã học, hoàn tiền buổi chưa học khi hủy lớp",
      "Nhắn tin trực tiếp với gia sư",
    ],
    ctaLabel: "Xem quy trình",
    ctaHref: "#workflow",
    image:
      "https://images.unsplash.com/photo-1552664730-d307ca884978?q=80&w=1000&auto=format&fit=crop",
    overlayHeader: "Tình hình lớp học",
    overlayItems: [
      {
        name: "Chuyên cần",
        role: "Hoàn thành 16/16 buổi học",
        score: "Đúng hạn",
      },
      {
        name: "Đánh giá gia sư",
        role: "Sau khi hoàn tất lớp",
        score: "5 / 5",
      },
    ],
  },
];

export const PROGRAM_LEVELS = [
  {
    level: "Tiểu học (Lớp 1 – 5)",
    focus: "Xây dựng nền tảng Toán tư duy, Tiếng Việt & Tiếng Anh trẻ em",
    tutors: "Lớp 1–5",
    subjects: ["Toán Tư duy", "Tiếng Anh thiếu nhi", "Rèn chữ & Đọc hiểu"],
  },
  {
    level: "THCS & Ôn thi vào 10 (Lớp 6 – 9)",
    focus: "Bứt phá điểm số học kỳ và chinh phục trường Chuyên, lớp Chọn",
    tutors: "Lớp 6–9",
    subjects: [
      "Toán Hình & Đại",
      "Ngữ Văn",
      "Tiếng Anh",
      "KHTN (Lý - Hóa - Sinh)",
    ],
  },
  {
    level: "THPT & Luyện thi ĐH (Lớp 10 – 12)",
    focus: "Luyện đề chuyên sâu Tốt nghiệp THPT & Đánh giá năng lực",
    tutors: "Lớp 10–12",
    subjects: ["Toán 12", "Vật Lý", "Hóa Học", "Sinh Học", "ĐGNL ĐHQG"],
  },
  {
    level: "Chứng chỉ Quốc tế & Đi làm",
    focus: "Luyện thi IELTS, SAT, Giao tiếp thương mại & Lập trình",
    tutors: "Ngoại ngữ & kỹ năng",
    subjects: [
      "IELTS 7.5+",
      "SAT Math/Verbal",
      "Python & Web",
      "Tiếng Trung / Nhật",
    ],
  },
];
