export type AccentColor =
  | "sky"
  | "emerald"
  | "amber"
  | "rose"
  | "violet"
  | "slate";

export type PlayerGender = "male" | "female" | "other" | "hidden";
export type AvatarId =
  | "av-01"
  | "av-02"
  | "av-03"
  | "av-04"
  | "av-05"
  | "av-06"
  | "av-07"
  | "av-08"
  | "av-09"
  | "av-10";

export interface PlayerProfile {
  name: string;
  tag: string;
  avatarId: AvatarId;
  title: ProfileTitle;
  accentColor: AccentColor;
  gender: PlayerGender;
  birthday: string;
  showExtraInRoom: boolean;
}

export const PROFILE_STORAGE_KEY = "game_hub_player_profile";

export const PROFILE_AVATARS: { id: AvatarId; label: string }[] = [
  { id: "av-01", label: "Thuyền trưởng" },
  { id: "av-02", label: "Thủy thủ" },
  { id: "av-03", label: "Thuyền trưởng mèo" },
  { id: "av-04", label: "Thủy thủ mèo" },
  { id: "av-05", label: "Bạch tuộc" },
  { id: "av-06", label: "Cá nóc" },
  { id: "av-07", label: "Hải âu" },
  { id: "av-08", label: "Cá voi" },
  { id: "av-09", label: "Robot biển" },
  { id: "av-10", label: "Cá mập" },
];

export const PROFILE_TITLES = [
  "Tập sự",
  "Đô đốc tập sự",
  "Tay bắn tỉa",
  "Thánh đoán mò",
  "Chỉ chơi cho vui",
  "Hôm nay đỏ vận",
] as const;
export type ProfileTitle = (typeof PROFILE_TITLES)[number];

export const ACCENT_STYLES: Record<
  AccentColor,
  { border: string; background: string; text: string; ring: string }
> = {
  sky: {
    border: "border-sky-400",
    background: "bg-sky-50",
    text: "text-sky-800",
    ring: "ring-sky-400",
  },
  emerald: {
    border: "border-emerald-400",
    background: "bg-emerald-50",
    text: "text-emerald-800",
    ring: "ring-emerald-400",
  },
  amber: {
    border: "border-amber-400",
    background: "bg-amber-50",
    text: "text-amber-800",
    ring: "ring-amber-400",
  },
  rose: {
    border: "border-rose-400",
    background: "bg-rose-50",
    text: "text-rose-800",
    ring: "ring-rose-400",
  },
  violet: {
    border: "border-violet-400",
    background: "bg-violet-50",
    text: "text-violet-800",
    ring: "ring-violet-400",
  },
  slate: {
    border: "border-slate-400",
    background: "bg-slate-50",
    text: "text-slate-700",
    ring: "ring-slate-400",
  },
};

export const DEFAULT_PLAYER_PROFILE: PlayerProfile = {
  name: "Khách",
  tag: "0000",
  avatarId: "av-01",
  title: "Tập sự",
  accentColor: "sky",
  gender: "hidden",
  birthday: "",
  showExtraInRoom: false,
};

const AVATAR_IDS = new Set<string>(PROFILE_AVATARS.map(({ id }) => id));
const ACCENT_COLORS = new Set<string>(Object.keys(ACCENT_STYLES));
const GENDERS = new Set<string>(["male", "female", "other", "hidden"]);
const TITLES = new Set<string>(PROFILE_TITLES);

const isValidBirthday = (birthday: unknown): birthday is string => {
  if (typeof birthday !== "string" || birthday === "") return birthday === "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return false;
  const [year, month, day] = birthday.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

export function getZodiacSign(birthday: string): string | null {
  if (!isValidBirthday(birthday) || !birthday) return null;
  const [, month, day] = birthday.split("-").map(Number);
  if ((month === 3 && day >= 21) || (month === 4 && day <= 19))
    return "Bạch Dương";
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20))
    return "Kim Ngưu";
  if ((month === 5 && day >= 21) || (month === 6 && day <= 20))
    return "Song Tử";
  if ((month === 6 && day >= 21) || (month === 7 && day <= 22))
    return "Cự Giải";
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22))
    return "Sư Tử";
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22))
    return "Xử Nữ";
  if ((month === 9 && day >= 23) || (month === 10 && day <= 22))
    return "Thiên Bình";
  if ((month === 10 && day >= 23) || (month === 11 && day <= 21))
    return "Bọ Cạp";
  if ((month === 11 && day >= 22) || (month === 12 && day <= 21))
    return "Nhân Mã";
  if ((month === 12 && day >= 22) || (month === 1 && day <= 19))
    return "Ma Kết";
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18))
    return "Bảo Bình";
  return "Song Ngư";
}

export function isBirthdayToday(birthday: string): boolean {
  if (!isValidBirthday(birthday) || !birthday) return false;
  const [, month, day] = birthday.split("-").map(Number);
  const today = new Date();
  return today.getMonth() + 1 === month && today.getDate() === day;
}

export function sanitizeRemoteProfile(input: unknown): PlayerProfile | null {
  if (!input || typeof input !== "object") return null;
  const candidate = input as Record<string, unknown>;
  if (
    typeof candidate.name !== "string" ||
    !candidate.name.trim() ||
    candidate.name.length > 20 ||
    typeof candidate.tag !== "string" ||
    !/^\d{4}$/.test(candidate.tag) ||
    typeof candidate.avatarId !== "string" ||
    !AVATAR_IDS.has(candidate.avatarId) ||
    typeof candidate.title !== "string" ||
    !TITLES.has(candidate.title) ||
    typeof candidate.accentColor !== "string" ||
    !ACCENT_COLORS.has(candidate.accentColor) ||
    typeof candidate.showExtraInRoom !== "boolean"
  ) {
    return null;
  }

  const showExtraInRoom = candidate.showExtraInRoom;
  const gender = showExtraInRoom ? candidate.gender : "hidden";
  const birthday = showExtraInRoom ? candidate.birthday : "";
  if (
    typeof gender !== "string" ||
    !GENDERS.has(gender) ||
    !isValidBirthday(birthday)
  ) {
    return null;
  }

  return {
    name: candidate.name.trim().slice(0, 20),
    tag: candidate.tag,
    avatarId: candidate.avatarId as AvatarId,
    title: candidate.title as ProfileTitle,
    accentColor: candidate.accentColor as AccentColor,
    gender: gender as PlayerGender,
    birthday,
    showExtraInRoom,
  };
}
