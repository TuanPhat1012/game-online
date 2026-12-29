"use client";

import { useEffect, useRef } from "react";
import { supabase } from "@/utils/supabase";
import { RealtimeChannel } from "@supabase/supabase-js";
import { PlacedShip } from "@/types/game";

// (Tái sử dụng lại types & hàm fireShot, placeFleetRandomly như bên app/page.tsx)
export function useBattleshipRoom(
  roomCode: string,
  onReceiveShot: (row: number, col: number) => void,
  onReceiveResult: (data: {
    row: number;
    col: number;
    result: "hit" | "miss" | "sunk";
    sunkShipName?: string;
    isGameOver?: boolean;
    sunkShip?: PlacedShip;
  }) => void,
  onOpponentReady: () => void,
) {
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!roomCode) return;

    const channel = supabase.channel(`battleship-${roomCode}`, {
      config: { broadcast: { self: false } }, // Không tự nhận lại tin mình gửi
    });

    channel
      .on("broadcast", { event: "ready" }, () => {
        onOpponentReady();
      })
      .on("broadcast", { event: "shoot" }, ({ payload }) => {
        onReceiveShot(payload.row, payload.col);
      })
      .on("broadcast", { event: "shot_result" }, ({ payload }) => {
        onReceiveResult(payload);
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomCode, onOpponentReady, onReceiveResult, onReceiveShot]);

  const sendReady = () => {
    channelRef.current?.send({
      type: "broadcast",
      event: "ready",
      payload: {},
    });
  };

  const sendShot = (row: number, col: number) => {
    channelRef.current?.send({
      type: "broadcast",
      event: "shoot",
      payload: { row, col },
    });
  };

  const sendShotResult = (
    row: number,
    col: number,
    result: "hit" | "miss" | "sunk",
    sunkShipName?: string,
    isGameOver?: boolean,
    sunkShip?: PlacedShip,
  ) => {
    channelRef.current?.send({
      type: "broadcast",
      event: "shot_result",
      payload: { row, col, result, sunkShipName, isGameOver, sunkShip },
    });
  };

  return { sendReady, sendShot, sendShotResult };
}
