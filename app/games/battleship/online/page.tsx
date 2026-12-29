"use client";
import { playPlaceSound, playRotateSound, playShotSound } from "@/utils/sound";
import { ShipSprite } from "@/components/ShipSprite";
import { useCallback, useEffect, useRef, useState } from "react";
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
  canPlaceShip,
  createEmptyBoard,
  fireShot,
  getShipCoordinates,
  placeFleetRandomly,
  placeShipOnBoard,
} from "@/utils/gameLogic";
import { useBattleshipRoom } from "@/utils/useBattleshipRoom";
const CLOSED_ROOMS_KEY = "closed_battleship_rooms";

const getClosedRooms = (): string[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CLOSED_ROOMS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const markRoomClosed = (code: string) => {
  if (!code || typeof window === "undefined") return;
  try {
    const list = getClosedRooms();
    if (!list.includes(code)) {
      localStorage.setItem(
        CLOSED_ROOMS_KEY,
        JSON.stringify([...list.slice(-30), code]),
      );
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
};

const COL_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
type OnlinePhase = "lobby" | "setup" | "playing" | "gameover";

export default function OnlinePage() {
  // Quản lý phòng
  const [roomInput, setRoomInput] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [copied, setCopied] = useState(false);

  const handleCopyRoomCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  const [isHost, setIsHost] = useState(false);

  // Giai đoạn & lượt chơi
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [opponentLeftWin, setOpponentLeftWin] = useState(false);
  const [phase, setPhase] = useState<OnlinePhase>("lobby");
  const [myReady, setMyReady] = useState(false);
  const [opponentReady, setOpponentReady] = useState(false);
  const [opponentJoined, setOpponentJoined] = useState(false);
  const [isMyTurn, setIsMyTurn] = useState(false);
  const [winner, setWinner] = useState<"me" | "opponent" | null>(null);
  const [statusMessage, setStatusMessage] = useState(
    "Tạo phòng mới hoặc nhập mã phòng để chơi cùng bạn bè",
  );
  const [opponentLeftNotice, setOpponentLeftNotice] = useState(false);

  const phaseRef = useRef(phase);
  const roomCodeRef = useRef(roomCode);
  const forfeitHandledRef = useRef(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
    roomCodeRef.current = roomCode;
  }, [phase, roomCode]);

  // Luôn reset sạch về lobby khi mới mở trang Online
  useEffect(() => {
    forfeitHandledRef.current = false;
    if (window.location.search) {
      window.history.replaceState({}, "", window.location.pathname);
    }

    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  // Bàn cờ của mình & bàn cờ địch (đối thủ)
  const [myBoard, setMyBoard] = useState<BoardCell[][]>(() =>
    createEmptyBoard(),
  );
  const [myShips, setMyShips] = useState<PlacedShip[]>([]);
  const [enemyBoard, setEnemyBoard] = useState<BoardCell[][]>(() =>
    createEmptyBoard(),
  );
  const [sunkEnemyShips, setSunkEnemyShips] = useState<PlacedShip[]>([]);
  const [enemySunkCount, setEnemySunkCount] = useState(0);

  // Trạng thái xếp tàu
  const [selectedShip, setSelectedShip] = useState<ShipConfig | null>(FLEET[0]);
  const [orientation, setOrientation] = useState<Orientation>("horizontal");
  const [hoveredCell, setHoveredCell] = useState<Coordinate | null>(null);

  // Dùng Ref để callback nhận sự kiện từ Supabase luôn đọc được state mới nhất
  const myBoardRef = useRef(myBoard);
  const myShipsRef = useRef(myShips);
  useEffect(() => {
    myBoardRef.current = myBoard;
    myShipsRef.current = myShips;
  }, [myBoard, myShips]);

  // 👇 DÁN NGAY TẠI ĐÂY
  const myReadyRef = useRef(myReady);
  const isHostRef = useRef(isHost);
  useEffect(() => {
    myReadyRef.current = myReady;
    isHostRef.current = isHost;
  }, [myReady, isHost]);
  // 👆 KẾT THÚC ĐOẠN DÁN

  const sendShotResultRef = useRef<
    | ((
        row: number,
        col: number,
        result: "hit" | "miss" | "sunk",
        sunkShipName?: string,
        isGameOver?: boolean,
      ) => void)
    | null
  >(null);

  // Callback khi đối thủ bắn trúng bàn cờ mình
  const handleReceiveShot = useCallback((row: number, col: number) => {
    const { newBoard, newShips, result, sunkShipName } = fireShot(
      myBoardRef.current,
      myShipsRef.current,
      row,
      col,
    );
    if (result === "invalid") return;

    playShotSound(result);
    setMyBoard(newBoard);
    setMyShips(newShips);

    const isGameOver = newShips.every((s) => s.isSunk);
    sendShotResultRef.current?.(row, col, result, sunkShipName, isGameOver);

    if (isGameOver) {
      setPhase("gameover");
      setWinner("opponent");
      setStatusMessage("THẤT BẠI! Toàn bộ hạm đội của bạn đã bị đánh chìm.");
    } else if (result === "sunk") {
      setStatusMessage(
        `Đối thủ đã đánh chìm ${sunkShipName} của bạn! Đối thủ bắn tiếp...`,
      );
    } else if (result === "hit") {
      setStatusMessage(
        `Đối thủ bắn trúng tại ${COL_LABELS[col]}${row + 1}! Đối thủ bắn tiếp...`,
      );
    } else {
      setIsMyTurn(true);
      setStatusMessage(
        `Đối thủ bắn trượt tại ${COL_LABELS[col]}${row + 1}! Đến lượt bạn.`,
      );
    }
  }, []);

  // Callback khi nhận kết quả phát bắn của mình từ máy đối thủ
  const handleReceiveResult = useCallback(
    (data: {
      row: number;
      col: number;
      result: "hit" | "miss" | "sunk";
      sunkShipName?: string;
      isGameOver?: boolean;
      sunkShip?: PlacedShip;
    }) => {
      playShotSound(data.result);

      setEnemyBoard((prev) => {
        const next = prev.map((r) => r.map((c) => ({ ...c })));
        next[data.row][data.col].state = data.result;
        return next;
      });

      if (data.result === "sunk") {
        setEnemySunkCount((c) => c + 1);
      }
      if (data.sunkShip) {
        const newShip = data.sunkShip;
        setSunkEnemyShips((prev) =>
          prev.some((s) => s.id === newShip.id) ? prev : [...prev, newShip],
        );
      }

      if (data.isGameOver) {
        setPhase("gameover");
        setWinner("me");
        setStatusMessage("CHIẾN THẮNG! Bạn đã đánh chìm toàn bộ hạm đội địch!");
        return;
      }

      if (data.result === "sunk") {
        setStatusMessage(
          `Bùm! Bạn đã đánh chìm ${data.sunkShipName}! Bắn tiếp đi!`,
        );
        setIsMyTurn(true);
      } else if (data.result === "hit") {
        setStatusMessage("Trúng rồi! Bạn được bắn thêm 1 lượt nữa.");
        setIsMyTurn(true);
      } else {
        setStatusMessage("Trượt mất rồi! Chờ đối thủ bắn...");
        setIsMyTurn(false);
      }
    },
    [],
  );

  // Callback khi đối thủ bấm "Sẵn sàng"
  const handleOpponentReady = useCallback(() => {
    setOpponentReady(true);
    if (myReadyRef.current) {
      setPhase("playing");
      setIsMyTurn(isHostRef.current);
      setStatusMessage(
        isHostRef.current
          ? "Trận đấu bắt đầu! Bạn là chủ phòng, hãy bắn trước."
          : "Trận đấu bắt đầu! Chờ chủ phòng bắn trước...",
      );
    } else {
      setStatusMessage("Đối thủ đã xếp thuyền xong, đang chờ bạn...");
    }
  }, []);

  const handleOpponentJoined = useCallback(() => {
    setOpponentJoined(true);
    setOpponentLeftNotice(false);
    if (phaseRef.current === "setup" || phaseRef.current === "lobby") {
      setStatusMessage(
        "Cả 2 người chơi đã vào phòng! Hãy xếp tàu và bấm Sẵn sàng.",
      );
    }
  }, []);

  const handleOpponentLeft = useCallback(() => {
    // Nếu đối thủ đã bấm Đồng ý thoát (xử thua) thì giữ popup chiến thắng
    if (forfeitHandledRef.current || phaseRef.current === "gameover") return;

    setOpponentLeftNotice(true);
    if (phaseRef.current === "setup") {
      setOpponentJoined(false);
      setOpponentReady(false);
      setStatusMessage(
        "Đối thủ đã out, vui lòng chờ người chơi khác vào phòng...",
      );
    } else if (phaseRef.current === "playing") {
      setStatusMessage("Đối thủ đã out, vui lòng chờ...");
    }
  }, []);

  const handleOpponentForfeit = useCallback(() => {
    if (forfeitHandledRef.current) return;
    forfeitHandledRef.current = true;
    markRoomClosed(roomCodeRef.current);
    setRoomCode(""); // Ngắt ngay kết nối channel phòng cũ
    setOpponentLeftNotice(false);
    setOpponentLeftWin(true);
    setStatusMessage("Đối thủ đã out — Bạn đã chiến thắng! Đang đóng phòng...");

    redirectTimerRef.current = setTimeout(() => {
      window.location.assign("/");
    }, 3000);
  }, []);

  const {
    sendReady,
    sendShot,
    sendShotResult,
    sendForfeit,
    sendLeave,
    leaveRoom,
  } = useBattleshipRoom(
    roomCode,
    handleReceiveShot,
    handleReceiveResult,
    handleOpponentReady,
    handleOpponentJoined,
    handleOpponentForfeit,
    handleOpponentLeft,
  );

  useEffect(() => {
    sendShotResultRef.current = sendShotResult;
  }, [sendShotResult]);

  // Tạo phòng mới với mã 6 ký tự
  const handleCreateRoom = () => {
    const closed = getClosedRooms();
    let code = "";
    do {
      code = Math.random().toString(36).substring(2, 8).toUpperCase();
    } while (closed.includes(code));

    forfeitHandledRef.current = false;
    setOpponentLeftNotice(false);
    setOpponentLeftWin(false);
    setOpponentJoined(false);
    setOpponentReady(false);
    setMyReady(false);
    setWinner(null);
    setRoomCode(code);
    setIsHost(true);
    setPhase("setup");
    setStatusMessage(
      `Đã tạo phòng ${code}! Gửi mã này cho bạn bè rồi xếp tàu.`,
    );
  };
  const handleClickReturn = async () => {
    if (phase === "playing" && !winner) {
      setShowExitConfirm(true);
      return;
    }

    if (phase === "setup") {
      await sendLeave();
      await new Promise((r) => setTimeout(r, 120));
      await leaveRoom();
      setRoomCode("");
      window.location.assign("/");
      return;
    }

    if (phase === "gameover" && roomCode) {
      markRoomClosed(roomCode);
      await leaveRoom();
      setRoomCode("");
    }

    window.location.assign("/");
  };
  const handleConfirmExit = async () => {
    setShowExitConfirm(false);
    forfeitHandledRef.current = true;
    if (roomCode) markRoomClosed(roomCode);
    await sendForfeit();
    await new Promise((r) => setTimeout(r, 150));
    await leaveRoom();
    setRoomCode("");
    window.location.assign("/");
  };
  // Tham gia phòng bằng mã
  const handleJoinRoom = () => {
    const clean = roomInput.trim().toUpperCase();
    if (!clean) {
      setStatusMessage("Vui lòng nhập mã phòng!");
      return;
    }
    if (getClosedRooms().includes(clean)) {
      setStatusMessage(
        `Phòng ${clean} đã kết thúc. Vui lòng tạo hoặc nhập mã phòng mới!`,
      );
      setRoomInput("");
      return;
    }

    forfeitHandledRef.current = false;
    setOpponentLeftNotice(false);
    setOpponentLeftWin(false);
    setOpponentJoined(false);
    setOpponentReady(false);
    setMyReady(false);
    setWinner(null);
    setRoomCode(clean);
    setIsHost(false);
    setPhase("setup");
    setStatusMessage(`Đang vào phòng ${clean}...`);
  };

  const isPlaced = (shipId: string) => myShips.some((s) => s.id === shipId);

  const handleSetupCellClick = (row: number, col: number) => {
    if (phase !== "setup" || myReady || !selectedShip) return;
    if (!canPlaceShip(myBoard, row, col, selectedShip.size, orientation))
      return;

    const { newBoard, placedShip } = placeShipOnBoard(
      myBoard,
      selectedShip,
      row,
      col,
      orientation,
    );
    const updated = [...myShips, placedShip];
    setMyBoard(newBoard);
    setMyShips(updated);
    playPlaceSound();

    const nextShip =
      FLEET.find((s) => !updated.some((p) => p.id === s.id)) || null;
    setSelectedShip(nextShip);
  };

  const handleRandomize = () => {
    if (myReady) return;
    const { board, placedShips } = placeFleetRandomly();
    setMyBoard(board);
    setMyShips(placedShips);
    setSelectedShip(null);
    playPlaceSound();
  };

  const handleReady = () => {
    if (myShips.length !== FLEET.length) return;
    setMyReady(true);
    sendReady();
    if (opponentReady) {
      setPhase("playing");
      setIsMyTurn(isHost);
      setStatusMessage(
        isHost
          ? "Trận đấu bắt đầu! Bạn là chủ phòng, hãy bắn trước."
          : "Trận đấu bắt đầu! Chờ chủ phòng bắn trước...",
      );
    } else {
      setStatusMessage("Đã sẵn sàng! Chờ đối thủ xếp tàu xong...");
    }
  };

  const handleShoot = (row: number, col: number) => {
    if (phase !== "playing" || !isMyTurn) return;
    const cellState = enemyBoard[row][col].state;
    if (cellState !== "empty") return;

    // Tạm khóa lượt trong lúc chờ đối thủ phản hồi kết quả
    setIsMyTurn(false);
    sendShot(row, col);
  };

  const handleResetGame = () => {
    setMyBoard(createEmptyBoard());
    setMyShips([]);
    setEnemyBoard(createEmptyBoard());
    setEnemySunkCount(0);
    setSelectedShip(FLEET[0]);
    setOrientation("horizontal");
    setMyReady(false);
    setOpponentReady(false);
    setWinner(null);
    setPhase("setup");
    setSunkEnemyShips([]);
    setStatusMessage(`Phòng ${roomCode}: Xếp lại tàu cho ván mới.`);
  };

  const previewCoords =
    phase === "setup" && !myReady && selectedShip && hoveredCell
      ? getShipCoordinates(
          hoveredCell.row,
          hoveredCell.col,
          selectedShip.size,
          orientation,
        )
      : [];
  const isPreviewValid =
    phase === "setup" && !myReady && selectedShip && hoveredCell
      ? canPlaceShip(
          myBoard,
          hoveredCell.row,
          hoveredCell.col,
          selectedShip.size,
          orientation,
        )
      : false;
  const isCellInPreview = (r: number, c: number) =>
    previewCoords.some((coord) => coord.row === r && coord.col === c);

  const renderBoard = (
    board: BoardCell[][],
    isEnemy: boolean,
    onCellClick?: (r: number, c: number) => void,
    compact: boolean = false,
  ) => {
    const cellSize = compact
      ? "w-6 h-6 sm:w-7 sm:h-7"
      : "w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12";
    const labelColSize = compact ? "w-6 h-5 sm:w-7" : "w-8 h-6 sm:w-10 md:w-12";
    const labelRowSize = compact
      ? "w-6 h-6 sm:w-7 sm:h-7"
      : "w-8 h-8 sm:w-10 sm:h-10 md:w-12";

    const gridBorder = isEnemy ? "border-orange-400/80" : "border-sky-400/70";
    const outerBorder = isEnemy
      ? "border-2 border-orange-500 shadow-xl shadow-orange-900/10"
      : "border-2 border-sky-500 shadow-md";

    return (
      <div
        className="flex flex-col items-stretch select-none"
        onMouseLeave={() => !isEnemy && setHoveredCell(null)}
        onContextMenu={(e) => {
          if (phase === "setup" && !isEnemy && !myReady) {
            e.preventDefault();
            playRotateSound();
            setOrientation((o) =>
              o === "horizontal" ? "vertical" : "horizontal",
            );
          }
        }}
      >
        {/* Thanh tiêu đề xanh dương */}
        <div
          className={`flex items-center justify-between px-4 py-1.5 mb-2 rounded-sm font-bold uppercase tracking-widest text-white shadow-sm ${
            isEnemy && phase === "playing" && isMyTurn
              ? "bg-linear-to-r from-sky-700 via-sky-500 to-sky-700"
              : "bg-linear-to-r from-sky-800 via-sky-600 to-sky-800"
          }`}
        >
          <span className={compact ? "text-[11px]" : "text-xs md:text-sm"}>
            {isEnemy
              ? phase === "playing"
                ? isMyTurn
                  ? "ĐẾN LƯỢT BẠN (BÀN CỜ ĐỊCH)"
                  : "LƯỢT CỦA ĐỐI THỦ..."
                : "KẾT QUẢ BÀN CỜ ĐỊCH"
              : "HẠM ĐỘI CỦA BẠN"}
          </span>
          {phase !== "setup" && !compact && (
            <span className="text-xs font-medium opacity-90">
              Còn sống:{" "}
              {isEnemy
                ? FLEET.length - enemySunkCount
                : myShips.filter((s) => !s.isSunk).length}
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
                    cellClass = `bg-sky-50/70 ${gridBorder}`;
                    content = (
                      <div className="w-3/5 h-3/5 rounded-full bg-white border-[3px] border-slate-300 shadow-md" />
                    );
                  } else if (cell.state === "ship" && !isEnemy) {
                    cellClass = `bg-sky-200/85 ${gridBorder}`;
                  } else if (inPreview) {
                    cellClass = isPreviewValid
                      ? `bg-transparent ${gridBorder}`
                      : "bg-rose-400/35 border-rose-500";
                  } else if (isEnemy && phase === "playing" && isMyTurn) {
                    cellClass +=
                      " hover:bg-sky-200/70 hover:border-sky-500 cursor-crosshair";
                  }

                  const visibleShips = !isEnemy ? myShips : sunkEnemyShips;
                  // Chỉ hiện tàu địch đã bị đánh chìm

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
    <main className="min-h-screen bg-linear-to-b from-sky-200 via-sky-50 to-amber-50 text-slate-800 flex flex-col items-center justify-center p-4 md:p-6 gap-6">
      <div className="mb-4 flex w-full max-w-5xl items-center justify-between">
        <button
          onClick={handleClickReturn}
          className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition ${
            phase === "playing" && !winner
              ? "bg-red-600 hover:bg-red-500"
              : "bg-slate-700 hover:bg-slate-600"
          }`}
        >
          {phase === "lobby"
            ? "← Quay lại"
            : phase === "gameover"
              ? "← Quay về"
              : "← Rời trận"}
        </button>

        {roomCode && phase !== "lobby" && (
          <span className="rounded-lg bg-sky-100 px-3 py-1 font-mono text-sm font-bold text-sky-800">
            Phòng: {roomCode}
          </span>
        )}
      </div>
      <div className="text-center">
        <div className="flex items-center justify-center gap-3">
          <h1 className="text-3xl font-bold tracking-wider text-sky-700">
            BATTLESHIP ONLINE
          </h1>
          {roomCode && (
            <button
              type="button"
              onClick={handleCopyRoomCode}
              title="Copy mã phòng"
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-400 text-xs font-bold tracking-wider transition cursor-pointer"
            >
              <span>Phòng: {roomCode}</span>
              {copied ? (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-3.5 h-3.5 text-emerald-400"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-3.5 h-3.5 text-slate-300"
                >
                  <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                  <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                </svg>
              )}
            </button>
          )}
        </div>
        <p
          className={`mt-1 text-sm md:text-base font-medium ${
            winner === "me"
              ? "text-emerald-600"
              : winner === "opponent"
                ? "text-rose-600"
                : "text-slate-600"
          }`}
        >
          {statusMessage}
        </p>
      </div>
      {opponentLeftNotice && !opponentLeftWin && (
        <div className="mb-3 flex w-full max-w-xl items-center justify-between gap-3 rounded-lg border border-amber-400 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-800">
          <span>Đối thủ đã out, vui lòng chờ...</span>
          <button
            onClick={handleClickReturn}
            className="shrink-0 rounded bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-500"
          >
            Rời phòng
          </button>
        </div>
      )}

      {/* GIAI ĐOẠN 1: LOBBY TẠO / VÀO PHÒNG */}
      {phase === "lobby" && (
        <div className="bg-white/90 border border-sky-200 shadow-lg shadow-sky-200/60 p-6 rounded-xl w-full max-w-sm flex flex-col gap-4">
          {" "}
          <button
            onClick={handleCreateRoom}
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-lg transition"
          >
            Tạo phòng mới
          </button>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <div className="flex-1 h-px bg-slate-800" />
            <span>HOẶC</span>
            <div className="flex-1 h-px bg-slate-800" />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
              placeholder="Nhập mã phòng..."
              className="flex-1 bg-sky-50 border border-sky-300 text-slate-800 placeholder:text-slate-400 rounded-lg px-3 py-2 text-sm font-mono uppercase focus:outline-none focus:border-sky-500"
            />
            <button
              onClick={handleJoinRoom}
              className="px-4 bg-sky-600 hover:bg-sky-500 text-white font-medium rounded-lg text-sm transition"
            >
              Vào
            </button>
          </div>
          <Link
            href="/games/battleship"
            className="text-center text-xs text-slate-400 hover:text-slate-200 mt-2 "
          >
            ← Quay lại chơi với Bot
          </Link>
        </div>
      )}

      {/* GIAI ĐOẠN 2: XẾP TÀU */}
      {phase === "setup" && (
        <div className="flex flex-col items-center gap-5">
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
            <span
              className={`px-3 py-1 rounded-full border ${
                opponentJoined
                  ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                  : "bg-slate-50 border-slate-300 text-slate-500"
              }`}
            >
              {opponentJoined
                ? "● Đối thủ đã tham gia"
                : "○ Đang chờ đối thủ vào phòng..."}
            </span>

            {opponentReady && !myReady && (
              <span className="px-3 py-1 rounded-full border bg-amber-50 border-amber-300 text-amber-700 animate-pulse">
                ⏳ Đối thủ đã xếp thuyền xong, đang chờ bạn...
              </span>
            )}

            {myReady && !opponentReady && (
              <span className="px-3 py-1 rounded-full border bg-sky-50 border-sky-300 text-sky-700">
                ✓ Bạn đã sẵn sàng, đang chờ đối thủ xếp thuyền...
              </span>
            )}
          </div>

          <div className="flex flex-col md:flex-row gap-6 items-start">
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl w-64 flex flex-col gap-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                Hạm đội ({myShips.length}/{FLEET.length})
              </h2>

              {FLEET.map((ship) => {
                const placed = isPlaced(ship.id);
                const active = selectedShip?.id === ship.id;
                return (
                  <button
                    key={ship.id}
                    disabled={placed || myReady}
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
                        <path
                          d="M12 2a7 7 0 0 1 7 7v1h-7z"
                          fill="currentColor"
                        />
                      </svg>
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleResetGame}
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
                disabled={myReady}
                onClick={handleRandomize}
                className="w-full bg-slate-800 hover:bg-slate-700 disabled:opacity-50 py-2 rounded-lg text-sm text-sky-300 transition"
              >
                Xếp ngẫu nhiên
              </button>

              {myShips.length === FLEET.length && !myReady && (
                <button
                  onClick={handleReady}
                  className="w-full mt-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 rounded-lg text-sm shadow-lg shadow-emerald-950 transition"
                >
                  Sẵn sàng chiến đấu!
                </button>
              )}
            </div>

            {renderBoard(myBoard, false, handleSetupCellClick)}
          </div>
        </div>
      )}

      {/* GIAI ĐOẠN 3: CHIẾN ĐẤU & KẾT THÚC */}
      {(phase === "playing" || phase === "gameover") && (
        <div className="flex flex-col items-center gap-6 w-full max-w-6xl">
          {phase === "gameover" && (
            <div
              className={`w-full max-w-md px-8 py-4 rounded-2xl text-center border-2 shadow-xl ${
                winner === "me"
                  ? "bg-emerald-50 border-emerald-500 text-emerald-700"
                  : "bg-rose-50 border-rose-500 text-rose-700"
              }`}
            >
              <div className="text-4xl font-black tracking-widest uppercase">
                {winner === "me" ? "WIN" : "LOSE"}
              </div>
              <p className="mt-1 text-sm font-semibold">
                {winner === "me"
                  ? "Bạn đã đánh chìm toàn bộ hạm đội địch!"
                  : "Toàn bộ hạm đội của bạn đã bị đánh chìm."}
              </p>
            </div>
          )}

          <div className="flex flex-col lg:flex-row gap-8 items-center lg:items-start justify-center w-full">
            {/* Bàn cờ nhỏ của bạn ở góc trái */}
            <div className="shrink-0">
              {renderBoard(myBoard, false, undefined, true)}
            </div>

            {/* Bàn cờ địch to bên phải */}
            <div className="shrink-0">
              {renderBoard(enemyBoard, true, handleShoot, false)}
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleClickReturn}
              className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-medium text-white hover:bg-slate-600"
            >
              ← Quay về
            </button>
          </div>
        </div>
      )}

      {/* Popup xác nhận thoát trận */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl bg-slate-900 p-6 text-white shadow-xl">
            <h3 className="text-lg font-bold text-red-400">Thoát trận đấu?</h3>
            <p className="mt-2 text-sm text-slate-300">
              Bạn có muốn thoát trận không? Nếu thoát, bạn sẽ bị{" "}
              <span className="font-semibold text-red-400">xử thua</span>.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={() => setShowExitConfirm(false)}
                className="rounded-lg bg-slate-700 px-4 py-2 text-sm hover:bg-slate-600"
              >
                Hủy
              </button>
              <button
                onClick={handleConfirmExit}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold hover:bg-red-500"
              >
                Đồng ý thoát
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Popup thông báo cho đối thủ khi bạn thoát */}
      {opponentLeftWin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl bg-slate-900 p-6 text-center text-white shadow-xl">
            <h3 className="text-xl font-bold text-emerald-400">
              Bạn đã chiến thắng!
            </h3>
            <p className="mt-2 text-sm text-slate-300">
              Đối thủ đã out khỏi trận đấu. Đang quay về trang chủ...
            </p>
            <button
              onClick={() => {
                if (redirectTimerRef.current)
                  clearTimeout(redirectTimerRef.current);
                window.location.assign("/");
              }}
              className="mt-5 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold hover:bg-emerald-500"
            >
              Về trang chủ ngay
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
