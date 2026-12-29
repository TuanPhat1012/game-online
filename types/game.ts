export type CellState = "empty" | "ship" | "hit" | "miss" | "sunk";
export type Orientation = "horizontal" | "vertical";

export interface Coordinate {
  row: number;
  col: number;
}

export interface ShipConfig {
  id: string;
  name: string;
  size: number;
}

export interface PlacedShip extends ShipConfig {
  coordinates: Coordinate[];
  hits: number;
  isSunk: boolean;
}

export interface BoardCell {
  row: number;
  col: number;
  state: CellState;
  shipId?: string;
}

// Danh sách 5 chiến hạm chuẩn Battleship
export const FLEET: ShipConfig[] = [
  { id: "carrier", name: "Tàu sân bay", size: 5 },
  { id: "battleship", name: "Thiết giáp hạm", size: 4 },
  { id: "cruiser", name: "Tàu tuần dương", size: 3 },
  { id: "submarine", name: "Tàu ngầm", size: 3 },
  { id: "destroyer", name: "Tàu khu trục", size: 2 },
];
