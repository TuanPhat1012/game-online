"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const AVATARS = ["🚢", "⚓", "🎯", "🔥", "😎", "🤖", "🐱", "🐉"];

type TabType = "profile" | "settings" | "about";

interface PlayerProfile {
  name: string;
  avatar: string;
  soundEnabled: boolean;
}

const DEFAULT_PROFILE: PlayerProfile = {
  name: "Người chơi",
  avatar: "🚢",
  soundEnabled: true,
};

export function SideMenu() {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>("profile");
  const [profile, setProfile] = useState<PlayerProfile>(DEFAULT_PROFILE);

  // Đọc dữ liệu đã lưu từ localStorage sau khi client mount
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem("game-arcade-profile");
        if (saved) {
          setProfile({ ...DEFAULT_PROFILE, ...JSON.parse(saved) });
        }
      } catch {
        // bỏ qua nếu trình duyệt chặn storage
      }
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  // Lưu thay đổi vào localStorage
  const updateProfile = (patch: Partial<PlayerProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem("game-arcade-profile", JSON.stringify(next));
      } catch {
        // bỏ qua lỗi storage
      }
      return next;
    });
  };

  return (
    <>
      {/* Nút 3 gạch cố định ở góc trên bên trái */}
      <button
        onClick={() => setOpen(true)}
        aria-label="Mở menu"
        className="fixed top-4 left-4 z-40 w-10 h-10 rounded-xl bg-white/90 hover:bg-sky-50 border border-sky-200 shadow-md flex flex-col items-center justify-center gap-1.5 transition"
      >
        <span className="w-5 h-0.5 bg-sky-800 rounded-full" />
        <span className="w-5 h-0.5 bg-sky-800 rounded-full" />
        <span className="w-5 h-0.5 bg-sky-800 rounded-full" />
      </button>

      {/* Lớp nền mờ khi mở menu */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs"
        />
      )}

      {/* Ngăn kéo menu trượt từ bên trái */}
      <aside
        className={`fixed top-0 left-0 z-50 h-full w-80 max-w-[85vw] bg-white/95 backdrop-blur-md border-r border-sky-200 shadow-2xl flex flex-col transition-transform duration-200 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Header của menu */}
        <div className="p-4 border-b border-sky-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-sky-100 border border-sky-300 flex items-center justify-center text-xl">
              {profile.avatar}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-800 truncate">
                {profile.name || "Người chơi"}
              </p>
              <p className="text-xs text-sky-600">Kho Game Mini</p>
            </div>
          </div>

          <button
            onClick={() => setOpen(false)}
            aria-label="Đóng menu"
            className="w-8 h-8 rounded-lg hover:bg-sky-100 text-slate-600 font-bold transition"
          >
            ✕
          </button>
        </div>

        {/* Thanh chuyển tab */}
        <div className="flex border-b border-sky-100 text-xs font-semibold">
          {[
            { id: "profile", label: "Người chơi" },
            { id: "settings", label: "Cài đặt" },
            { id: "about", label: "About" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={`flex-1 py-2.5 transition border-b-2 ${
                activeTab === tab.id
                  ? "border-sky-600 text-sky-700 bg-sky-50/70"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Nội dung từng mục */}
        <div className="flex-1 overflow-y-auto p-5 text-sm text-slate-700">
          {activeTab === "profile" && (
            <div className="flex flex-col gap-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-sky-700 mb-2">
                  Tên hiển thị
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={profile.name}
                  onChange={(e) => updateProfile({ name: e.target.value })}
                  placeholder="Nhập tên của bạn..."
                  className="w-full px-3 py-2 rounded-lg bg-sky-50 border border-sky-200 text-slate-800 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-sky-700 mb-2">
                  Chọn Avatar
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {AVATARS.map((icon) => (
                    <button
                      key={icon}
                      onClick={() => updateProfile({ avatar: icon })}
                      className={`h-12 rounded-xl text-2xl flex items-center justify-center border transition ${
                        profile.avatar === icon
                          ? "bg-sky-100 border-sky-500 ring-2 ring-sky-200"
                          : "bg-white border-sky-100 hover:bg-sky-50"
                      }`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "settings" && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-sky-50 border border-sky-200">
                <div>
                  <p className="font-semibold text-slate-800">Âm thanh</p>
                  <p className="text-xs text-slate-500">
                    Bật / tắt hiệu ứng âm thanh trong game
                  </p>
                </div>
                <button
                  onClick={() =>
                    updateProfile({ soundEnabled: !profile.soundEnabled })
                  }
                  className={`w-12 h-7 rounded-full p-1 transition-colors ${
                    profile.soundEnabled ? "bg-sky-600" : "bg-slate-300"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      profile.soundEnabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <button
                onClick={() => {
                  updateProfile(DEFAULT_PROFILE);
                }}
                className="w-full py-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold transition"
              >
                Đặt lại thông tin mặc định
              </button>
            </div>
          )}

          {activeTab === "about" && (
            <div className="flex flex-col gap-3 leading-relaxed">
              <h4 className="font-bold text-sky-800 text-base">
                Kho Game Mini
              </h4>
              <p className="text-slate-600">
                Trang tổng hợp các mini-game chạy trực tiếp trên trình duyệt do
                Đinh Tuấn Phát xây dựng, không quảng cáo và chơi cùng Bot hoặc
                bạn bè.
              </p>
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-100 text-xs space-y-1 text-slate-600">
                <p>
                  <strong>Phiên bản:</strong> 1.0
                </p>
                <p>
                  <strong>Công nghệ:</strong> Next.js, TypeScript, Tailwind CSS,
                  Supabase
                </p>
                <p>
                  <strong>Tác giả:</strong> Đinh Tuấn Phát (@TuanPhat1012)
                </p>
              </div>
              <Link
                href="/"
                onClick={() => setOpen(false)}
                className="mt-2 inline-block text-center py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold transition"
              >
                Về trang chủ Kho Game
              </Link>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
