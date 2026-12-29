"use client";

import { Orientation } from "@/types/game";
import { useState } from "react";

interface ShipSpriteProps {
  size: number;
  orientation: Orientation;
  shipId?: string;
  isSunk?: boolean;
  isPreview?: boolean;
  isValid?: boolean;
}

export function ShipSprite({
  size,
  orientation,
  shipId,
  isSunk = false,
  isPreview = false,
  isValid = true,
}: ShipSpriteProps) {
  const [imgError, setImgError] = useState(false);

  // Phân biệt tàu ngầm (3 ô) với tàu tuần dương (3 ô) và dùng đúng thư mục /ship/
  const isSubmarine = size === 3 && shipId?.toLowerCase().includes("sub");
  const imageSrc = isSubmarine
    ? "/ship/ship-3-sub.png"
    : `/ship/ship-${size}.png`;

  // Xử lý bộ lọc CSS (Filter) theo trạng thái
  let filterStyle = "";
  if (isSunk) {
    // Chìm: Chuyển sang tông màu tối, đỏ cháy/hư hại, giảm độ sáng
    filterStyle = "brightness(0.4) sepia(1) hue-rotate(-30deg) saturate(2.5)";
  } else if (isPreview) {
    if (isValid) {
      // Preview hợp lệ: Phủ sắc xanh lá
      filterStyle =
        "brightness(0.9) sepia(0.8) hue-rotate(90deg) saturate(2.5)";
    } else {
      // Preview bị lỗi: Phủ sắc đỏ cảnh báo
      filterStyle = "brightness(0.8) sepia(1) hue-rotate(-40deg) saturate(3)";
    }
  }

  // Góc xoay: Tàu mặc định nằm ngang mũi quay sang phải (0deg). Khi dọc xoay 90deg.
  const transformStyle = orientation === "vertical" ? "rotate(90deg)" : "none";

  // NẾU CÓ ẢNH VÀ TẢI THÀNH CÔNG: Hiển thị ảnh tàu PNG
  if (!imgError) {
    const isVertical = orientation === "vertical";

    return (
      <div className="relative w-full h-full flex items-center justify-center pointer-events-none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageSrc}
          alt={`Ship ${size}`}
          onError={() => setImgError(true)}
          className="max-w-none object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
          style={{
            // Khi dọc: tráo width <-> height của ảnh gốc nằm ngang rồi xoay 90deg cho khít khung
            width: isVertical ? `${size * 100}%` : "100%",
            height: isVertical ? `${100 / size}%` : "100%",
            transform: isVertical ? "rotate(90deg)" : "none",
            transformOrigin: "center center",
            opacity: isPreview ? 0.75 : 1,
            filter: filterStyle,
            transition: "transform 0.15s ease",
          }}
        />
      </div>
    );
  }

  // NẾU CHƯA CÓ ẢNH: Dùng SVG chi tiết dự phòng
  const width = size * 100;
  const height = 100;

  const hullColor = isPreview
    ? isValid
      ? "#10b981"
      : "#f43f5e"
    : isSunk
      ? "#6b1124"
      : "#475569";

  const deckColor = isPreview
    ? isValid
      ? "#059669"
      : "#e11d48"
    : isSunk
      ? "#3f0a14"
      : "#334155";

  return (
    <div
      className="w-full h-full flex items-center justify-center pointer-events-none"
      style={{
        transform: transformStyle,
        transformOrigin: "center center",
      }}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]"
        style={{ opacity: isPreview ? 0.75 : 1 }}
      >
        {/* Thân tàu */}
        <path
          d={`M 10,25 L ${width - 50},18 Q ${width - 12},20 ${width - 5},50 Q ${width - 12},80 ${width - 50},82 L 10,75 Z`}
          fill={hullColor}
          stroke="#0f172a"
          strokeWidth="3.5"
        />
        <path
          d={`M 20,32 L ${width - 55},26 Q ${width - 25},28 ${width - 18},50 Q ${width - 25},72 ${width - 55},74 L 20,68 Z`}
          fill={deckColor}
        />

        {/* CHI TIẾT THEO TỪNG LOẠI TÀU */}
        {size === 5 && (
          <>
            <polygon points="35,28 140,28 170,40 35,40" fill="#1e293b" />
            <line
              x1="25"
              y1="50"
              x2="430"
              y2="50"
              stroke="#f1f5f9"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
            <polygon
              points="280,64 340,64 350,74 270,74"
              fill="#64748b"
              stroke="#1e293b"
              strokeWidth="2"
            />
            <rect x="295" y="66" width="30" height="10" rx="2" fill="#cbd5e1" />
            <rect x="305" y="68" width="12" height="6" fill="#0f172a" />
          </>
        )}

        {size === 4 && (
          <>
            <circle
              cx="90"
              cy="50"
              r="14"
              fill="#1e293b"
              stroke="#64748b"
              strokeWidth="2"
            />
            <line
              x1="90"
              y1="50"
              x2="135"
              y2="50"
              stroke="#cbd5e1"
              strokeWidth="4"
            />
            <circle
              cx="160"
              cy="50"
              r="14"
              fill="#1e293b"
              stroke="#64748b"
              strokeWidth="2"
            />
            <line
              x1="160"
              y1="50"
              x2="205"
              y2="50"
              stroke="#cbd5e1"
              strokeWidth="4"
            />
            <circle
              cx="280"
              cy="50"
              r="14"
              fill="#1e293b"
              stroke="#64748b"
              strokeWidth="2"
            />
            <line
              x1="280"
              y1="50"
              x2="325"
              y2="50"
              stroke="#cbd5e1"
              strokeWidth="4"
            />
          </>
        )}

        {size === 3 && (
          <>
            <rect
              x="100"
              y="38"
              width="80"
              height="24"
              rx="4"
              fill="#1e293b"
              stroke="#64748b"
            />
            <circle cx="70" cy="50" r="10" fill="#334155" />
            <line
              x1="70"
              y1="50"
              x2="105"
              y2="50"
              stroke="#cbd5e1"
              strokeWidth="3"
            />
            <polygon points="180,42 220,42 210,58 180,58" fill="#cbd5e1" />
          </>
        )}

        {size === 2 && (
          <>
            <rect
              x="65"
              y="40"
              width="55"
              height="20"
              rx="3"
              fill="#1e293b"
              stroke="#64748b"
            />
            <circle cx="50" cy="50" r="8" fill="#334155" />
            <line
              x1="50"
              y1="50"
              x2="75"
              y2="50"
              stroke="#cbd5e1"
              strokeWidth="3"
            />
          </>
        )}
      </svg>
    </div>
  );
}
