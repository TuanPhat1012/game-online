"use client";
import { playShotSound } from "@/utils/sound";
import { ShipSprite } from "@/components/ShipSprite";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BoardCell,
  Coordinate,
  FLEET,
  Orientation,
  PlacedShip,
  ShipConfig,
} from "@/types/game";
import {
  BOARD_SIZE,
  canPlaceShip,
  createEmptyBoard,
  fireShot,
  getAdjacentCells,
  getShipCoordinates,
  placeFleetRandomly,
  placeShipOnBoard,
} from "@/utils/gameLogic";

const COL_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
type GamePhase = "setup" | "playing" | "gameover";

export default function Home() {
  // Giai đoạn game
  const [phase, setPhase] = useState<GamePhase>("setup");
  const [turn, setTurn] = useState<"player" | "bot">("player");
  const [winner, setWinner] = useState<"player" | "bot" | null>(null);
  const [statusMessage, setStatusMessage] = useState(
    "Chọn tàu bên dưới và đặt lên bàn cờ 10×10",
  );

  // Bàn cờ & tàu của Người chơi
  const [playerBoard, setPlayerBoard] = useState<BoardCell[][]>(() =>
    createEmptyBoard(),
  );
  const [playerShips, setPlayerShips] = useState<PlacedShip[]>([]);

  // Bàn cờ & tàu của Bot
  const [botBoard, setBotBoard] = useState<BoardCell[][]>(() =>
    createEmptyBoard(),
  );
  const [botShips, setBotShips] = useState<PlacedShip[]>([]);
  const [botTargetQueue, setBotTargetQueue] = useState<Coordinate[]>([]);

  // Trạng thái xếp tàu
  const [selectedShip, setSelectedShip] = useState<ShipConfig | null>(FLEET[0]);
  const [orientation, setOrientation] = useState<Orientation>("horizontal");
  const [hoveredCell, setHoveredCell] = useState<Coordinate | null>(null);

  const isPlaced = (shipId: string) => playerShips.some((s) => s.id === shipId);

  // Xử lý đặt tàu
  const handleSetupCellClick = (row: number, col: number) => {
    if (phase !== "setup" || !selectedShip) return;
    if (!canPlaceShip(playerBoard, row, col, selectedShip.size, orientation))
      return;

    const { newBoard, placedShip } = placeShipOnBoard(
      playerBoard,
      selectedShip,
      row,
      col,
      orientation,
    );
    const updatedPlaced = [...playerShips, placedShip];

    setPlayerBoard(newBoard);
    setPlayerShips(updatedPlaced);

    const nextShip =
      FLEET.find((s) => !updatedPlaced.some((p) => p.id === s.id)) || null;
    setSelectedShip(nextShip);

    if (updatedPlaced.length === FLEET.length) {
      setStatusMessage(
        'Đã đặt xong toàn bộ hạm đội! Nhấn "Bắt đầu chiến đấu".',
      );
    }
  };

  // Xếp ngẫu nhiên cho người chơi nếu lười xếp tay
  const handleRandomizePlayer = () => {
    const { board, placedShips } = placeFleetRandomly();
    setPlayerBoard(board);
    setPlayerShips(placedShips);
    setSelectedShip(null);
    setStatusMessage('Đã xếp ngẫu nhiên hạm đội! Nhấn "Bắt đầu chiến đấu".');
  };

  // Bắt đầu trận đấu
  const handleStartGame = () => {
    const botSetup = placeFleetRandomly();
    setBotBoard(botSetup.board);
    setBotShips(botSetup.placedShips);
    setBotTargetQueue([]);
    setPhase("playing");
    setTurn("player");
    setWinner(null);
    setStatusMessage("Lượt của bạn! Hãy chọn 1 ô bên bàn cờ địch để bắn.");
  };

  // Chơi lại từ đầu
  const handleReset = () => {
    setPlayerBoard(createEmptyBoard());
    setPlayerShips([]);
    setBotBoard(createEmptyBoard());
    setBotShips([]);
    setBotTargetQueue([]);
    setSelectedShip(FLEET[0]);
    setOrientation("horizontal");
    setPhase("setup");
    setTurn("player");
    setWinner(null);
    setStatusMessage("Chọn tàu bên dưới và đặt lên bàn cờ 10×10");
  };

  // Người chơi bắn vào bàn cờ Bot
  const handlePlayerShoot = (row: number, col: number) => {
    if (phase !== "playing" || turn !== "player") return;

    const { newBoard, newShips, result, sunkShipName } = fireShot(
      botBoard,
      botShips,
      row,
      col,
    );
    if (result === "invalid") return;
    playShotSound(result);
    setBotBoard(newBoard);
    setBotShips(newShips);

    if (newShips.every((s) => s.isSunk)) {
      setPhase("gameover");
      setWinner("player");
      setStatusMessage("CHIẾN THẮNG! Bạn đã đánh chìm toàn bộ hạm đội địch!");
      return;
    }

    if (result === "sunk") {
      setStatusMessage(
        `Bùm! Bạn đã đánh chìm ${sunkShipName} của địch! Bắn tiếp đi!`,
      );
    } else if (result === "hit") {
      setStatusMessage("Trúng rồi! Bạn được bắn thêm 1 lượt nữa.");
    } else {
      setStatusMessage("Trượt mất rồi! Đến lượt đối thủ...");
      setTurn("bot");
    }
  };

  // Lượt bắn tự động của Bot (có delay 0.6s cho giống người thật)
  useEffect(() => {
    if (phase !== "playing" || turn !== "bot") return;

    const timer = setTimeout(() => {
      let target: Coordinate | null = null;
      const nextQueue = [...botTargetQueue];

      // Ưu tiên lấy mục tiêu trong hàng đợi (khi phát trước vừa bắn trúng)
      while (nextQueue.length > 0 && !target) {
        const candidate = nextQueue.shift()!;
        const state = playerBoard[candidate.row][candidate.col].state;
        if (state === "empty" || state === "ship") {
          target = candidate;
        }
      }

      // Nếu không có mục tiêu gần đó thì bắn ngẫu nhiên vào ô chưa bắn
      if (!target) {
        const available: Coordinate[] = [];
        for (let r = 0; r < BOARD_SIZE; r++) {
          for (let c = 0; c < BOARD_SIZE; c++) {
            const state = playerBoard[r][c].state;
            if (state === "empty" || state === "ship") {
              available.push({ row: r, col: c });
            }
          }
        }
        target = available[Math.floor(Math.random() * available.length)];
      }

      if (!target) return;

      const { newBoard, newShips, result, sunkShipName } = fireShot(
        playerBoard,
        playerShips,
        target.row,
        target.col,
      );
      if (result !== "invalid") {
        playShotSound(result);
      }
      setPlayerBoard(newBoard);
      setPlayerShips(newShips);

      if (newShips.every((s) => s.isSunk)) {
        setPhase("gameover");
        setWinner("bot");
        setStatusMessage("THẤT BẠI! Toàn bộ hạm đội của bạn đã bị đánh chìm.");
        return;
      }

      if (result === "hit") {
        const adj = getAdjacentCells(target.row, target.col).filter(
          (c) =>
            newBoard[c.row][c.col].state === "empty" ||
            newBoard[c.row][c.col].state === "ship",
        );
        setBotTargetQueue([...nextQueue, ...adj]);
        setStatusMessage(
          `Địch bắn trúng tại ${COL_LABELS[target.col]}${target.row + 1}! Địch bắn tiếp...`,
        );
        // Trigger lại effect bằng cách đổi queue (giữ nguyên turn === 'bot')
      } else if (result === "sunk") {
        setBotTargetQueue([]);
        setStatusMessage(
          `Địch đã đánh chìm ${sunkShipName} của bạn! Địch bắn tiếp...`,
        );
      } else {
        setBotTargetQueue(nextQueue);
        setStatusMessage(
          `Địch bắn trượt tại ${COL_LABELS[target.col]}${target.row + 1}! Đến lượt bạn.`,
        );
        setTurn("player");
      }
    }, 650);

    return () => clearTimeout(timer);
  }, [phase, turn, playerBoard, playerShips, botTargetQueue]);

  // Tính toán preview khi xếp tàu
  const previewCoords =
    phase === "setup" && selectedShip && hoveredCell
      ? getShipCoordinates(
          hoveredCell.row,
          hoveredCell.col,
          selectedShip.size,
          orientation,
        )
      : [];
  const isPreviewValid =
    phase === "setup" && selectedShip && hoveredCell
      ? canPlaceShip(
          playerBoard,
          hoveredCell.row,
          hoveredCell.col,
          selectedShip.size,
          orientation,
        )
      : false;
  const isCellInPreview = (r: number, c: number) =>
    previewCoords.some((coord) => coord.row === r && coord.col === c);

  // Hàm vẽ 1 bàn cờ dùng chung cho cả bạn và Bot
  const renderBoard = (
    board: BoardCell[][],
    isEnemy: boolean,
    onCellClick?: (r: number, c: number) => void,
  ) => (
    <div
      className={`bg-slate-900 border p-4 rounded-xl select-none transition ${
        isEnemy && phase === "playing" && turn === "player"
          ? "border-sky-500/70 shadow-lg shadow-sky-950/40"
          : "border-slate-800"
      }`}
      onMouseLeave={() => !isEnemy && setHoveredCell(null)}
      // 👇 THÊM ĐOẠN NÀY: Chuột phải để xoay tàu ngay trên bàn cờ
      onContextMenu={(e) => {
        if (phase === "setup" && !isEnemy) {
          e.preventDefault(); // Chặn menu mặc định của trình duyệt
          setOrientation((o) =>
            o === "horizontal" ? "vertical" : "horizontal",
          );
        }
      }}
    >
      <div className="flex items-center justify-between mb-3 px-1">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          {isEnemy ? "Bàn cờ địch" : "Hạm đội của bạn"}
        </span>
        {phase !== "setup" && (
          <span className="text-xs text-slate-500">
            Còn sống:{" "}
            {(isEnemy ? botShips : playerShips).filter((s) => !s.isSunk).length}
            /{FLEET.length}
          </span>
        )}
      </div>

      {/* Nhãn cột A-J */}
      <div className="grid grid-cols-11 gap-1 mb-1">
        <div />
        {COL_LABELS.map((label) => (
          <div
            key={label}
            className="w-7 h-6 md:w-9 flex items-center justify-center text-xs text-slate-500 font-semibold"
          >
            {label}
          </div>
        ))}
      </div>

      {board.map((row, rIdx) => (
        <div key={rIdx} className="grid grid-cols-11 gap-1 mb-1">
          <div className="w-7 h-7 md:w-9 md:h-9 flex items-center justify-center text-xs text-slate-500 font-semibold">
            {rIdx + 1}
          </div>

          {row.map((cell, cIdx) => {
            const inPreview = !isEnemy && isCellInPreview(rIdx, cIdx);
            let cellClass = "bg-slate-800 border-slate-700";
            let content = "";

            if (cell.state === "sunk") {
              cellClass = "bg-rose-800 border-rose-500";
              content = "✕";
            } else if (cell.state === "hit") {
              cellClass = "bg-rose-500/80 border-rose-300";
              content = "●";
            } else if (cell.state === "miss") {
              cellClass = "bg-slate-800/70 border-slate-700 text-slate-400";
              content = "•";
            } else if (
              cell.state === "ship" &&
              (!isEnemy || phase === "gameover")
            ) {
              cellClass = "bg-slate-700/60 border-slate-500/70";
            } else if (inPreview) {
              cellClass = isPreviewValid
                ? "bg-emerald-500/60 border-emerald-400"
                : "bg-rose-500/60 border-rose-400";
            } else if (isEnemy && phase === "playing" && turn === "player") {
              cellClass +=
                " hover:bg-sky-700/60 hover:border-sky-400 cursor-crosshair";
            } else if (isEnemy && phase === "playing" && turn === "player") {
              cellClass +=
                " hover:bg-sky-700/60 hover:border-sky-400 cursor-crosshair";
            }

            // Tìm con tàu bắt đầu tại ô này để vẽ hình ShipSprite kéo dài ra
            const visibleShips =
              !isEnemy || phase === "gameover"
                ? isEnemy
                  ? botShips
                  : playerShips
                : [];
            const shipStartingHere = visibleShips.find(
              (s) =>
                s.coordinates[0].row === rIdx && s.coordinates[0].col === cIdx,
            );

            return (
              <button
                key={`${rIdx}-${cIdx}`}
                onMouseEnter={() =>
                  !isEnemy && setHoveredCell({ row: rIdx, col: cIdx })
                }
                onClick={() => onCellClick?.(rIdx, cIdx)}
                className={`relative w-7 h-7 md:w-9 md:h-9 border rounded-sm flex items-center justify-center text-xs font-bold transition-colors duration-75 ${cellClass}`}
              >
                {shipStartingHere &&
                  (() => {
                    const shipOrientation =
                      shipStartingHere.coordinates.length > 1 &&
                      shipStartingHere.coordinates[0].row ===
                        shipStartingHere.coordinates[1].row
                        ? "horizontal"
                        : "vertical";

                    return (
                      <div
                        className="absolute top-0 left-0 pointer-events-none z-10 flex items-center justify-center"
                        style={{
                          width:
                            shipOrientation === "horizontal"
                              ? `calc(${shipStartingHere.size * 100}% + ${(shipStartingHere.size - 1) * 4}px)`
                              : "100%",
                          height:
                            shipOrientation === "vertical"
                              ? `calc(${shipStartingHere.size * 100}% + ${(shipStartingHere.size - 1) * 4}px)`
                              : "100%",
                        }}
                      >
                        <ShipSprite
                          size={shipStartingHere.size}
                          orientation={shipOrientation}
                          isSunk={shipStartingHere.isSunk}
                        />
                      </div>
                    );
                  })()}

                <span className="relative z-20">{content}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 md:p-6 gap-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-wider text-sky-400">
          BATTLESHIP
        </h1>
        <p
          className={`mt-1 text-sm md:text-base font-medium ${
            winner === "player"
              ? "text-emerald-400"
              : winner === "bot"
                ? "text-rose-400"
                : "text-slate-300"
          }`}
        >
          {statusMessage}
        </p>
        <Link
          href="/online"
          className="inline-block mt-2 text-xs text-sky-400 hover:text-sky-300 underline"
        >
          Chơi Online với bạn bè →
        </Link>
      </div>

      {/* GIAI ĐOẠN 1: XẾP TÀU */}
      {phase === "setup" && (
        <div className="flex flex-col md:flex-row gap-6 items-start">
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl w-64 flex flex-col gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Hạm đội ({playerShips.length}/{FLEET.length})
            </h2>

            {FLEET.map((ship) => {
              const placed = isPlaced(ship.id);
              const active = selectedShip?.id === ship.id;
              return (
                <button
                  key={ship.id}
                  disabled={placed}
                  onClick={() => setSelectedShip(ship)}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm transition ${
                    placed
                      ? "bg-slate-800/40 text-slate-600 line-through cursor-not-allowed"
                      : active
                        ? "bg-sky-600 text-white font-medium"
                        : "bg-slate-800 hover:bg-slate-700 text-slate-200"
                  }`}
                >
                  <span>{ship.name}</span>
                  <span className="text-xs opacity-80">{ship.size} ô</span>
                </button>
              );
            })}

            <div className="flex gap-2 mt-2 pt-3 border-t border-slate-800">
              <button
                onClick={() =>
                  setOrientation((o) =>
                    o === "horizontal" ? "vertical" : "horizontal",
                  )
                }
                className="flex-1 bg-slate-800 hover:bg-slate-700 py-2 rounded-lg text-sm font-medium transition"
              >
                Xoay: {orientation === "horizontal" ? "Ngang ↔" : "Dọc ↕"}
              </button>
              <button
                onClick={handleReset}
                className="px-3 bg-rose-900/60 hover:bg-rose-800 text-rose-200 py-2 rounded-lg text-sm transition"
              >
                Reset
              </button>
            </div>

            <button
              onClick={handleRandomizePlayer}
              className="w-full bg-slate-800 hover:bg-slate-700 py-2 rounded-lg text-sm text-sky-300 transition"
            >
              Xếp ngẫu nhiên
            </button>

            {playerShips.length === FLEET.length && (
              <button
                onClick={handleStartGame}
                className="w-full mt-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 rounded-lg text-sm shadow-lg shadow-emerald-950 transition"
              >
                Bắt đầu chiến đấu!
              </button>
            )}
          </div>

          {renderBoard(playerBoard, false, handleSetupCellClick)}
        </div>
      )}

      {/* GIAI ĐOẠN 2 & 3: CHIẾN ĐẤU & KẾT THÚC */}
      {phase !== "setup" && (
        <div className="flex flex-col items-center gap-6">
          <div className="flex flex-col lg:flex-row gap-6 items-center">
            {renderBoard(playerBoard, false)}
            {renderBoard(botBoard, true, handlePlayerShoot)}
          </div>

          <button
            onClick={handleReset}
            className="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-sm font-medium transition"
          >
            Chơi ván mới
          </button>
        </div>
      )}
    </main>
  );
}
