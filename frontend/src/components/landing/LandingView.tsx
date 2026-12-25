"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Image } from "@/components/ui/image";
import LandingDemandChat from "@/components/landing/LandingDemandChat";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Pause,
  Play,
  TrendingUp,
  Video,
} from "@/components/icons";
import {
  PARTNER_SCHOOLS,
  PERSONA_TABS,
  PLATFORM_PORTRAITS,
  PROGRAM_LEVELS,
} from "@/data";
import section1Img from "@assets/imgs/section-1.webp";
import { AUTH_OPEN_TYPES } from "@/lib/navigation/transition-types";

export default function LandingView() {
  const [marqueePaused, setMarqueePaused] = useState(false);
  const [activePersonaIndex, setActivePersonaIndex] = useState(0);
  const [selectedLearningMode, setSelectedLearningMode] = useState<
    "online" | "home" | "hybrid"
  >("hybrid");

  const activePersona = PERSONA_TABS[activePersonaIndex];

  // Next.js drops the hash scroll when loading.tsx renders before this page.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <div className="min-h-screen bg-surface-subtle text-brand-950 selection:bg-brand selection:text-white overflow-x-clip">
      {/* =====================================================================
          SECTION 1: WORKDAY FULL-BLEED HERO + AI CONCIERGE BAR
      ===================================================================== */}
      <section id="hero" className="px-3 sm:px-6 pt-3 pb-4">
        <div className="relative mx-auto min-h-190 lg:min-h-210 rounded-[36px] overflow-hidden flex flex-col justify-between px-4 sm:px-10 lg:px-16 py-14 sm:py-20 shadow-xl">
          {/* Background Photography (User's section-1.webp) */}
          <div className="absolute inset-0">
            <Image
              src={section1Img.src}
              alt="Hai học sinh cùng học tập và khám phá tri thức trên Edora"
              rounded="none"
              className="w-full h-full object-cover object-center scale-102"
            />
          </div>

          {/* Multi-Stop Editorial Scrim Overlay for High Contrast Readability */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-b from-brand-950/75 via-brand-950/55 to-brand-950/88"
          />

          {/* Top Spacer */}
          <div aria-hidden="true" className="relative z-10 h-2" />

          {/* Center Editorial Display Stack + Workday AI Concierge Input */}
          <div className="relative z-10 max-w-4xl mx-auto w-full text-center space-y-6 sm:space-y-8 my-auto">
            <h1 className="text-4xl sm:text-6xl lg:text-[68px] lg:leading-18 font-bold tracking-tight text-white">
              Kết nối gia sư chuẩn xác.
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-white/90 max-w-2xl mx-auto font-medium">
              Kết nối học sinh và gia sư 1-1 trên một nền tảng — mô tả nhu cầu
              bằng lời, hệ thống gợi ý gia sư phù hợp rồi hai bên thương lượng
              và theo dõi từng buổi học.
            </p>

            {/* Workday AI Concierge Pill Input + Suggestion Pills */}
            <div className="pt-2">
              <LandingDemandChat />
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 2: WORKDAY ROUNDED-36 TRUST & PARTNER MARQUEE
      ===================================================================== */}
      <section id="logo-marquee" className="px-3 sm:px-6 py-3">
        <div className="max-w-[1776px] mx-auto rounded-[36px] bg-surface-card border border-border-default px-6 sm:px-10 lg:px-14 py-7 flex flex-col lg:flex-row items-center justify-between gap-6 shadow-2xs">
          <p className="text-base font-semibold text-brand lg:max-w-xs text-center lg:text-left shrink-0">
            Kết nối với sinh viên tại các trường đại học lớn.
          </p>

          {/* Partner School Badges Strip */}
          <div className="flex-1 overflow-hidden w-full">
            <div
              className={`flex flex-wrap lg:flex-nowrap items-center justify-center lg:justify-between gap-3 sm:gap-4 transition-opacity ${
                marqueePaused ? "opacity-75" : "opacity-100"
              }`}
            >
              {PARTNER_SCHOOLS.slice(0, 6).map((school) => (
                <div
                  key={school}
                  className="inline-flex items-center gap-2 rounded-full bg-surface-subtle border border-border-default px-4 py-2 text-sm sm:text-base font-semibold text-brand whitespace-nowrap"
                >
                  <span>{school}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Workday Marquee Play / Pause Control Button */}
          <button
            type="button"
            onClick={() => setMarqueePaused((prev) => !prev)}
            aria-label={
              marqueePaused
                ? "Tiếp tục chạy danh sách đối tác"
                : "Tạm dừng danh sách đối tác"
            }
            className="w-10 h-10 rounded-full border border-border-default hover:bg-gray-900/5 text-brand flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            {marqueePaused ? (
              <Play className="w-4 h-4" />
            ) : (
              <Pause className="w-4 h-4" />
            )}
          </button>
        </div>
      </section>

      {/* =====================================================================
          SECTION 3: WORKDAY 3-COLUMN PLATFORM PORTRAIT GRID
          ("The trusted agentic platform for people, money, and agents.")
      ===================================================================== */}
      <section
        id="about"
        className="max-w-[1776px] mx-auto px-4 sm:px-8 py-20 lg:py-28"
      >
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-5xl lg:text-6xl lg:leading-15 font-semibold tracking-tight text-brand-900">
            Nền tảng kết nối Gia sư, Học phí và Trợ lý AI đáng tin cậy.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-9 mt-14 lg:mt-20">
          {PLATFORM_PORTRAITS.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between space-y-6 group"
            >
              <div className="space-y-6">
                {/* 3:4 Portrait Container with Floating Glass UI Overlay */}
                <div className="relative aspect-3/4 w-full max-w-sm mx-auto md:max-w-none rounded-3xl overflow-hidden bg-brand-950 shadow-md">
                  <div className="absolute inset-0">
                    <Image
                      src={item.image}
                      alt={item.title}
                      rounded="none"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-linear-to-t from-brand-950/80 via-transparent to-transparent"
                  />

                  {/* Floating Frosted Glass UI Pill Card inside Portrait */}
                  <div className="absolute bottom-4 left-4 right-4 rounded-2xl bg-white/88 backdrop-blur-xl border border-white/60 p-4 shadow-lg">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-base font-semibold text-brand-950 leading-tight">
                          {item.badgeTitle}
                        </p>
                        <p className="text-sm text-content-secondary mt-0.5">
                          {item.badgeSubtitle}
                        </p>
                      </div>
                      <span className="rounded-full bg-brand-50 text-brand px-2.5 py-1 text-sm font-semibold shrink-0">
                        {item.badgeMetric}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Editorial Card Copy */}
                <div className="space-y-3">
                  <h3 className="text-2xl leading-7 font-semibold text-brand-950">
                    {item.title}
                  </h3>
                  <p className="text-base leading-6 text-content-secondary">
                    {item.description}
                  </p>
                </div>
              </div>

              {/* Workday Soft-Tint Pill CTA (rgba(21, 29, 38, 0.08)) */}
              <div>
                <Link
                  href={item.ctaHref}
                  className="inline-flex items-center gap-2 rounded-full bg-gray-900/8 hover:bg-gray-900/14 text-brand font-semibold text-base px-6 py-3 transition-colors"
                >
                  <span>{item.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* =====================================================================
          SECTION 4: WORKDAY DARK NAVY ROUNDED-36 SHOWCASE
          ("Put AI to work for your people" + "Meet Sana")
      ===================================================================== */}
      <section id="ai-platform" className="scroll-mt-20 px-3 sm:px-6 py-4">
        <div className="max-w-[1776px] mx-auto rounded-[36px] bg-linear text-white px-6 sm:px-12 lg:px-20 py-20 lg:py-28 shadow-xl">
          {/* Part A: Centered H2 + Interactive Persona Pill Tabs */}
          <div className="max-w-3xl mx-auto text-center space-y-8">
            <h2 className="text-3xl sm:text-5xl lg:text-[56px] lg:leading-15 font-semibold tracking-tight text-white">
              Đặt công nghệ AI phục vụ việc dạy và học của bạn.
            </h2>

            {/* Pill Tab Bar */}
            <div
              role="tablist"
              aria-label="Giải pháp AI theo nhóm người dùng"
              className="inline-flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-full bg-white/8 border border-white/15"
            >
              {PERSONA_TABS.map((tab, idx) => {
                const isActive = idx === activePersonaIndex;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActivePersonaIndex(idx)}
                    className={`px-5 py-4 rounded-full text-base font-semibold transition-all cursor-pointer ${
                      isActive
                        ? "bg-white text-brand-950 shadow-sm"
                        : "text-white/80 hover:text-white hover:bg-white/8"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Persona 2-Column Showcase */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center mt-14">
            {/* Left: 4:3 Photo + Floating Glass AI Card */}
            <div className="lg:col-span-7 relative aspect-4/3 rounded-3xl overflow-hidden border border-white/15 bg-brand-900">
              <div className="absolute inset-0">
                <Image
                  src={activePersona.image}
                  alt={activePersona.title}
                  rounded="none"
                  className="w-full h-full object-cover"
                />
              </div>
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-linear-to-t from-brand-950/90 via-brand-950/30 to-transparent"
              />
            </div>

            {/* Right: Editorial Persona Copy */}
            <div className="lg:col-span-5 space-y-6 text-left">
              <h3 className="text-4xl sm:leading-9 font-semibold text-white">
                {activePersona.title}
              </h3>
              <ul className="space-y-3 pt-1">
                {activePersona.bullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex items-start gap-2.5 text-base text-white/90"
                  >
                    <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <Link
                  href={activePersona.ctaHref}
                  className="inline-flex items-center gap-2 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm px-6 py-3.5 transition-colors"
                >
                  <span>{activePersona.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>

          {/* Horizontal Divider inside Dark Showcase */}
          <div className="my-20 lg:my-24 border-t border-white/15" />

          {/* Part B: "Meet Sana" Equivalent — Gặp gỡ Edora AI */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left: Stacked White Floating Task Cards over Dark Glass Tablet */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-linear p-6 sm:p-8 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between text-sm text-white/70 pb-2">
                  <span className="font-semibold uppercase tracking-wider text-blue-200">
                    Không gian Điều phối Học tập AI
                  </span>
                  <span>Minh họa</span>
                </div>

                {/* White Floating Card 1 */}
                <div className="rounded-2xl bg-surface-card text-brand-950 p-4 sm:p-5 shadow-lg flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="inline-block rounded-full bg-brand-50 text-brand px-2.5 py-0.5 text-sm font-semibold">
                      Ghép lớp thông minh
                    </span>
                    <p className="text-sm sm:text-base font-semibold">
                      Đã tìm thấy 3 Gia sư Toán Lớp 9 tại Quận Cầu Giấy
                    </p>
                    <p className="text-sm text-content-secondary">
                      Trùng lịch rảnh Tối Thứ 3 &amp; Thứ 6 · Học phí 250k/buổi
                    </p>
                  </div>
                  <span className="w-10 h-10 rounded-full bg-linear text-white flex items-center justify-center shrink-0"></span>
                </div>

                {/* White Floating Card 2 */}
                <div className="rounded-2xl bg-surface-card/95 text-brand-950 p-4 sm:p-5 shadow-md flex items-center justify-between gap-4 sm:ml-6">
                  <div className="space-y-1">
                    <span className="inline-block rounded-full bg-emerald-50 text-emerald-700 px-2.5 py-0.5 text-sm font-semibold">
                      Lộ trình cá nhân hóa
                    </span>
                    <p className="text-sm sm:text-base font-semibold">
                      Tạo giáo án 12 tuần ôn thi vào lớp 10 Chuyên
                    </p>
                    <p className="text-sm text-content-secondary">
                      Tự động phân bổ 24 chuyên đề Đại số &amp; Hình học phẳng
                    </p>
                  </div>
                  <span className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <TrendingUp className="w-4 h-4" />
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Workday 44px Two-Tone Statement + Pill Button with Circle Badge */}
            <div className="lg:col-span-6 space-y-8 text-left">
              <p className="text-2xl sm:text-4xl lg:text-[44px] lg:leading-12 font-semibold tracking-tight">
                <span className="text-white">Gặp gỡ Edora AI. </span>
                <span className="text-white/65">
                  Trợ lý giáo dục thông minh giúp phân tích nhu cầu tự nhiên, tự
                  động hóa lịch học và đồng hành cùng sự tiến bộ mỗi ngày.
                </span>
              </p>

              <div>
                <Link
                  href="#ai-concierge"
                  className="inline-flex items-center gap-3 rounded-full bg-white text-brand hover:bg-gray-100 pl-6 pr-2 py-2 text-base font-semibold shadow-md transition-all"
                >
                  <span>Thử Trợ lý AI ngay</span>
                  <span className="w-9 h-9 rounded-full bg-brand text-white flex items-center justify-center">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 6: WORKDAY STICKY-STACKED PLATFORM CARDS
          ("One platform. Limitless possibilities.")
      ===================================================================== */}
      <section
        id="solutions"
        className="max-w-[1776px] mx-auto
        "
      >
        <div className="max-w-3xl mx-auto text-center mb-14 lg:mb-20">
          <h2 className="text-3xl sm:text-5xl lg:text-[56px] lg:leading-15 font-semibold tracking-tight text-brand-950">
            Một nền tảng. Muôn vàn cơ hội bứt phá.
          </h2>
        </div>

        <div className="space-y-10 lg:space-y-14">
          {/* -----------------------------------------------------------------
              STACK CARD 1: 4-STEP WORKFLOW
          ----------------------------------------------------------------- */}
          <div
            id="workflow"
            className="lg:sticky lg:top-24 z-10 rounded-[36px] bg-surface-card border border-border-default p-6 sm:p-10 lg:p-14 shadow-lg"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* 4-Step Standardized Journey */}
              <div className="lg:col-span-12 space-y-6">
                <h3 className="text-2xl sm:text-4xl sm:leading-9 font-semibold text-brand">
                  Từ lúc gửi yêu cầu đến buổi học đầu tiên.
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    {
                      step: "01",
                      title: "Mô tả nhu cầu bằng ngôn ngữ tự nhiên",
                      desc: "Nhập môn học, lớp, khu vực và học phí mong muốn vào thanh Trợ lý AI.",
                    },
                    {
                      step: "02",
                      title: "Nhận danh sách Gia sư phù hợp",
                      desc: "Xem hồ sơ đã được duyệt, học phí và đánh giá của học viên trước.",
                    },
                    {
                      step: "03",
                      title: "Thương lượng & Chốt lịch học",
                      desc: "Trao đổi giá và lịch với gia sư, chốt thỏa thuận rồi hệ thống xếp lịch từng buổi.",
                    },
                    {
                      step: "04",
                      title: "Theo dõi buổi học & Đánh giá gia sư",
                      desc: "Xác nhận từng buổi đã học, nhắn tin với gia sư và để lại đánh giá khi kết thúc lớp.",
                    },
                  ].map((s) => (
                    <div key={s.step} className="flex items-start gap-3.5">
                      <span className="w-8 h-8 rounded-full bg-linear text-white text-sm font-semibold flex items-center justify-center shrink-0 mt-0.5">
                        {s.step}
                      </span>
                      <div>
                        <p className="text-base font-semibold text-brand">
                          {s.title}
                        </p>
                        <p className="text-sm text-content-secondary mt-0.5">
                          {s.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* -----------------------------------------------------------------
              STACK CARD 2: COMPREHENSIVE SUBJECT & GRADE SOLUTIONS
          ----------------------------------------------------------------- */}
          <div className="lg:sticky lg:top-28 z-20 rounded-[36px] bg-surface-card border border-border-default p-6 sm:p-10 lg:p-14 shadow-xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left (7 cols): 2x2 Education Level Bento */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {PROGRAM_LEVELS.map((prog) => (
                  <div
                    key={prog.level}
                    className="rounded-3xl bg-surface-subtle border border-border-default p-5 space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <BookOpen className="w-5 h-5 text-brand" />
                        <span className="rounded-full bg-brand-50 text-brand px-2.5 py-0.5 text-sm font-semibold">
                          {prog.tutors}
                        </span>
                      </div>
                      <h4 className="text-base font-semibold text-brand-950">
                        {prog.level}
                      </h4>
                      <p className="text-sm text-content-secondary leading-relaxed">
                        {prog.focus}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {prog.subjects.map((subj) => (
                        <span
                          key={subj}
                          className="rounded-full bg-surface-card border border-border-default px-2.5 py-1 text-sm font-semibold text-brand-950"
                        >
                          {subj}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Right (5 cols): Editorial Copy */}
              <div className="lg:col-span-5 space-y-6">
                <span className="inline-block rounded-full bg-brand-50 text-brand px-3.5 py-1 text-sm font-semibold uppercase tracking-wider">
                  CHƯƠNG TRÌNH ĐÀO TẠO TOÀN DIỆN
                </span>

                <h3 className="text-2xl sm:text-[32px] sm:leading-9 font-semibold text-brand-950">
                  Giải pháp học tập chuyên sâu cho mọi cấp học và kỳ thi.
                </h3>

                <p className="text-base leading-6 text-content-secondary">
                  Từ học sinh tiểu học cần xây dựng thói quen tự giác, đến học
                  sinh cuối cấp ôn thi trường Chuyên và chứng chỉ IELTS/SAT quốc
                  tế — Edora đều có đội ngũ chuyên gia đồng hành.
                </p>

                <div>
                  <Link
                    href="/tutors"
                    className="inline-flex items-center gap-2 rounded-full bg-gray-900/8 hover:bg-gray-900/14 text-brand-950 font-semibold text-sm px-6 py-3 transition-colors"
                  >
                    <span>Khám phá tất cả môn học</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* -----------------------------------------------------------------
              STACK CARD 3: FLEXIBLE 1-ON-1 LEARNING MODES (ONLINE / HOME / HYBRID)
          ----------------------------------------------------------------- */}
          <div className="lg:sticky lg:top-32 z-30 rounded-[36px] bg-surface-card border border-border-default p-6 sm:p-10 lg:p-14 shadow-2xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left (7 cols): Interactive Learning Mode Selector */}
              <div className="lg:col-span-7 rounded-3xl bg-brand-950 text-white p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-blue-200">
                    <Video className="w-4 h-4 text-amber-300" />
                    <span>Mô hình học tập linh hoạt</span>
                  </div>
                  <div className="inline-flex rounded-full bg-white/10 p-1 gap-1">
                    {[
                      { id: "home" as const, label: "Tại nhà 1-1" },
                      { id: "online" as const, label: "Trực tuyến HD" },
                      { id: "hybrid" as const, label: "Kết hợp Hybrid" },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedLearningMode(m.id)}
                        className={`px-3 py-1 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                          selectedLearningMode === m.id
                            ? "bg-white text-brand-950"
                            : "text-white/75 hover:text-white"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-white/10 border border-white/15 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-lg font-semibold text-white">
                      {selectedLearningMode === "home" &&
                        "Gia sư dạy kèm trực tiếp tại nhà riêng"}
                      {selectedLearningMode === "online" &&
                        "Lớp học trực tuyến tương tác bảng viết hai chiều"}
                      {selectedLearningMode === "hybrid" &&
                        "Linh hoạt kết hợp học tại nhà và trực tuyến"}
                    </h4>
                    <span className="rounded-full bg-emerald-400/20 text-emerald-200 px-3 py-1 text-sm font-semibold">
                      Học thử miễn phí
                    </span>
                  </div>
                  <p className="text-sm text-white/80 leading-relaxed">
                    {selectedLearningMode === "home" &&
                      "Gia sư đã xác thực lý lịch đến tận nhà hướng dẫn 1-1, rèn luyện tư thế ngồi học và phương pháp ghi chép khoa học."}
                    {selectedLearningMode === "online" &&
                      "Học cùng gia sư ở bất kỳ đâu, không mất thời gian di chuyển."}
                    {selectedLearningMode === "hybrid" &&
                      "Học trực tiếp vào cuối tuần và bổ trợ giải đáp bài tập trực tuyến trong tuần trước các kỳ thi quan trọng."}
                  </p>
                </div>
              </div>

              {/* Right (5 cols): Editorial Copy */}
              <div className="lg:col-span-5 space-y-6">
                <span className="inline-block rounded-full bg-brand-50 text-brand px-3.5 py-1 text-sm font-semibold uppercase tracking-wider">
                  TỐI ƯU CHO MỌI GIA ĐÌNH
                </span>

                <h3 className="text-2xl sm:text-[32px] sm:leading-9 font-semibold text-brand-950">
                  Gói học kèm 1-1 thiết kế riêng cho từng mục tiêu &amp; ngân
                  sách.
                </h3>

                <p className="text-base leading-6 text-content-secondary">
                  Dù bạn muốn học trực tiếp tại nhà ở Hà Nội, TP.HCM, Đà Nẵng
                  hay học trực tuyến cùng gia sư trường top đầu, Edora luôn đảm
                  bảo quyền lợi tối đa cho phụ huynh.
                </p>

                <div>
                  <Link
                    href="/register"
                    transitionTypes={AUTH_OPEN_TYPES}
                    className="inline-flex items-center gap-2 rounded-full bg-gray-900/8 hover:bg-gray-900/14 text-brand-950 font-semibold text-sm px-6 py-3 transition-colors"
                  >
                    <span>Tạo tài khoản Học viên</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 7: WORKDAY FULL-BLEED DISCOVERY CTA BANNER
          ("Discover what Workday can do for you.")
      ===================================================================== */}
      <section id="contact" className="px-3 sm:px-6 pb-8 pt-4">
        <div className="relative max-w-[1776px] mx-auto min-h-125 lg:min-h-145 rounded-[36px] overflow-hidden flex items-center justify-center text-center px-6 py-20 shadow-xl">
          <div className="absolute inset-0">
            <Image
              src={section1Img.src}
              alt="Khám phá nền tảng kết nối gia sư Edora"
              rounded="none"
              className="w-full h-full object-cover object-center"
            />
          </div>
          <div aria-hidden="true" className="absolute inset-0 bg-brand/40" />

          <div className="relative z-10 max-w-4xl mx-auto space-y-8">
            <h2 className="text-3xl sm:text-5xl lg:text-[68px] lg:leading-18 font-semibold tracking-tight text-white">
              Khám phá điều Edora có thể mang lại cho bạn.
            </h2>

            <p className="text-base sm:text-lg text-white/85 max-w-2xl mx-auto">
              Bắt đầu hành trình chinh phục điểm số cao hơn và niềm yêu thích
              học tập mỗi ngày cùng đội ngũ gia sư 1-1 tận tâm nhất.
            </p>

            {/* Dual Workday Pill CTAs */}
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <Link
                href="/register"
                transitionTypes={AUTH_OPEN_TYPES}
                className="inline-flex items-center gap-3 rounded-full bg-white text-brand-950 hover:bg-gray-100 pl-6 pr-2 py-2 text-sm font-semibold shadow-lg transition-all"
              >
                <span>Đăng ký ngay</span>
                <span className="w-9 h-9 rounded-full bg-brand text-white flex items-center justify-center">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </Link>

              <Link
                href="/tutors"
                className="inline-flex items-center gap-2 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-xl border border-white/25 text-white px-7 py-3.5 text-sm font-bold transition-all"
              >
                <span>Tìm gia sư phù hợp</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
