"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { PlayerProfileModal } from "@/components/PlayerProfileModal";
import {
  DEFAULT_PLAYER_PROFILE,
  PROFILE_AVATARS,
  PROFILE_STORAGE_KEY,
  PROFILE_TITLES,
  type PlayerProfile,
} from "@/types/profile";

interface PlayerProfileContextValue {
  profile: PlayerProfile;
  isLoaded: boolean;
  updateProfile: (profile: PlayerProfile | Partial<PlayerProfile>) => void;
  openProfileModal: () => void;
  closeProfileModal: () => void;
  isProfileModalOpen: boolean;
}

const PlayerProfileContext = createContext<PlayerProfileContextValue | null>(null);

const createTag = () => String(Math.floor(Math.random() * 10000)).padStart(4, "0");

const isValidBirthday = (birthday: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return false;
  const [year, month, day] = birthday.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

const readStoredProfile = (raw: string | null): PlayerProfile | null => {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const value = parsed as Record<string, unknown>;
    const name =
      typeof value.name === "string" && value.name.trim()
        ? value.name.trim().slice(0, 20)
        : DEFAULT_PLAYER_PROFILE.name;
    const avatarId =
      PROFILE_AVATARS.find((avatar) => avatar.id === value.avatarId)?.id ??
      DEFAULT_PLAYER_PROFILE.avatarId;
    const title = PROFILE_TITLES.includes(value.title as (typeof PROFILE_TITLES)[number])
      ? (value.title as PlayerProfile["title"])
      : DEFAULT_PLAYER_PROFILE.title;
    const accentColor =
      typeof value.accentColor === "string" &&
      ["sky", "emerald", "amber", "rose", "violet", "slate"].includes(value.accentColor)
        ? (value.accentColor as PlayerProfile["accentColor"])
        : DEFAULT_PLAYER_PROFILE.accentColor;
    const gender =
      value.gender === "male" ||
      value.gender === "female" ||
      value.gender === "other" ||
      value.gender === "hidden"
        ? value.gender
        : DEFAULT_PLAYER_PROFILE.gender;
    const birthday =
      typeof value.birthday === "string" &&
      value.birthday !== "" &&
      isValidBirthday(value.birthday)
        ? value.birthday
        : "";
    return {
      name,
      tag: typeof value.tag === "string" && /^\d{4}$/.test(value.tag) ? value.tag : createTag(),
      avatarId,
      title,
      accentColor,
      gender,
      birthday,
      showExtraInRoom: value.showExtraInRoom === true,
    };
  } catch (error) {
    console.error("Không thể đọc hồ sơ người chơi đã lưu.", error);
    return null;
  }
};

export function PlayerProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState(DEFAULT_PLAYER_PROFILE);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      let savedProfile: PlayerProfile | null = null;
      try {
        savedProfile = readStoredProfile(
          localStorage.getItem(PROFILE_STORAGE_KEY),
        );
        if (!savedProfile) {
          savedProfile = { ...DEFAULT_PLAYER_PROFILE, tag: createTag() };
        }
        setProfile(savedProfile);
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(savedProfile));
      } catch (error) {
        console.error("Không thể khởi tạo hồ sơ từ localStorage.", error);
        if (!savedProfile) {
          setProfile({ ...DEFAULT_PLAYER_PROFILE, tag: createTag() });
        }
      } finally {
        setIsLoaded(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== PROFILE_STORAGE_KEY || !event.newValue) return;
      const nextProfile = readStoredProfile(event.newValue);
      if (!nextProfile) {
        console.error("Dữ liệu hồ sơ từ tab khác không hợp lệ.");
        return;
      }
      setProfile(nextProfile);
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const updateProfile = useCallback(
    (next: PlayerProfile | Partial<PlayerProfile>) => {
      const candidate = { ...profile, ...next, tag: profile.tag };
      const safeProfile = {
        ...candidate,
        name: candidate.name.trim().slice(0, 20) || DEFAULT_PLAYER_PROFILE.name,
      };
      setProfile(safeProfile);
      try {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(safeProfile));
      } catch (error) {
        console.error("Không thể lưu hồ sơ người chơi vào localStorage.", error);
      }
    },
    [profile],
  );

  const openProfileModal = useCallback(() => setIsProfileModalOpen(true), []);
  const closeProfileModal = useCallback(() => setIsProfileModalOpen(false), []);
  const value = useMemo(
    () => ({
      profile,
      isLoaded,
      updateProfile,
      openProfileModal,
      closeProfileModal,
      isProfileModalOpen,
    }),
    [profile, isLoaded, updateProfile, openProfileModal, closeProfileModal, isProfileModalOpen],
  );

  return (
    <PlayerProfileContext.Provider value={value}>
      {children}
      <PlayerProfileModal
        key={`${isProfileModalOpen}:${JSON.stringify(profile)}`}
        profile={profile}
        isOpen={isProfileModalOpen}
        onClose={closeProfileModal}
        onSave={(nextProfile) => {
          updateProfile(nextProfile);
          closeProfileModal();
        }}
      />
    </PlayerProfileContext.Provider>
  );
}

export function usePlayerProfile() {
  const context = useContext(PlayerProfileContext);
  if (!context) {
    throw new Error("usePlayerProfile phải được dùng bên trong PlayerProfileProvider.");
  }
  return context;
}
