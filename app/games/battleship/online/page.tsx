"use client";
import { playPlaceSound, playRotateSound, playShotSound } from "@/utils/sound";
import { ShipSprite } from "@/components/ShipSprite";
import { PlayerIdentityCard } from "@/components/PlayerIdentityCard";
import { usePlayerProfile } from "@/components/PlayerProfileProvider";
import { useCallback, useEffect, useRef, useState } from "react";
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

const unmarkRoomClosed = (code: string) => {
  if (!code || typeof window === "undefined") return;
  try {
    localStorage.setItem(
      CLOSED_ROOMS_KEY,
      JSON.stringify(getClosedRooms().filter((room) => room !== code)),
    );
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
};

const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const COL_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
type OnlinePhase = "lobby" | "setup" | "playing" | "gameover";
type OnlineNavigationTarget = "/" | "/games/battleship";

export default function OnlinePage() {
  const { profile, isLoaded, openProfileModal } = usePlayerProfile();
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
  const [pendingTarget, setPendingTarget] =
    useState<OnlineNavigationTarget | null>(null);
  const [opponentLeftWin, setOpponentLeftWin] = useState(false);
  const [showOpponentDisconnectedDialog, setShowOpponentDisconnectedDialog] =
    useState(false);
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
  const [myRematchRequested, setMyRematchRequested] = useState(false);
  const [opponentRematchRequested, setOpponentRematchRequested] =
    useState(false);
  const [rematchUnavailable, setRematchUnavailable] = useState(false);

  const phaseRef = useRef(phase);
  const roomCodeRef = useRef(roomCode);
  const forfeitHandledRef = useRef(false);
  const myRematchRequestedRef = useRef(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readyRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const processedShotResultsRef = useRef(new Set<string>());
  const sunkEnemyShipIdsRef = useRef(new Set<string>());

  useEffect(() => {
    phaseRef.current = phase;
    roomCodeRef.current = roomCode;
  }, [phase, roomCode]);

  useEffect(() => {
    if (phase === "playing" && readyRetryTimerRef.current) {
      clearTimeout(readyRetryTimerRef.current);
      readyRetryTimerRef.current = null;
    }
    return () => {
      if (readyRetryTimerRef.current) {
        clearTimeout(readyRetryTimerRef.current);
        readyRetryTimerRef.current = null;
      }
    };
  }, [phase]);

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

  const myReadyRef = useRef(myReady);
  const isHostRef = useRef(isHost);
  const isMyTurnRef = useRef(isMyTurn);
  useEffect(() => {
    myReadyRef.current = myReady;
    isHostRef.current = isHost;
    isMyTurnRef.current = isMyTurn;
  }, [myReady, isHost, isMyTurn]);

  const sendShotResultRef = useRef<
    | ((
        row: number,
        col: number,
        result: "hit" | "miss" | "sunk",
        sunkShipName?: string,
        isGameOver?: boolean,
        sunkShip?: PlacedShip,
      ) => void)
    | null
  >(null);
  const sendReadyRef = useRef<(() => void) | null>(null);

  // Callback khi đối thủ bắn trúng bàn cờ mình
  const handleReceiveShot = useCallback((row: number, col: number) => {
    if (phaseRef.current !== "playing") return;

    const { newBoard, newShips, result, sunkShipName } = fireShot(
      myBoardRef.current,
      myShipsRef.current,
      row,
      col,
    );
    if (result === "invalid") return;

    myBoardRef.current = newBoard;
    myShipsRef.current = newShips;
    playShotSound(result);
    setMyBoard(newBoard);
    setMyShips(newShips);

    const isGameOver = newShips.every((s) => s.isSunk);
    const sunkShip =
      result === "sunk"
        ? newShips.find(
            (ship) =>
              ship.isSunk &&
              ship.coordinates.some(
                (coordinate) =>
                  coordinate.row === row && coordinate.col === col,
              ),
          )
        : undefined;
    sendShotResultRef.current?.(
      row,
      col,
      result,
      sunkShipName,
      isGameOver,
      sunkShip,
    );

    if (isGameOver) {
      phaseRef.current = "gameover";
      markRoomClosed(roomCodeRef.current);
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
      isMyTurnRef.current = true;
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
      if (phaseRef.current !== "playing") return;
      const shotKey = `${data.row}:${data.col}`;
      if (processedShotResultsRef.current.has(shotKey)) return;
      processedShotResultsRef.current.add(shotKey);

      playShotSound(data.result);

      setEnemyBoard((prev) => {
        const next = prev.map((r) => r.map((c) => ({ ...c })));
        if (data.sunkShip) {
          data.sunkShip.coordinates.forEach(({ row, col }) => {
            if (next[row]?.[col]) next[row][col].state = "sunk";
          });
        } else {
          next[data.row][data.col].state = data.result;
        }
        return next;
      });

      if (data.sunkShip) {
        const newShip = data.sunkShip;
        setSunkEnemyShips((prev) => {
          if (prev.some((ship) => ship.id === newShip.id)) return prev;
          return [...prev, newShip];
        });
        if (!sunkEnemyShipIdsRef.current.has(newShip.id)) {
          sunkEnemyShipIdsRef.current.add(newShip.id);
          setEnemySunkCount(sunkEnemyShipIdsRef.current.size);
        }
      } else if (data.result === "sunk") {
        setEnemySunkCount((count) => count + 1);
      }

      if (data.isGameOver) {
        phaseRef.current = "gameover";
        markRoomClosed(roomCodeRef.current);
        setPhase("gameover");
        setWinner("me");
        setStatusMessage("CHIẾN THẮNG! Bạn đã đánh chìm toàn bộ hạm đội địch!");
        return;
      }

      if (data.result === "sunk") {
        setStatusMessage(
          `Bùm! Bạn đã đánh chìm ${data.sunkShipName}! Bắn tiếp đi!`,
        );
        isMyTurnRef.current = true;
        setIsMyTurn(true);
      } else if (data.result === "hit") {
        setStatusMessage("Trúng rồi! Bạn được bắn thêm 1 lượt nữa.");
        isMyTurnRef.current = true;
        setIsMyTurn(true);
      } else {
        setStatusMessage("Trượt mất rồi! Chờ đối thủ bắn...");
        isMyTurnRef.current = false;
        setIsMyTurn(false);
      }
    },
    [],
  );

  // Callback khi đối thủ bấm "Sẵn sàng"
  const handleOpponentReady = useCallback(() => {
    if (phaseRef.current !== "setup") return;
    setOpponentReady(true);
    if (myReadyRef.current) {
      phaseRef.current = "playing";
      setPhase("playing");
      isMyTurnRef.current = isHostRef.current;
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
    setShowOpponentDisconnectedDialog(false);
    if (phaseRef.current === "playing") {
      setStatusMessage(
        isMyTurnRef.current
          ? "Đối thủ đã kết nối lại. Đến lượt bạn bắn."
          : "Đối thủ đã kết nối lại. Chờ đối thủ bắn...",
      );
    } else if (phaseRef.current === "setup" && myReadyRef.current) {
      if (readyRetryTimerRef.current) {
        clearTimeout(readyRetryTimerRef.current);
      }
      setStatusMessage("Đã sẵn sàng! Đang đồng bộ với đối thủ...");
      readyRetryTimerRef.current = setTimeout(() => {
        readyRetryTimerRef.current = null;
        if (myReadyRef.current) sendReadyRef.current?.();
      }, 150);
    } else if (phaseRef.current === "setup" || phaseRef.current === "lobby") {
      setStatusMessage("Đối thủ đã vào phòng! Hãy xếp tàu và bấm Sẵn sàng.");
    }
  }, []);

  const handleOpponentLeft = useCallback(() => {
    if (forfeitHandledRef.current) return;

    setOpponentLeftNotice(true);
    setOpponentJoined(false);
    if (phaseRef.current === "setup") {
      myReadyRef.current = false;
      setMyReady(false);
      setOpponentReady(false);
      setStatusMessage(
        "Đối thủ đã rời phòng — đang chờ người chơi vào lại...",
      );
    } else if (phaseRef.current === "playing") {
      setShowExitConfirm(false);
      setShowOpponentDisconnectedDialog(true);
      setStatusMessage("Trận đấu tạm dừng cho đến khi đối thủ kết nối lại.");
    } else if (phaseRef.current === "gameover") {
      myRematchRequestedRef.current = false;
      setMyRematchRequested(false);
      setOpponentRematchRequested(false);
      setRematchUnavailable(true);
      setStatusMessage("Đối thủ đã rời phòng");
    }
  }, []);

  const handleOpponentForfeit = useCallback(() => {
    if (forfeitHandledRef.current || phaseRef.current !== "playing") return;
    forfeitHandledRef.current = true;
    markRoomClosed(roomCodeRef.current);
    setRoomCode(""); // Ngắt ngay kết nối channel phòng cũ
    setOpponentJoined(false);
    phaseRef.current = "gameover";
    setPhase("gameover");
    setWinner("me");
    setOpponentLeftNotice(false);
    setShowExitConfirm(false);
    setShowOpponentDisconnectedDialog(false);
    setOpponentLeftWin(true);
    setRematchUnavailable(true);
    setStatusMessage("Đối thủ đã out — Bạn đã chiến thắng! Đang đóng phòng...");

    redirectTimerRef.current = setTimeout(() => {
      window.location.assign("/");
    }, 3000);
  }, []);

  const startRematch = useCallback((message: string) => {
    if (phaseRef.current !== "gameover") return;
    const emptyBoard = createEmptyBoard();
    unmarkRoomClosed(roomCodeRef.current);
    processedShotResultsRef.current.clear();
    sunkEnemyShipIdsRef.current.clear();
    myBoardRef.current = emptyBoard;
    myShipsRef.current = [];
    phaseRef.current = "setup";
    setMyBoard(emptyBoard);
    setMyShips([]);
    setEnemyBoard(createEmptyBoard());
    setEnemySunkCount(0);
    setSunkEnemyShips([]);
    setSelectedShip(FLEET[0]);
    setOrientation("horizontal");
    myReadyRef.current = false;
    setMyReady(false);
    setOpponentReady(false);
    isMyTurnRef.current = false;
    setIsMyTurn(false);
    setWinner(null);
    setOpponentLeftNotice(false);
    setOpponentLeftWin(false);
    setShowOpponentDisconnectedDialog(false);
    forfeitHandledRef.current = false;
    myRematchRequestedRef.current = false;
    setMyRematchRequested(false);
    setOpponentRematchRequested(false);
    setRematchUnavailable(false);
    setPhase("setup");
    setStatusMessage(message);
  }, []);

  const handleOpponentRematchRequest = useCallback(() => {
    if (phaseRef.current !== "gameover" || rematchUnavailable) return;
    if (myRematchRequestedRef.current) {
      startRematch("Hai bên đã đồng ý chơi lại. Hãy xếp tàu.");
      return;
    }
    setOpponentRematchRequested(true);
    setStatusMessage("Đối thủ muốn chơi lại. Bạn có đồng ý không?");
  }, [rematchUnavailable, startRematch]);

  const handleOpponentRematchAccept = useCallback(() => {
    if (phaseRef.current !== "gameover" || !myRematchRequestedRef.current) return;
    startRematch("Đối thủ đã đồng ý. Hãy xếp tàu cho ván mới.");
  }, [startRematch]);

  const handleOpponentRematchDecline = useCallback(() => {
    if (phaseRef.current !== "gameover") return;
    myRematchRequestedRef.current = false;
    setMyRematchRequested(false);
    setOpponentRematchRequested(false);
    setRematchUnavailable(true);
    setStatusMessage("Đối thủ đã từ chối chơi lại");
  }, []);

  const handleRoomNotFound = useCallback(() => {
    phaseRef.current = "lobby";
    roomCodeRef.current = "";
    isHostRef.current = false;
    setIsHost(false);
    setRoomCode("");
    setPhase("lobby");
    setOpponentJoined(false);
    setOpponentReady(false);
    myReadyRef.current = false;
    setMyReady(false);
    setOpponentLeftNotice(false);
    setStatusMessage("Không tìm thấy phòng hoặc phòng đã đóng");
  }, []);

  const handleHostRoleChange = useCallback((nextIsHost: boolean) => {
    if (phaseRef.current !== "setup") return false;
    isHostRef.current = nextIsHost;
    setIsHost(nextIsHost);
    return true;
  }, []);

  const {
    opponentProfile,
    sendReady,
    sendShot,
    sendShotResult,
    sendRematchRequest,
    sendRematchAccept,
    sendRematchDecline,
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
    handleOpponentRematchRequest,
    handleOpponentRematchAccept,
    handleOpponentRematchDecline,
    handleRoomNotFound,
    isHost,
    handleHostRoleChange,
    profile,
    phase === "lobby" || phase === "setup",
  );

  useEffect(() => {
    sendShotResultRef.current = sendShotResult;
    sendReadyRef.current = sendReady;
  }, [sendReady, sendShotResult]);

  // Tạo phòng mới với mã 6 ký tự
  const handleCreateRoom = () => {
    if (!isLoaded) return;
    const closed = getClosedRooms();
    let code = "";
    do {
      code = Array.from({ length: 6 }, () =>
        ROOM_CODE_CHARS.charAt(
          Math.floor(Math.random() * ROOM_CODE_CHARS.length),
        ),
      ).join("");
    } while (closed.includes(code));

    forfeitHandledRef.current = false;
    setOpponentLeftNotice(false);
    setOpponentLeftWin(false);
    setShowOpponentDisconnectedDialog(false);
    setOpponentJoined(false);
    setOpponentReady(false);
    myReadyRef.current = false;
    setMyReady(false);
    myRematchRequestedRef.current = false;
    setMyRematchRequested(false);
    setOpponentRematchRequested(false);
    setRematchUnavailable(false);
    setWinner(null);
    isMyTurnRef.current = false;
    setIsMyTurn(false);
    setRoomCode(code);
    isHostRef.current = true;
    setIsHost(true);
    phaseRef.current = "setup";
    setPhase("setup");
    setStatusMessage(
      `Đã tạo phòng ${code}! Gửi mã này cho bạn bè rồi xếp tàu.`,
    );
  };
  const handleClaimWinAndLeave = async () => {
    if (roomCodeRef.current) markRoomClosed(roomCodeRef.current);
    setShowOpponentDisconnectedDialog(false);
    await leaveRoom();
    setRoomCode("");
    window.location.assign("/");
  };

  const handleContinueWaiting = () => {
    setShowOpponentDisconnectedDialog(false);
    setStatusMessage("Trận đấu sẽ tiếp tục khi đối thủ kết nối lại.");
  };

  const handleNavigate = async (target: OnlineNavigationTarget) => {
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }

    setPendingTarget(target);
    if (phaseRef.current === "lobby") {
      window.location.assign(target);
      return;
    }
    if (phaseRef.current === "setup") {
      setShowExitConfirm(true);
      return;
    }
    if (phaseRef.current === "playing") {
      setShowOpponentDisconnectedDialog(false);
      setShowExitConfirm(true);
      return;
    }

    if (roomCodeRef.current) markRoomClosed(roomCodeRef.current);
    await leaveRoom();
    setRoomCode("");
    window.location.assign(target);
  };
  const handleClickReturn = () => handleNavigate("/");
  const handleConfirmExit = async () => {
    setShowExitConfirm(false);
    const target = pendingTarget ?? "/";

    if (phaseRef.current === "playing") {
      forfeitHandledRef.current = true;
      if (roomCodeRef.current) markRoomClosed(roomCodeRef.current);
      await sendForfeit();
      await new Promise((r) => setTimeout(r, 150));
    } else if (phaseRef.current === "setup") {
      await sendLeave(isHostRef.current);
      await new Promise((r) => setTimeout(r, 120));
    } else {
      setPendingTarget(null);
      return;
    }

    await leaveRoom();
    setRoomCode("");
    setPendingTarget(null);
    window.location.assign(target);
  };
  // Tham gia phòng bằng mã
  const handleJoinRoom = () => {
    if (!isLoaded) return;
    const clean = roomInput.trim().toUpperCase();
    if (!clean) {
      setStatusMessage("Vui lòng nhập mã phòng!");
      return;
    }
    if (getClosedRooms().includes(clean)) {
      setStatusMessage("Không tìm thấy phòng hoặc phòng đã đóng");
      setRoomInput("");
      return;
    }

    forfeitHandledRef.current = false;
    setOpponentLeftNotice(false);
    setOpponentLeftWin(false);
    setShowOpponentDisconnectedDialog(false);
    setOpponentJoined(false);
    setOpponentReady(false);
    myReadyRef.current = false;
    setMyReady(false);
    myRematchRequestedRef.current = false;
    setMyRematchRequested(false);
    setOpponentRematchRequested(false);
    setRematchUnavailable(false);
    setWinner(null);
    isMyTurnRef.current = false;
    setIsMyTurn(false);
    setRoomCode(clean);
    isHostRef.current = false;
    setIsHost(false);
    phaseRef.current = "setup";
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
    if (myShips.length !== FLEET.length || !opponentJoined) return;
    myReadyRef.current = true;
    setMyReady(true);
    sendReady();
    if (opponentReady) {
      phaseRef.current = "playing";
      setPhase("playing");
      isMyTurnRef.current = isHostRef.current;
      setIsMyTurn(isHostRef.current);
      setStatusMessage(
        isHostRef.current
          ? "Trận đấu bắt đầu! Bạn là chủ phòng, hãy bắn trước."
          : "Trận đấu bắt đầu! Chờ chủ phòng bắn trước...",
      );
    } else {
      setStatusMessage("Đã sẵn sàng! Chờ đối thủ xếp tàu xong...");
    }
  };

  const handleShoot = (row: number, col: number) => {
    if (phase !== "playing" || !isMyTurn || opponentLeftNotice) return;
    const cellState = enemyBoard[row][col].state;
    if (cellState !== "empty") return;

    // Tạm khóa lượt trong lúc chờ đối thủ phản hồi kết quả
    setIsMyTurn(false);
    sendShot(row, col);
  };

  const handleResetGame = () => {
    if (myReady) return;
    const emptyBoard = createEmptyBoard();
    myBoardRef.current = emptyBoard;
    myShipsRef.current = [];
    setMyBoard(emptyBoard);
    setMyShips([]);
    setEnemyBoard(createEmptyBoard());
    setEnemySunkCount(0);
    processedShotResultsRef.current.clear();
    sunkEnemyShipIdsRef.current.clear();
    setSelectedShip(FLEET[0]);
    setOrientation("horizontal");
    myReadyRef.current = false;
    setMyReady(false);
    setWinner(null);
    setSunkEnemyShips([]);
    setStatusMessage(`Phòng ${roomCode}: Xếp lại tàu cho ván mới.`);
  };

  const handleStartRematch = () => {
    if (
      phaseRef.current !== "gameover" ||
      !opponentJoined ||
      rematchUnavailable ||
      opponentRematchRequested
    ) {
      return;
    }
    myRematchRequestedRef.current = true;
    setMyRematchRequested(true);
    setStatusMessage("Đang chờ đối thủ đồng ý...");
    sendRematchRequest();
  };

  const handleAcceptRematch = () => {
    if (!opponentRematchRequested || phaseRef.current !== "gameover") return;
    sendRematchAccept();
    startRematch("Đối thủ đã đồng ý. Hãy xếp tàu cho ván mới.");
  };

  const handleDeclineRematch = () => {
    if (!opponentRematchRequested || phaseRef.current !== "gameover") return;
    sendRematchDecline();
    setOpponentRematchRequested(false);
    setRematchUnavailable(true);
    setStatusMessage("Bạn đã từ chối yêu cầu chơi lại.");
  };

  useEffect(() => {
    if (phase !== "setup" || myReady) return;

    const handleSetupKeyDown = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() !== "r" ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey
      ) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement)
      ) {
        return;
      }
      playRotateSound();
      setOrientation((current) =>
        current === "horizontal" ? "vertical" : "horizontal",
      );
    };

    window.addEventListener("keydown", handleSetupKeyDown);
    return () => window.removeEventListener("keydown", handleSetupKeyDown);
  }, [myReady, phase]);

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
      ? "w-5 h-5 sm:w-6 sm:h-6"
      : "w-6 h-6 sm:w-8 sm:h-8 md:w-10 md:h-10";
    const labelColSize = compact
      ? "w-5 h-5 sm:w-6"
      : "w-6 h-6 sm:w-8 md:w-10";
    const labelRowSize = compact
      ? "w-5 h-5 sm:w-6 sm:h-6"
      : "w-6 h-6 sm:w-8 sm:h-8 md:w-10 md:h-10";

    const gridBorder = isEnemy ? "border-amber-200" : "border-slate-200";
    const outerBorder = "overflow-hidden rounded-md border border-slate-300";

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
        {/* Thanh thông tin bàn cờ */}
        <div
          className={`mb-2 flex items-center justify-between rounded-md px-3 py-2 font-semibold tracking-wide ${
            isEnemy
              ? "bg-sky-700 text-white"
              : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          <span className={compact ? "text-[10px] sm:text-xs" : "text-xs"}>
            {isEnemy
              ? phase === "playing"
                ? isMyTurn
                  ? "Lượt bạn · Bàn địch"
                  : "Lượt đối thủ · Bàn địch"
                : "Bàn cờ đối thủ"
              : "Hạm đội của bạn"}
          </span>
          {phase !== "setup" && !compact && (
            <span
              className={`text-xs font-medium ${
                isEnemy ? "text-sky-100" : "text-slate-500"
              }`}
            >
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

          <div className={`bg-white ${outerBorder}`}>
            {board.map((row, rIdx) => (
              <div key={rIdx} className="flex">
                {row.map((cell, cIdx) => {
                  const inPreview = !isEnemy && isCellInPreview(rIdx, cIdx);
                  let cellClass = `bg-white/60 ${gridBorder}`;
                  let content: React.ReactNode = null;

                  if (cell.state === "sunk") {
                    cellClass = `bg-rose-100/40 ${gridBorder}`;
                    content = (
                      <span className="text-rose-600 font-black text-lg md:text-2xl leading-none">
                        ✕
                      </span>
                    );
                  } else if (cell.state === "hit") {
                    cellClass = `bg-rose-500/80 ${gridBorder}`;
                    content = (
                      <div className="w-3/5 h-3/5 rounded-full border-2 border-rose-200 bg-white" />
                    );
                  } else if (cell.state === "miss") {
                    cellClass = `bg-sky-50/70 ${gridBorder}`;
                    content = (
                      <div className="w-3/5 h-3/5 rounded-full border-2 border-slate-300 bg-white" />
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
                    !myReady &&
                    isPreviewValid &&
                    selectedShip &&
                    hoveredCell?.row === rIdx &&
                    hoveredCell?.col === cIdx;
                  const canClickCell = isEnemy
                    ? phase === "playing" &&
                      isMyTurn &&
                      !opponentLeftNotice &&
                      cell.state === "empty"
                    : phase === "setup" && !myReady;
                  return (
                    <button
                      key={`${rIdx}-${cIdx}`}
                      disabled={!canClickCell}
                      onMouseEnter={() =>
                        !isEnemy && setHoveredCell({ row: rIdx, col: cIdx })
                      }
                      onClick={() => onCellClick?.(rIdx, cIdx)}
                      className={`relative ${cellSize} border flex items-center justify-center transition-colors duration-75 disabled:cursor-default ${cellClass}`}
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

  const statusTone =
    phase === "gameover"
      ? rematchUnavailable
        ? "rose"
        : winner === "me"
          ? "emerald"
          : "rose"
      : phase === "playing"
        ? opponentLeftNotice
          ? "amber"
          : isMyTurn
            ? "sky"
            : "amber"
        : phase === "setup"
          ? myReady && opponentReady
            ? "emerald"
            : myReady || opponentReady || !opponentJoined || opponentLeftNotice
              ? "amber"
              : "slate"
          : statusMessage.includes("Không tìm thấy") ||
              statusMessage.includes("đã kết thúc") ||
              statusMessage.includes("Vui lòng nhập")
            ? "rose"
            : "slate";
  const statusIndicatorClass =
    statusTone === "sky"
      ? "bg-sky-400 animate-pulse"
      : statusTone === "amber"
        ? "bg-amber-400"
        : statusTone === "emerald"
          ? "bg-emerald-400"
          : statusTone === "rose"
            ? "bg-rose-500"
            : "bg-slate-400";
  const statusBannerClass =
    statusTone === "sky"
      ? "border-sky-300 bg-sky-50 text-sky-900"
      : statusTone === "amber"
        ? "border-amber-300 bg-amber-50 text-amber-900"
        : statusTone === "emerald"
          ? "border-emerald-300 bg-emerald-50 text-emerald-800"
          : statusTone === "rose"
            ? "border-rose-300 bg-rose-50 text-rose-800"
            : "border-slate-200 bg-white text-slate-700";

  return (
    <main className="min-h-screen bg-linear-to-b from-slate-100 via-sky-50 to-slate-100 text-slate-800">
      <header className="w-full border-b border-slate-700/80 bg-slate-900 text-slate-100 shadow-md">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-1 px-2 py-3 sm:gap-2 sm:px-6">
          <div className="justify-self-start pl-12 sm:pl-14">
            <button
              type="button"
              onClick={() => void handleClickReturn()}
              className={`rounded-md border px-1.5 py-1.5 text-[10px] font-semibold transition sm:px-3 sm:py-2 sm:text-sm ${
                phase === "playing"
                  ? "border-rose-400/40 text-rose-200 hover:border-rose-400 hover:bg-rose-500/10 hover:text-rose-100"
                  : "border-slate-600 text-slate-200 hover:border-sky-400/70 hover:bg-slate-800 hover:text-white"
              }`}
            >
              {phase === "lobby" || phase === "gameover"
                ? "← Kho game"
                : phase === "setup"
                  ? "← Rời phòng"
                  : "Rời trận"}
            </button>
          </div>

          <div className="flex min-w-0 flex-col items-center justify-self-center">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <h1 className="whitespace-nowrap text-xs font-black tracking-[0.14em] text-white sm:text-xl sm:tracking-[0.22em]">
                BATTLESHIP
              </h1>
              <span className="rounded border border-sky-400/30 bg-sky-400/10 px-1.5 py-0.5 text-[8px] font-bold tracking-[0.14em] text-sky-300 sm:text-[10px]">
                ONLINE
              </span>
            </div>
            {roomCode && (
              <button
                type="button"
                onClick={handleCopyRoomCode}
                title="Sao chép mã phòng"
                aria-label={`Sao chép mã phòng ${roomCode}`}
                className="mt-1 inline-flex max-w-full items-center gap-1 rounded border border-slate-600 bg-slate-800/70 px-1.5 py-0.5 text-[9px] font-semibold text-slate-200 transition hover:border-sky-400/70 hover:text-white sm:gap-1.5 sm:px-2 sm:text-[10px]"
              >
                <span className="text-sky-300">MÃ:</span>
                <span className="font-mono tracking-wider">{roomCode}</span>
                {copied ? (
                  <span className="text-sky-300">Đã chép</span>
                ) : (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="h-3 w-3 sm:h-3.5 sm:w-3.5"
                  >
                    <rect width="14" height="14" x="8" y="8" rx="2" />
                    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                  </svg>
                )}
              </button>
            )}
          </div>

          <div className="justify-self-end">
            <button
              type="button"
              onClick={() => void handleNavigate("/games/battleship")}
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
                <rect x="4" y="5" width="16" height="14" rx="2" />
                <path d="M9 9h.01M15 9h.01M8 14h8M12 5V3" />
              </svg>
              <span className="whitespace-nowrap">Chế độ Bot</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-5 px-4 py-5 md:gap-6 md:px-6 md:py-6">
        {(phase !== "lobby" || statusTone === "rose") && statusMessage && (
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
        )}

      {opponentLeftNotice &&
        phase === "playing" &&
        !showOpponentDisconnectedDialog && (
          <div className="flex w-full max-w-6xl items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span>
              Đối thủ đã rời phòng. Trận đấu đang tạm dừng.
            </span>
            <button
              onClick={handleClaimWinAndLeave}
              className="shrink-0 rounded-md bg-amber-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
            >
              Nhận thắng &amp; rời phòng
            </button>
          </div>
        )}

      {/* GIAI ĐOẠN 1: LOBBY TẠO / VÀO PHÒNG */}
      {phase === "lobby" && (
        <div className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <PlayerIdentityCard profile={profile} label="Hồ sơ của bạn" />
          <button
            type="button"
            onClick={openProfileModal}
            disabled={!isLoaded}
            className="w-full rounded-lg border border-sky-200 bg-sky-50 py-2 text-sm font-semibold text-sky-800 transition hover:bg-sky-100 disabled:opacity-50"
          >
            Đổi hồ sơ
          </button>
          <button
            disabled={!isLoaded}
            onClick={handleCreateRoom}
            className="w-full rounded-lg bg-sky-700 py-3 font-semibold text-white transition hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Tạo phòng mới
          </button>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <div className="flex-1 h-px bg-slate-300" />
            <span>HOẶC</span>
            <div className="flex-1 h-px bg-slate-300" />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleJoinRoom();
              }}
              maxLength={6}
              placeholder="Nhập mã phòng..."
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm uppercase text-slate-800 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
            />
            <button
              disabled={!isLoaded}
              onClick={handleJoinRoom}
              className="rounded-lg bg-slate-100 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Vào
            </button>
          </div>
        </div>
      )}

      {phase !== "lobby" && (
        <div className="grid w-full max-w-3xl grid-cols-1 gap-3 sm:grid-cols-2">
          <PlayerIdentityCard profile={profile} label="Bạn" />
          <PlayerIdentityCard profile={opponentProfile} label="Đối thủ" />
        </div>
      )}

      {/* GIAI ĐOẠN 2: XẾP TÀU */}
      {phase === "setup" && (
        <div className="flex w-full max-w-6xl flex-col items-center gap-4">
          <div className="flex min-h-7 flex-wrap items-center justify-center gap-2 text-xs font-semibold">
            {opponentReady && !myReady && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-amber-800">
                Đối thủ đã sẵn sàng
              </span>
            )}

            {myReady && !opponentReady && (
              <span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-sky-800">
                Bạn đã sẵn sàng · đang chờ đối thủ
              </span>
            )}
          </div>

          <div className="flex w-full flex-col items-center gap-4 md:flex-row md:items-start md:justify-center md:gap-6">
            <div className="flex w-full max-w-sm flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 md:w-64">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600">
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
                        ? "cursor-not-allowed bg-slate-50 text-slate-400 line-through"
                        : active
                          ? "bg-sky-700 font-semibold text-white"
                          : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span>{ship.name}</span>
                    <span className="text-xs opacity-80">{ship.size} ô</span>
                  </button>
                );
              })}

              <div className="mt-1 flex items-stretch gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  disabled={myReady}
                  onClick={() => {
                    playRotateSound();
                    setOrientation((o) =>
                      o === "horizontal" ? "vertical" : "horizontal",
                    );
                  }}
                  className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-sky-300 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {/* Icon tàu 3 ô, xoay theo hướng đang chọn */}
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sky-50">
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
                    <span className="block whitespace-nowrap text-sm font-semibold text-slate-800">
                      Xoay tàu
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-sky-700">
                      {orientation === "horizontal" ? "Ngang" : "Dọc"}
                      <svg
                        role="img"
                        aria-label="Chuột phải"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinejoin="round"
                        className="h-4 w-4 shrink-0 text-slate-500"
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
                  disabled={myReady}
                  onClick={handleResetGame}
                  className="flex w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-2 text-slate-500 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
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
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                Xếp ngẫu nhiên
              </button>

              {myShips.length === FLEET.length && !myReady && (
                <button
                  disabled={!opponentJoined}
                  onClick={handleReady}
                  className="mt-1 w-full rounded-lg bg-sky-700 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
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
              className={`w-full max-w-md rounded-xl border px-6 py-4 text-center shadow-sm ${
                winner === "me"
                  ? "border-sky-200 bg-sky-50 text-sky-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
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

          {phase === "gameover" && (
            <div className="flex flex-wrap justify-center gap-2">
              {opponentRematchRequested ? (
                <>
                  <button
                    onClick={handleAcceptRematch}
                    className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-800"
                  >
                    Đồng ý chơi lại
                  </button>
                  <button
                    onClick={handleDeclineRematch}
                    className="rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
                  >
                    Từ chối
                  </button>
                </>
              ) : (
                <button
                  disabled={
                    !opponentJoined || rematchUnavailable || myRematchRequested
                  }
                  onClick={handleStartRematch}
                  className="rounded-lg bg-sky-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {myRematchRequested
                    ? "Đang chờ đối thủ đồng ý..."
                    : rematchUnavailable
                      ? "Chơi lại không khả dụng"
                      : "Chơi lại cùng phòng"}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      </div>

      {showOpponentDisconnectedDialog && phase === "playing" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-slate-800 shadow-lg">
            <h3 className="text-lg font-bold text-amber-700">
              Đối thủ đã rời phòng
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Hiện chỉ còn mình bạn. Bạn đã giành chiến thắng — muốn rời phòng
              hay ở lại đợi?
            </p>
            <div className="mt-5 flex flex-col-reverse justify-end gap-2 sm:flex-row">
              <button
                onClick={handleContinueWaiting}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Tiếp tục đợi
              </button>
              <button
                onClick={handleClaimWinAndLeave}
                className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-800"
              >
                Nhận thắng &amp; rời phòng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Xác nhận rời phòng hoặc đầu hàng */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="online-exit-title"
            aria-describedby="online-exit-description"
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 text-slate-800 shadow-xl"
          >
            <h3
              id="online-exit-title"
              className="text-lg font-bold text-rose-700"
            >
              {phase === "playing" ? "Rời trận đấu?" : "Rời phòng?"}
            </h3>
            <p
              id="online-exit-description"
              className="mt-2 text-sm leading-relaxed text-slate-600"
            >
              {phase === "playing" ? (
                <>
                  Trận đấu đang diễn ra. Rời trận sẽ tính là{" "}
                  <span className="font-semibold text-rose-700">
                    đầu hàng (xử thua)
                  </span>{" "}
                  và đóng phòng này.
                </>
              ) : (
                "Rời phòng ở bước xếp tàu? Bạn vẫn có thể vào lại bằng mã cũ nếu chủ phòng đang chờ."
              )}
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowExitConfirm(false);
                  setPendingTarget(null);
                }}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Ở lại
              </button>
              <button
                onClick={handleConfirmExit}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700"
              >
                {phase === "playing" ? "Đầu hàng & rời" : "Rời phòng"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Popup thông báo cho đối thủ khi bạn thoát */}
      {opponentLeftWin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-800 shadow-lg">
            <h3 className="text-xl font-bold text-sky-700">
              Bạn đã chiến thắng!
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Đối thủ đã out khỏi trận đấu. Đang quay về trang chủ...
            </p>
            <button
              onClick={() => {
                if (redirectTimerRef.current)
                  clearTimeout(redirectTimerRef.current);
                window.location.assign("/");
              }}
              className="mt-5 rounded-lg bg-sky-700 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-800"
            >
              Về trang chủ ngay
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
