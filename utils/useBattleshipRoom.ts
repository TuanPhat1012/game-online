"use client";

import { useEffect, useRef } from "react";
import { supabase } from "@/utils/supabase";
import { RealtimeChannel } from "@supabase/supabase-js";
import { PlacedShip } from "@/types/game";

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
  onOpponentJoined: () => void,
  onOpponentForfeit: () => void, // 👈 Thêm callback khi đối thủ thoát/bỏ cuộc
) {
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!roomCode) return;

    const channel = supabase.channel(`battleship-${roomCode}`, {
      config: { broadcast: { self: false } },
    });

    channel
      .on("broadcast", { event: "join" }, ({ payload }) => {
        onOpponentJoined();
        if (!payload?.isReply) {
          channel.send({
            type: "broadcast",
            event: "join",
            payload: { isReply: true },
          });
        }
      })
      .on("broadcast", { event: "ready" }, () => {
        onOpponentReady();
      })
      .on("broadcast", { event: "shoot" }, ({ payload }) => {
        onReceiveShot(payload.row, payload.col);
      })
      .on("broadcast", { event: "shot_result" }, ({ payload }) => {
        onReceiveResult(payload);
      })
      .on("broadcast", { event: "forfeit" }, () => {
        onOpponentForfeit();
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          // Tự động báo cho người kia biết mình đã vào phòng
          channel.send({
            type: "broadcast",
            event: "join",
            payload: {},
          });
        }
      });

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [
    roomCode,
    onOpponentJoined,
    onOpponentReady,
    onOpponentForfeit,
    onReceiveResult,
    onReceiveShot,
  ]);

  const sendJoined = () => {
    channelRef.current?.send({
      type: "broadcast",
      event: "join",
      payload: {},
    });
  };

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

  const sendForfeit = async () => {
    await channelRef.current?.send({
      type: "broadcast",
      event: "forfeit",
      payload: {},
    });
  };

  return { sendJoined, sendReady, sendShot, sendShotResult, sendForfeit };
}
