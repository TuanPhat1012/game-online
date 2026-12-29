export interface GameItem {
  id: string;
  title: string;
  description: string;
  href: string;
  badge: string;
  image?: string;
  accent: string;
  available: boolean;
}

export const GAMES: GameItem[] = [
  {
    id: "battleship",
    title: "Battleship (Bắn Tàu)",
    description:
      "Xếp hạm đội 5 tàu trên lưới 10×10. Hỗ trợ đấu với Bot thông minh và chơi Online cùng bạn bè qua mã phòng.",
    href: "/games/battleship",
    badge: "Bot & Online",
    accent: "from-sky-500 to-blue-700",
    image: "/images/battleship.webp",
    available: true,
  },
  {
    id: "coming-soon-1",
    title: "Game tiếp theo",
    description: "Vị trí chờ cho trò chơi thứ 2 của bạn.",
    href: "#",
    badge: "Sắp ra mắt",
    accent: "from-slate-400 to-slate-600",
    available: false,
  },
];
