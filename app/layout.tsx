import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { PlayerProfileProvider } from "@/components/PlayerProfileProvider";
import { SideMenu } from "@/components/SideMenu";
import { SITE_URL } from "@/utils/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Kho Game Online Miễn Phí — Chơi Bắn Tàu với Bot & Bạn Bè",
    template: "%s | Battleship Web",
  },
  description:
    "Chơi game bắn tàu Battleship online miễn phí ngay trên trình duyệt: đấu Bot hoặc chơi 2 người cùng bạn bè, không cần đăng nhập.",
  keywords: [
    "game bắn tàu",
    "battleship online",
    "chơi miễn phí",
    "đấu bot",
    "chơi 2 người không cần đăng nhập",
    "game online",
  ],
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "Battleship Web",
    title: "Kho Game Online Miễn Phí — Chơi Bắn Tàu với Bot & Bạn Bè",
    description:
      "Chơi game bắn tàu Battleship online miễn phí: đấu Bot hoặc chơi 2 người cùng bạn bè, không cần đăng nhập.",
    url: new URL("/", SITE_URL).toString(),
  },
  twitter: {
    card: "summary_large_image",
    title: "Kho Game Online Miễn Phí — Chơi Bắn Tàu với Bot & Bạn Bè",
    description:
      "Chơi game bắn tàu Battleship online miễn phí: đấu Bot hoặc chơi 2 người cùng bạn bè, không cần đăng nhập.",
  },
  icons: {
    icon: "/favicon.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <PlayerProfileProvider>
          <SideMenu />
          {children}
        </PlayerProfileProvider>
      </body>
    </html>
  );
}
