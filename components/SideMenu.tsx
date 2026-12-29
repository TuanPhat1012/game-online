"use client";

import { useState } from "react";
import Link from "next/link";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { usePlayerProfile } from "@/components/PlayerProfileProvider";

export function SideMenu() {
  const [open, setOpen] = useState(false);
  const { profile, isLoaded, openProfileModal } = usePlayerProfile();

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
          <div>
            <p className="text-sm font-bold text-slate-800">About</p>
            <p className="text-xs text-sky-600">Kho Game Mini</p>
          </div>

          <button
            onClick={() => setOpen(false)}
            aria-label="Đóng menu"
            className="w-8 h-8 rounded-lg hover:bg-sky-100 text-slate-600 font-bold transition"
          >
            ✕
          </button>
        </div>

        {/* Nội dung About */}
        <div className="flex-1 overflow-y-auto p-5 text-sm text-slate-700">
          <div className="flex flex-col gap-3 leading-relaxed">
            <button
              type="button"
              disabled={!isLoaded}
              onClick={() => {
                setOpen(false);
                openProfileModal();
              }}
              className="flex items-center gap-3 rounded-xl border border-sky-200 bg-sky-50 p-3 text-left transition hover:border-sky-400 hover:bg-sky-100 disabled:cursor-wait disabled:opacity-60"
            >
              <PlayerAvatar
                avatarId={profile.avatarId}
                accentColor={profile.accentColor}
                size="md"
                birthday={profile.birthday}
              />
              <span className="min-w-0">
                <span className="block truncate font-bold text-slate-800">
                  {profile.name} <span className="font-medium text-slate-500">#{profile.tag}</span>
                </span>
                <span className="block text-xs text-sky-700">Hồ sơ người chơi · Chỉnh sửa</span>
              </span>
            </button>
            <h4 className="font-bold text-sky-800 text-base">Kho Game Mini</h4>
            <p className="text-slate-600">
              Trang tổng hợp các mini-game chạy trực tiếp trên trình duyệt do
              Đinh Tuấn Phát xây dựng, không quảng cáo và chơi cùng Bot hoặc bạn
              bè.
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
        </div>
      </aside>
    </>
  );
}
