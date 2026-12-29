import { PlayerAvatar } from "@/components/PlayerAvatar";
import { ACCENT_STYLES, getZodiacSign, type PlayerProfile } from "@/types/profile";

interface PlayerIdentityCardProps {
  profile: PlayerProfile | null;
  label: string;
  emptyText?: string;
}

export function PlayerIdentityCard({
  profile,
  label,
  emptyText = "Đang chờ đối thủ...",
}: PlayerIdentityCardProps) {
  if (!profile) {
    return (
      <div className="flex min-h-20 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/70 px-4 py-3 text-sm text-slate-500">
        {emptyText}
      </div>
    );
  }

  const accent = ACCENT_STYLES[profile.accentColor];
  const zodiac =
    profile.showExtraInRoom && profile.birthday
      ? getZodiacSign(profile.birthday)
      : null;
  const gender =
    profile.showExtraInRoom && profile.gender !== "hidden"
      ? {
          male: "Nam",
          female: "Nữ",
          other: "Khác",
          hidden: "",
        }[profile.gender]
      : "";
  let age: number | null = null;
  if (profile.showExtraInRoom && profile.birthday) {
    const [year, month, day] = profile.birthday.split("-").map(Number);
    const today = new Date();
    age =
      today.getFullYear() -
      year -
      (today.getMonth() + 1 < month ||
      (today.getMonth() + 1 === month && today.getDate() < day)
        ? 1
        : 0);
  }

  return (
    <div
      className={`flex min-w-0 items-center gap-3 rounded-xl border-2 ${accent.border} ${accent.background} px-3 py-2 shadow-sm`}
    >
      <PlayerAvatar
        avatarId={profile.avatarId}
        accentColor={profile.accentColor}
        size="md"
        birthday={profile.showExtraInRoom ? profile.birthday : ""}
      />
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {label}
        </p>
        <p className="truncate text-sm font-bold text-slate-800">
          {profile.name} <span className="font-medium text-slate-500">#{profile.tag}</span>
        </p>
        <p className={`truncate text-xs font-medium ${accent.text}`}>
          {profile.title}
        </p>
        {(gender || zodiac) && (
          <p className="truncate text-[10px] text-slate-500">
            {[gender, age === null ? "" : `${age} tuổi`, zodiac && `Cung ${zodiac}`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </div>
    </div>
  );
}
