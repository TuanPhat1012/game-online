import {
  BoardCell,
  Coordinate,
  Orientation,
  PlacedShip,
  ShipConfig,
  FLEET,
} from "@/types/game";

export const BOARD_SIZE = 10;

// 1. Tạo lưới 10x10 trống
export function createEmptyBoard(): BoardCell[][] {
  return Array.from({ length: BOARD_SIZE }, (_, row) =>
    Array.from({ length: BOARD_SIZE }, (_, col) => ({
      row,
      col,
      state: "empty",
    })),
  );
}

// 2. Tính toán các tọa độ mà tàu sẽ chiếm khi đặt tại (row, col)
export function getShipCoordinates(
  row: number,
  col: number,
  size: number,
  orientation: Orientation,
): Coordinate[] {
  const coords: Coordinate[] = [];
  for (let i = 0; i < size; i++) {
    coords.push({
      row: orientation === "vertical" ? row + i : row,
      col: orientation === "horizontal" ? col + i : col,
    });
  }
  return coords;
}

// 3. Kiểm tra vị trí đặt tàu có hợp lệ không (không tràn biên, không đè tàu khác)
export function canPlaceShip(
  board: BoardCell[][],
  row: number,
  col: number,
  size: number,
  orientation: Orientation,
): boolean {
  const coords = getShipCoordinates(row, col, size, orientation);
  return coords.every(({ row: r, col: c }) => {
    const inBounds = r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE;
    return inBounds && board[r][c].state === "empty";
  });
}

// 4. Đặt tàu lên bàn cờ (trả về board mới và thông tin tàu đã đặt)
export function placeShipOnBoard(
  board: BoardCell[][],
  ship: ShipConfig,
  row: number,
  col: number,
  orientation: Orientation,
): { newBoard: BoardCell[][]; placedShip: PlacedShip } {
  const coords = getShipCoordinates(row, col, ship.size, orientation);
  const newBoard = board.map((r) => r.map((cell) => ({ ...cell })));

  coords.forEach(({ row: r, col: c }) => {
    newBoard[r][c] = {
      ...newBoard[r][c],
      state: "ship",
      shipId: ship.id,
    };
  });

  return {
    newBoard,
    placedShip: {
      ...ship,
      coordinates: coords,
      hits: 0,
      isSunk: false,
    },
  };
}
// 5. Tự động xếp ngẫu nhiên toàn bộ 5 tàu cho Bot (hoặc cho người chơi)
export function placeFleetRandomly(): {
  board: BoardCell[][];
  placedShips: PlacedShip[];
} {
  let board = createEmptyBoard();
  const placedShips: PlacedShip[] = [];

  for (const ship of FLEET) {
    let placed = false;
    while (!placed) {
      const orientation: Orientation =
        Math.random() < 0.5 ? "horizontal" : "vertical";
      const row = Math.floor(Math.random() * BOARD_SIZE);
      const col = Math.floor(Math.random() * BOARD_SIZE);

      if (canPlaceShip(board, row, col, ship.size, orientation)) {
        const result = placeShipOnBoard(board, ship, row, col, orientation);
        board = result.newBoard;
        placedShips.push(result.placedShip);
        placed = true;
      }
    }
  }

  return { board, placedShips };
}

// 6. Xử lý 1 phát bắn lên bàn cờ
export function fireShot(
  board: BoardCell[][],
  ships: PlacedShip[],
  row: number,
  col: number,
): {
  newBoard: BoardCell[][];
  newShips: PlacedShip[];
  result: "hit" | "miss" | "sunk" | "invalid";
  sunkShipName?: string;
} {
  if (
    !Number.isInteger(row) ||
    !Number.isInteger(col) ||
    row < 0 ||
    row >= board.length ||
    col < 0 ||
    col >= (board[row]?.length ?? 0)
  ) {
    return { newBoard: board, newShips: ships, result: "invalid" };
  }

  const cell = board[row][col];
  if (cell.state === "hit" || cell.state === "miss" || cell.state === "sunk") {
    return { newBoard: board, newShips: ships, result: "invalid" };
  }

  const newBoard = board.map((r) => r.map((c) => ({ ...c })));
  const newShips = ships.map((s) => ({ ...s }));

  if (cell.state === "ship" && cell.shipId) {
    const shipIndex = newShips.findIndex((s) => s.id === cell.shipId);
    const targetShip = newShips[shipIndex];
    targetShip.hits += 1;

    if (targetShip.hits >= targetShip.size) {
      targetShip.isSunk = true;
      targetShip.coordinates.forEach(({ row: r, col: c }) => {
        newBoard[r][c].state = "sunk";
      });
      return {
        newBoard,
        newShips,
        result: "sunk",
        sunkShipName: targetShip.name,
      };
    }

    newBoard[row][col].state = "hit";
    return { newBoard, newShips, result: "hit" };
  }

  newBoard[row][col].state = "miss";
  return { newBoard, newShips, result: "miss" };
}

// 7. Lấy 4 ô liền kề hợp lệ (dùng cho AI Hunt & Target)
export function getAdjacentCells(row: number, col: number): Coordinate[] {
  const deltas = [
    { row: -1, col: 0 },
    { row: 1, col: 0 },
    { row: 0, col: -1 },
    { row: 0, col: 1 },
  ];
  return deltas
    .map((d) => ({ row: row + d.row, col: col + d.col }))
    .filter(
      (c) =>
        c.row >= 0 && c.row < BOARD_SIZE && c.col >= 0 && c.col < BOARD_SIZE,
    );
}
