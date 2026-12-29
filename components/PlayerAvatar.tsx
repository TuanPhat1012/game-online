import {
  ACCENT_STYLES,
  PROFILE_AVATARS,
  isBirthdayToday,
  type AccentColor,
  type AvatarId,
} from "@/types/profile";

const SIZE_CLASSES = {
  sm: "h-9 w-9",
  md: "h-12 w-12",
  lg: "h-16 w-16",
} as const;

const AVATAR_COLORS = [
  ["#bae6fd", "#075985", "#f8fafc"],
  ["#bbf7d0", "#166534", "#fde68a"],
  ["#fbcfe8", "#9d174d", "#fef3c7"],
  ["#ddd6fe", "#5b21b6", "#fef3c7"],
  ["#c4b5fd", "#6d28d9", "#fb7185"],
  ["#fde68a", "#b45309", "#fca5a5"],
  ["#bae6fd", "#0369a1", "#f8fafc"],
  ["#a5f3fc", "#0e7490", "#f8fafc"],
  ["#cbd5e1", "#334155", "#38bdf8"],
  ["#bfdbfe", "#1d4ed8", "#f8fafc"],
];

interface PlayerAvatarProps {
  avatarId: AvatarId;
  accentColor: AccentColor;
  size?: keyof typeof SIZE_CLASSES;
  birthday?: string;
}

export function PlayerAvatar({
  avatarId,
  accentColor,
  size = "md",
  birthday = "",
}: PlayerAvatarProps) {
  const avatarIndex = Math.max(
    0,
    PROFILE_AVATARS.findIndex((avatar) => avatar.id === avatarId),
  );
  const [background, primary, detail] = AVATAR_COLORS[avatarIndex];
  const isCat = avatarIndex === 2 || avatarIndex === 3;
  const isOctopus = avatarIndex === 4;
  const isPufferfish = avatarIndex === 5;
  const isSeagull = avatarIndex === 6;
  const isWhale = avatarIndex === 7;
  const isRobot = avatarIndex === 8;
  const isShark = avatarIndex === 9;
  const hasHat = avatarIndex === 0 || avatarIndex === 1;
  const ring = ACCENT_STYLES[accentColor].border;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full border-[3px] bg-white ${ring} ${SIZE_CLASSES[size]}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 64 64"
        className="h-full w-full rounded-full"
      >
        <circle cx="32" cy="32" r="30" fill={background} />
        {isSeagull ? (
          <>
            <path d="M13 28c9-12 17-9 20-2 5-8 13-10 19-1-7-3-13 0-19 8-6-8-13-10-20-5Z" fill={primary} />
            <circle cx="36" cy="33" r="2" fill="#0f172a" />
            <path d="m40 37 9 2-8 3Z" fill="#f59e0b" />
            <path d="M15 51h34" stroke="#0e7490" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : isWhale ? (
          <>
            <path d="M11 37c0-10 9-17 22-17 12 0 18 6 19 15l6 6-8 1c-3 7-10 11-20 11-12 0-19-6-19-16Z" fill={primary} />
            <path d="M15 41c10 5 22 5 34 0" fill="none" stroke={background} strokeWidth="3" />
            <circle cx="40" cy="33" r="2" fill="#0f172a" />
            <path d="M29 19c-1-7 4-8 5-12 5 6 3 10 1 13" fill="none" stroke={detail} strokeWidth="3" strokeLinecap="round" />
          </>
        ) : isOctopus ? (
          <>
            <circle cx="32" cy="29" r="17" fill={primary} />
            <path d="M19 40c-8 2-8 12-1 12s4-8 12-8m3-1c-1 9 7 13 11 8s-2-8-6-10m8-5c8 0 11 7 6 11s-7-1-11-4" fill="none" stroke={primary} strokeWidth="5" strokeLinecap="round" />
            <circle cx="26" cy="29" r="2" fill="white" /><circle cx="38" cy="29" r="2" fill="white" />
            <circle cx="26" cy="29" r="1" fill="#0f172a" /><circle cx="38" cy="29" r="1" fill="#0f172a" />
            <path d="M28 36q4 4 8 0" fill="none" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
          </>
        ) : isPufferfish ? (
          <>
            <path d="m32 10 4 7 8-4 1 9 9 2-5 7 6 7-9 2-1 9-8-4-5 7-5-7-8 4-1-9-9-2 6-7-5-7 9-2 1-9 8 4Z" fill={primary} />
            <circle cx="25" cy="31" r="3" fill="white" /><circle cx="39" cy="31" r="3" fill="white" />
            <circle cx="26" cy="31" r="1.5" fill="#0f172a" /><circle cx="40" cy="31" r="1.5" fill="#0f172a" />
            <path d="M29 40q3 3 6 0" fill="none" stroke="#7c2d12" strokeWidth="2" strokeLinecap="round" />
          </>
        ) : isRobot ? (
          <>
            <rect x="14" y="17" width="36" height="34" rx="11" fill={primary} />
            <rect x="19" y="25" width="26" height="14" rx="6" fill="#e0f2fe" />
            <circle cx="26" cy="32" r="2" fill="#0f172a" /><circle cx="38" cy="32" r="2" fill="#0f172a" />
            <path d="M25 44h14M32 10v7" stroke={detail} strokeWidth="3" strokeLinecap="round" />
            <circle cx="32" cy="8" r="3" fill={detail} />
          </>
        ) : (
          <>
            {isCat && <path d="m16 24 2-15 12 9 10-9 8 16" fill={primary} />}
            {isShark && <path d="M14 25c4-12 31-15 38-1l-8 4H20Z" fill={primary} />}
            {!isShark && (
              <path d={isCat ? "M18 24q14-17 29 0v16H18Z" : "M17 27q15-19 30 0v14H17Z"} fill={primary} />
            )}
            <path d="M18 36c0-12 6-18 14-18s14 6 14 18v6c0 9-6 14-14 14s-14-5-14-14Z" fill="#f8d7b5" />
            {isCat && <path d="M20 25 19 15l9 7m17 3 1-10-9 7" fill="none" stroke={primary} strokeWidth="4" strokeLinejoin="round" />}
            {isShark && <path d="m23 47 9 6 9-6" fill={background} stroke={primary} strokeWidth="2" />}
            <circle cx="26" cy="36" r="2" fill="#0f172a" /><circle cx="38" cy="36" r="2" fill="#0f172a" />
            <path d="M28 44q4 4 8 0" fill="none" stroke="#9a3412" strokeWidth="2" strokeLinecap="round" />
            {hasHat && (
              <>
                <path d="M18 25c1-10 6-16 14-16s13 6 14 16Z" fill={detail} />
                <path d="M15 25h34" stroke={primary} strokeWidth="5" strokeLinecap="round" />
                <path d="M24 16h16" stroke="white" strokeWidth="2" strokeLinecap="round" />
              </>
            )}
            {isCat && <path d="M23 39h7m4 0h7" stroke="#9f1239" strokeWidth="1.5" />}
            {avatarIndex === 1 && <path d="M15 48q17-8 34 0v9H15Z" fill={primary} />}
          </>
        )}
      </svg>
      {isBirthdayToday(birthday) && (
        <span
          aria-label="Hôm nay là sinh nhật"
          title="Hôm nay là sinh nhật"
          className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full border border-white bg-amber-100 text-[11px] shadow-sm"
        >
          🎂
        </span>
      )}
    </span>
  );
}
