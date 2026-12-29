import { Orientation } from "@/types/game";

interface ShipSpriteProps {
  size: number;
  orientation: Orientation;
  isSunk?: boolean;
  isPreview?: boolean;
  isValid?: boolean;
}

export function ShipSprite({
  size,
  orientation,
  isSunk = false,
  isPreview = false,
  isValid = true,
}: ShipSpriteProps) {
  // Màu sắc theo trạng thái tàu
  const hullColor = isPreview
    ? isValid
      ? "#10b981" // xanh lá khi đặt hợp lệ
      : "#f43f5e" // đỏ khi đặt lỗi
    : isSunk
      ? "#881337" // đỏ sẫm khi bị chìm
      : "#94a3b8"; // xám thép bình thường

  const deckColor = isPreview
    ? isValid
      ? "#059669"
      : "#e11d48"
    : isSunk
      ? "#4c0519"
      : "#475569";

  const width = size * 100;
  const height = 100;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-full pointer-events-none drop-shadow-md"
      style={{
        opacity: isPreview ? 0.75 : 1,
        transform: orientation === "vertical" ? "rotate(90deg)" : undefined,
        transformOrigin: "50% 50%",
      }}
    >
      {/* Thân tàu chính: đuôi phẳng, mũi nhọn bên phải */}
      <path
        d={`M 12,18 L ${width - 55},18 Q ${width - 18},18 ${width - 6},50 Q ${width - 18},82 ${width - 55},82 L 12,82 Q 4,82 4,50 Q 4,18 12,18 Z`}
        fill={hullColor}
        stroke="#0f172a"
        strokeWidth="4"
      />
      {/* Boong tàu bên trong */}
      <path
        d={`M 24,30 L ${width - 65},30 Q ${width - 38},30 ${width - 28},50 Q ${width - 38},70 ${width - 65},70 L 24,70 Z`}
        fill={deckColor}
      />
      {/* Tháp chỉ huy / cabin */}
      <rect
        x={width * 0.25}
        y="34"
        width={Math.max(40, width * 0.22)}
        height="32"
        rx="6"
        fill="#cbd5e1"
        stroke="#1e293b"
        strokeWidth="3"
      />
      {/* Ụ pháo / chi tiết mũi tàu (chỉ hiện rõ trên tàu lớn) */}
      {size >= 3 && (
        <circle
          cx={width - 65}
          cy="50"
          r="12"
          fill="#64748b"
          stroke="#1e293b"
          strokeWidth="3"
        />
      )}
    </svg>
  );
}
