"use client";

import { useState, type FormEvent } from "react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import {
  ACCENT_STYLES,
  PROFILE_AVATARS,
  PROFILE_TITLES,
  getZodiacSign,
  type PlayerGender,
  type PlayerProfile,
} from "@/types/profile";

interface PlayerProfileModalProps {
  profile: PlayerProfile;
  isOpen: boolean;
  onClose: () => void;
  onSave: (profile: PlayerProfile) => void;
}

const COLOR_OPTIONS = Object.keys(ACCENT_STYLES) as (keyof typeof ACCENT_STYLES)[];

export function PlayerProfileModal({
  profile,
  isOpen,
  onClose,
  onSave,
}: PlayerProfileModalProps) {
  const [draft, setDraft] = useState(profile);
  const [nameError, setNameError] = useState("");

  if (!isOpen) return null;

  const updateDraft = <K extends keyof PlayerProfile>(
    key: K,
    value: PlayerProfile[K],
  ) => setDraft((current) => ({ ...current, [key]: value }));

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) {
      setNameError("Vui lòng nhập tên người chơi.");
      return;
    }
    onSave({ ...draft, name: name.slice(0, 20) });
  };

  const zodiac = getZodiacSign(draft.birthday);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className="max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 id="profile-modal-title" className="text-lg font-bold text-slate-900">
              Hồ sơ người chơi
            </h2>
            <p className="text-xs text-slate-500">Được lưu trên thiết bị này</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hồ sơ"
            className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div
            className={`flex items-center gap-3 rounded-xl border-2 ${ACCENT_STYLES[draft.accentColor].border} ${ACCENT_STYLES[draft.accentColor].background} p-3`}
          >
            <PlayerAvatar
              avatarId={draft.avatarId}
              accentColor={draft.accentColor}
              size="lg"
              birthday={draft.birthday}
            />
            <div className="min-w-0">
              <p className="truncate font-bold text-slate-900">
                {draft.name.trim() || "Khách"} <span className="text-slate-500">#{draft.tag}</span>
              </p>
              <p className={`text-sm font-medium ${ACCENT_STYLES[draft.accentColor].text}`}>
                {draft.title}
              </p>
              {zodiac && <p className="text-xs text-slate-500">Cung {zodiac}</p>}
            </div>
          </div>

          <label className="block text-sm font-semibold text-slate-700">
            Tên người chơi
            <input
              value={draft.name}
              maxLength={20}
              onChange={(event) => {
                updateDraft("name", event.target.value.slice(0, 20));
                setNameError("");
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
              placeholder="Nhập tên của bạn"
            />
            {nameError && <span className="mt-1 block text-xs text-rose-600">{nameError}</span>}
          </label>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-slate-700">Chọn avatar</legend>
            <div className="grid grid-cols-5 gap-2">
              {PROFILE_AVATARS.map((avatar) => (
                <button
                  key={avatar.id}
                  type="button"
                  onClick={() => updateDraft("avatarId", avatar.id)}
                  aria-label={avatar.label}
                  aria-pressed={draft.avatarId === avatar.id}
                  className={`grid place-items-center rounded-xl border p-1.5 transition ${
                    draft.avatarId === avatar.id
                      ? `border-2 ${ACCENT_STYLES[draft.accentColor].border} bg-sky-50`
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <PlayerAvatar
                    avatarId={avatar.id}
                    accentColor={draft.accentColor}
                    size="sm"
                  />
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-slate-700">
              Danh hiệu
              <select
                value={draft.title}
                onChange={(event) =>
                  updateDraft("title", event.target.value as PlayerProfile["title"])
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-sky-500"
              >
                {PROFILE_TITLES.map((title) => <option key={title}>{title}</option>)}
              </select>
            </label>

            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold text-slate-700">Màu viền thẻ</legend>
              <div className="flex h-10 items-center gap-2">
                {COLOR_OPTIONS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => updateDraft("accentColor", color)}
                    aria-label={`Màu ${color}`}
                    aria-pressed={draft.accentColor === color}
                    className={`h-7 w-7 rounded-full border-2 ${ACCENT_STYLES[color].border} ${ACCENT_STYLES[color].background} ${
                      draft.accentColor === color ? "ring-2 ring-offset-1 " + ACCENT_STYLES[color].ring : ""
                    }`}
                  />
                ))}
              </div>
            </fieldset>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-sm font-semibold text-slate-700">Thông tin tùy chọn</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-slate-600">
                Giới tính
                <select
                  value={draft.gender}
                  onChange={(event) =>
                    updateDraft("gender", event.target.value as PlayerGender)
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800"
                >
                  <option value="hidden">Ẩn</option>
                  <option value="male">Nam</option>
                  <option value="female">Nữ</option>
                  <option value="other">Khác</option>
                </select>
              </label>
              <label className="text-xs font-medium text-slate-600">
                Ngày sinh
                <input
                  type="date"
                  value={draft.birthday}
                  onChange={(event) => updateDraft("birthday", event.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800"
                />
              </label>
            </div>
            <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-slate-700">
              <input
                type="checkbox"
                checked={draft.showExtraInRoom}
                onChange={(event) => updateDraft("showExtraInRoom", event.target.checked)}
                className="mt-0.5 accent-sky-600"
              />
              Hiện giới tính &amp; tuổi/cung trong phòng chơi
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-800"
            >
              Lưu hồ sơ
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
