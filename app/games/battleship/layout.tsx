import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SITE_URL } from "@/utils/site";

const title = "Chơi Bắn Tàu (Battleship) với Bot Online Miễn Phí";
const description =
  "Tự xếp hạm đội trên lưới 10×10 rồi đấu trực tiếp với AI Bot ngay trên trình duyệt. Chơi Battleship miễn phí, không cần đăng nhập.";
const url = new URL("/games/battleship", SITE_URL).toString();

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

export default function BattleshipLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
