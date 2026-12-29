"use client";
import { playPlaceSound, playRotateSound, playShotSound } from "@/utils/sound";
import { ShipSprite } from "@/components/ShipSprite";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { PlayerIdentityCard } from "@/components/PlayerIdentityCard";
import { usePlayerProfile } from "@/components/PlayerProfileProvider";
import { useEffect, useState, type MouseEvent } from "react";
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
type GameRoute = "/" | "/games/battleship/online";

export default function Home() {
  const { profile, isLoaded, openProfileModal } = usePlayerProfile();
  // Giai đoạn game
  const [phase, setPhase] = useState<GamePhase>("setup");
  const [turn, setTurn] = useState<"player" | "bot">("player");
  const [winner, setWinner] = useState<"player" | "bot" | null>(null);
  const [pendingNavigation, setPendingNavigation] = useState<GameRoute | null>(
    null,
  );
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

  const handleGameNavigation = (
    event: MouseEvent<HTMLAnchorElement>,
    route: GameRoute,
  ) => {
    if (phase !== "playing") return;
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    setPendingNavigation(route);
  };

  const statusIndicatorClass =
    winner === "player"
      ? "bg-emerald-400"
      : winner === "bot"
        ? "bg-rose-500"
        : phase === "playing" && turn === "player"
          ? "bg-sky-400 animate-pulse"
          : phase === "playing" && turn === "bot"
            ? "bg-amber-400"
            : "bg-slate-400";
  const statusBannerClass =
    winner === "player"
      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
      : winner === "bot"
        ? "border-rose-300 bg-rose-50 text-rose-800"
        : phase === "playing" && turn === "bot"
          ? "border-amber-300 bg-amber-50 text-amber-900"
          : phase === "playing"
            ? "border-sky-300 bg-sky-50 text-sky-900"
            : "border-slate-200 bg-white text-slate-700";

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
    playPlaceSound();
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
    playPlaceSound();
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
    compact: boolean = false,
  ) => {
    // Kích thước ô: Bàn cờ địch to vượt trội, bàn cờ mình nhỏ gọn góc trái
    const cellSize = compact
      ? "w-6 h-6 sm:w-7 sm:h-7"
      : "w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12";
    const labelColSize = compact ? "w-6 h-5 sm:w-7" : "w-8 h-6 sm:w-10 md:w-12";
    const labelRowSize = compact
      ? "w-6 h-6 sm:w-7 sm:h-7"
      : "w-8 h-8 sm:w-10 sm:h-10 md:w-12";

    // Màu kẻ lưới: Đỏ cam cho bàn địch khi đến lượt (như ảnh mẫu), xanh dương cho bàn mình
    const gridBorder = isEnemy ? "border-orange-400/80" : "border-sky-400/70";
    const outerBorder = isEnemy
      ? "border-2 border-orange-500 shadow-xl shadow-orange-900/10"
      : "border-2 border-sky-500 shadow-md";

    return (
      <div
        className="flex flex-col items-stretch select-none"
        onMouseLeave={() => !isEnemy && setHoveredCell(null)}
        onContextMenu={(e) => {
          if (phase === "setup" && !isEnemy) {
            e.preventDefault();
            playRotateSound();
            setOrientation((o) =>
              o === "horizontal" ? "vertical" : "horizontal",
            );
          }
        }}
      >
        {/* Thanh tiêu đề xanh dương kiểu Battleship */}
        <div
          className={`flex items-center justify-between px-4 py-1.5 mb-2 rounded-sm font-bold uppercase tracking-widest text-white shadow-sm ${
            isEnemy && phase === "playing" && turn === "player"
              ? "bg-linear-to-r from-sky-700 via-sky-500 to-sky-700"
              : "bg-linear-to-r from-sky-800 via-sky-600 to-sky-800"
          }`}
        >
          <span className={compact ? "text-[11px]" : "text-xs md:text-sm"}>
            {isEnemy
              ? phase === "playing"
                ? turn === "player"
                  ? "ĐẾN LƯỢT BẠN (BÀN CỜ ĐỊCH)"
                  : "LƯỢT CỦA ĐỐI THỦ..."
                : "KẾT QUẢ BÀN CỜ ĐỊCH"
              : "HẠM ĐỘI CỦA BẠN"}
          </span>
          {phase !== "setup" && !compact && (
            <span className="text-xs font-medium opacity-90">
              Còn sống:{" "}
              {
                (isEnemy ? botShips : playerShips).filter((s) => !s.isSunk)
                  .length
              }
              /{FLEET.length}
            </span>
          )}
        </div>

        {/* Nhãn cột A - J */}
        <div className="flex">
          <div className={labelRowSize} />
          <div className="flex">
            {COL_LABELS.map((label) => (
              <div
                key={label}
                className={`${labelColSize} flex items-center justify-center text-xs font-bold text-slate-700`}
              >
                {label}
              </div>
            ))}
          </div>
        </div>

        {/* Lưới ô liền mạch */}
        <div className="flex">
          <div className="flex flex-col border-y-2 border-transparent">
            {board.map((_, rIdx) => (
              <div
                key={rIdx}
                className={`${labelRowSize} flex-1 flex items-center justify-center text-xs font-bold text-slate-700`}
              >
                {rIdx + 1}
              </div>
            ))}
          </div>

          <div className={`bg-white/80 backdrop-blur-sm ${outerBorder}`}>
            {board.map((row, rIdx) => (
              <div key={rIdx} className="flex">
                {row.map((cell, cIdx) => {
                  const inPreview = !isEnemy && isCellInPreview(rIdx, cIdx);
                  let cellClass = `bg-white/60 ${gridBorder}`;
                  let content: React.ReactNode = null;
                  if (cell.state === "sunk") {
                    cellClass = `bg-rose-100/40 ${gridBorder}`;
                    content = (
                      <span className="text-red-600 font-black text-lg md:text-2xl leading-none drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]">
                        ✕
                      </span>
                    );
                  } else if (cell.state === "hit") {
                    cellClass = `bg-rose-500/80 ${gridBorder}`;
                    content = (
                      <div className="w-3/5 h-3/5 rounded-full bg-white shadow-inner border-2 border-rose-200" />
                    );
                  } else if (cell.state === "miss") {
                    // Vòng tròn trắng giống ảnh mẫu
                    cellClass = `bg-sky-50/70 ${gridBorder}`;
                    content = (
                      <div className="w-3/5 h-3/5 rounded-full bg-white border-[3px] border-slate-300 shadow-md" />
                    );
                  } else if (
                    cell.state === "ship" &&
                    (!isEnemy || phase === "gameover")
                  ) {
                    cellClass = `bg-sky-200/85 ${gridBorder}`;
                  } else if (inPreview) {
                    cellClass = isPreviewValid
                      ? `bg-transparent ${gridBorder}`
                      : "bg-rose-400/35 border-rose-500";
                  } else if (
                    isEnemy &&
                    phase === "playing" &&
                    turn === "player"
                  ) {
                    cellClass +=
                      " hover:bg-sky-200/70 hover:border-sky-500 cursor-crosshair";
                  }

                  const visibleShips = !isEnemy
                    ? playerShips
                    : botShips.filter((s) => s.isSunk || phase === "gameover");

                  const shipStartingHere = visibleShips.find(
                    (s) =>
                      s.coordinates[0].row === rIdx &&
                      s.coordinates[0].col === cIdx,
                  );
                  const isPreviewStart =
                    !isEnemy &&
                    phase === "setup" &&
                    selectedShip &&
                    hoveredCell?.row === rIdx &&
                    hoveredCell?.col === cIdx;
                  return (
                    <button
                      key={`${rIdx}-${cIdx}`}
                      onMouseEnter={() =>
                        !isEnemy && setHoveredCell({ row: rIdx, col: cIdx })
                      }
                      onClick={() => onCellClick?.(rIdx, cIdx)}
                      className={`relative ${cellSize} border flex items-center justify-center transition-colors duration-75 ${cellClass}`}
                    >
                      {/* Vì đã bỏ gap-1 nên kích thước tàu vừa khít đúng size * 100% */}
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
                                    ? `${shipStartingHere.size * 100}%`
                                    : "100%",
                                height:
                                  shipOrientation === "vertical"
                                    ? `${shipStartingHere.size * 100}%`
                                    : "100%",
                              }}
                            >
                              <ShipSprite
                                size={shipStartingHere.size}
                                shipId={shipStartingHere.id}
                                orientation={shipOrientation}
                                isSunk={shipStartingHere.isSunk}
                              />
                            </div>
                          );
                        })()}
                      {isPreviewStart && selectedShip && (
                        <div
                          className={`absolute top-0 left-0 pointer-events-none z-10 flex items-center justify-center transition-opacity ${
                            isPreviewValid
                              ? "opacity-75"
                              : "opacity-45 grayscale"
                          }`}
                          style={{
                            width:
                              orientation === "horizontal"
                                ? `${selectedShip.size * 100}%`
                                : "100%",
                            height:
                              orientation === "vertical"
                                ? `${selectedShip.size * 100}%`
                                : "100%",
                          }}
                        >
                          <ShipSprite
                            size={selectedShip.size}
                            shipId={selectedShip.id}
                            orientation={orientation}
                            isSunk={false}
                          />
                        </div>
                      )}

                      <span className="relative z-20 flex items-center justify-center w-full h-full">
                        {content}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <main className="min-h-screen bg-linear-to-b from-slate-100 via-sky-50 to-slate-100 text-slate-800">
      <header className="w-full border-b border-slate-700/80 bg-slate-900 text-slate-100 shadow-md">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-1 px-2 py-3 sm:gap-2 sm:px-6">
          <div className="justify-self-start pl-12 sm:pl-14">
            <Link
              href="/"
              onClick={(event) => handleGameNavigation(event, "/")}
              className="inline-flex items-center gap-1 rounded-md border border-slate-600 px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-sky-400/70 hover:bg-slate-800 hover:text-white sm:gap-2 sm:px-3 sm:py-2 sm:text-sm"
            >
              <span aria-hidden="true" className="text-sky-300">
                ←
              </span>
              Kho game
            </Link>
          </div>

          <div className="flex flex-col items-center justify-self-center sm:flex-row sm:gap-2">
            <h1 className="whitespace-nowrap text-xs font-black tracking-[0.14em] text-white sm:text-xl sm:tracking-[0.22em]">
              BATTLESHIP
            </h1>
            <span className="rounded border border-sky-400/30 bg-sky-400/10 px-1.5 py-0.5 text-[9px] font-bold tracking-[0.16em] text-sky-300 sm:text-[10px]">
              VS BOT
            </span>
          </div>

          <div className="justify-self-end">
            <Link
              href="/games/battleship/online"
              onClick={(event) =>
                handleGameNavigation(event, "/games/battleship/online")
              }
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-1.5 text-[10px] font-semibold transition sm:gap-2 sm:px-3 sm:py-2 sm:text-sm ${
                phase === "playing"
                  ? "border-slate-600 bg-slate-800/60 text-slate-300 hover:border-slate-500 hover:bg-slate-800 hover:text-white"
                  : "border-sky-500 bg-sky-600 text-white hover:border-sky-400 hover:bg-sky-500"
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="10" cy="7" r="4" />
                <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span className="whitespace-nowrap">Đấu Online</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-5 px-4 py-5 md:gap-6 md:px-6 md:py-6">
        <div
          role="status"
          aria-live="polite"
          className={`flex w-full items-center justify-center gap-3 rounded-lg border px-4 py-3 text-center shadow-sm ${statusBannerClass}`}
        >
          <span
            aria-hidden="true"
            className={`h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-current/10 ${statusIndicatorClass}`}
          />
          <p className="text-sm font-semibold leading-relaxed sm:text-base">
            {statusMessage}
          </p>
        </div>
      {/* GIAI ĐOẠN 1: XẾP TÀU */}
      {phase === "setup" && (
        <div className="flex flex-col md:flex-row gap-6 items-start">
          <div className="bg-white/90 border-sky-200 shadow-lg shadow-sky-200/60 p-5 rounded-xl w-64 flex flex-col gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">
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

            <div className="mt-2 flex items-stretch gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => {
                  playRotateSound();
                  setOrientation((o) =>
                    o === "horizontal" ? "vertical" : "horizontal",
                  );
                }}
                className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-b-4 border-slate-700 bg-slate-800 px-3 py-2 text-left transition-all enabled:hover:border-sky-500 enabled:hover:bg-slate-700/80 enabled:active:translate-y-0.5 enabled:active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {/* Icon tàu 3 ô, xoay theo hướng đang chọn */}
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-900">
                  <span
                    aria-hidden="true"
                    className={`flex gap-0.5 transition-transform duration-300 motion-reduce:transition-none ${
                      orientation === "vertical" ? "rotate-90" : ""
                    }`}
                  >
                    <span className="h-2 w-2 rounded-l-full bg-sky-400" />
                    <span className="h-2 w-2 bg-sky-400" />
                    <span className="h-2 w-2 rounded-r-full bg-sky-400" />
                  </span>
                </span>

                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block whitespace-nowrap text-sm font-semibold text-slate-100">
                    Xoay tàu
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-xs text-sky-300">
                    {orientation === "horizontal" ? "Ngang" : "Dọc"}
                    <svg
                      role="img"
                      aria-label="Chuột phải"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinejoin="round"
                      className="h-4 w-4 shrink-0 text-slate-400"
                    >
                      <rect x="5" y="2" width="14" height="20" rx="7" />
                      <path d="M12 2v8M5 10h14" />
                      <path d="M12 2a7 7 0 0 1 7 7v1h-7z" fill="currentColor" />
                    </svg>
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="flex w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-b-4 border-slate-700 bg-slate-800 py-2 text-slate-400 transition-all enabled:hover:border-rose-500 enabled:hover:bg-rose-950/60 enabled:hover:text-rose-200 enabled:active:translate-y-0.5 enabled:active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                >
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
                <span className="text-xs font-medium">Đặt lại</span>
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

          <div className="flex min-w-0 flex-col gap-2">
            <button
              type="button"
              disabled={!isLoaded}
              onClick={openProfileModal}
              className="flex items-center gap-2 rounded-lg border border-sky-200 bg-white/90 px-2 py-1.5 text-left shadow-sm transition hover:border-sky-400 disabled:opacity-60"
            >
              <PlayerAvatar
                avatarId={profile.avatarId}
                accentColor={profile.accentColor}
                size="sm"
              />
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-slate-800">
                  {profile.name} <span className="font-medium text-slate-500">#{profile.tag}</span>
                </span>
                <span className="block truncate text-[10px] text-sky-700">{profile.title}</span>
              </span>
            </button>
            {renderBoard(playerBoard, false, handleSetupCellClick)}
          </div>
        </div>
      )}
      {/* GIAI ĐOẠN 2 & 3: CHIẾN ĐẤU & KẾT THÚC */}
      {/* GIAI ĐOẠN 2 & 3: CHIẾN ĐẤU & KẾT THÚC */}
      {phase !== "setup" && (
        <div className="flex flex-col items-center gap-6 w-full max-w-6xl">
          {phase === "gameover" && (
            <div
              className={`w-full max-w-md px-8 py-4 rounded-2xl text-center border-2 shadow-xl ${
                winner === "player"
                  ? "bg-emerald-50 border-emerald-500 text-emerald-700"
                  : "bg-rose-50 border-rose-500 text-rose-700"
              }`}
            >
              <div className="text-4xl font-black tracking-widest uppercase">
                {winner === "player" ? "WIN" : "LOSE"}
              </div>
              <p className="mt-1 text-sm font-semibold">
                {winner === "player"
                  ? "Bạn đã đánh chìm toàn bộ hạm đội địch!"
                  : "Toàn bộ hạm đội của bạn đã bị đánh chìm."}
              </p>
            </div>
          )}

          <div className="flex flex-col lg:flex-row gap-8 items-center lg:items-start justify-center w-full">
            {/* Bàn cờ nhỏ của mình ở góc trái */}
            <div className="flex shrink-0 flex-col gap-2">
              <PlayerIdentityCard profile={profile} label="Bạn" />
              {renderBoard(playerBoard, false, undefined, true)}
            </div>

            {/* Bàn cờ địch khổng lồ bên phải */}
            <div className="flex shrink-0 flex-col gap-2">
              <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
                <span aria-hidden="true">🤖</span>
                Bot AI
              </div>
              {renderBoard(botBoard, true, handlePlayerShoot, false)}
            </div>
          </div>

          <button
            onClick={handleReset}
            className="px-6 py-2.5 bg-sky-700 hover:bg-sky-600 text-white border border-sky-800 rounded-lg text-sm font-semibold shadow-md transition"
          >
            Chơi ván mới
          </button>
        </div>
      )}
      </div>

      {pendingNavigation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setPendingNavigation(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-game-title"
            aria-describedby="leave-game-description"
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-700">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
                <path d="M10.3 3.9 1.8 18.5A2 2 0 0 0 3.5 21h17a2 2 0 0 0 1.7-2.5L13.7 3.9a2 2 0 0 0-3.4 0Z" />
              </svg>
            </div>
            <h2
              id="leave-game-title"
              className="text-lg font-bold text-slate-900"
            >
              Rời trận đấu?
            </h2>
            <p
              id="leave-game-description"
              className="mt-2 text-sm leading-relaxed text-slate-600"
            >
              Trận đấu đang diễn ra. Rời trang sẽ mất tiến trình ván hiện tại.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingNavigation(null)}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                Ở lại
              </button>
              <Link
                href={pendingNavigation}
                onClick={() => setPendingNavigation(null)}
                className="rounded-md bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
              >
                Rời trận
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
