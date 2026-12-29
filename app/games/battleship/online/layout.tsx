import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SITE_URL } from "@/utils/site";

const title = "Đấu Bắn Tàu Online 2 Người — Tạo Phòng Bằng Mã Miễn Phí";
const description =
  "Tạo phòng Battleship bằng mã 6 ký tự để chơi thời gian thực cùng bạn bè. Không cần đăng ký hay đăng nhập, chơi miễn phí ngay trên trình duyệt.";
const url = new URL("/games/battleship/online", SITE_URL).toString();

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "Battleship Web",
    title,
    description,
    url,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function BattleshipOnlineLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
