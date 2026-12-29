"use client";

import { useCallback, useEffect, useRef } from "react";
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
  onOpponentForfeit: () => void,
  onOpponentLeft?: () => void,
) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const playerIdRef = useRef<string>("");

  const onReceiveShotRef = useRef(onReceiveShot);
  const onReceiveResultRef = useRef(onReceiveResult);
  const onOpponentReadyRef = useRef(onOpponentReady);
  const onOpponentJoinedRef = useRef(onOpponentJoined);
  const onOpponentForfeitRef = useRef(onOpponentForfeit);
  const onOpponentLeftRef = useRef(onOpponentLeft);

  useEffect(() => {
    onReceiveShotRef.current = onReceiveShot;
    onReceiveResultRef.current = onReceiveResult;
    onOpponentReadyRef.current = onOpponentReady;
    onOpponentJoinedRef.current = onOpponentJoined;
    onOpponentForfeitRef.current = onOpponentForfeit;
    onOpponentLeftRef.current = onOpponentLeft;
  });

  useEffect(() => {
    if (!roomCode) return;

    if (!playerIdRef.current) {
      playerIdRef.current =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }

    const myId = playerIdRef.current;

    const channel = supabase.channel(`battleship-${roomCode}`, {
      config: {
        broadcast: { self: false },
        presence: { key: myId },
      },
    });

    channel
      .on("broadcast", { event: "join" }, ({ payload }) => {
        onOpponentJoinedRef.current();
        if (!payload?.isReply) {
          channel.send({
            type: "broadcast",
            event: "join",
            payload: { isReply: true },
          });
        }
      })
      .on("broadcast", { event: "ready" }, () => {
        onOpponentReadyRef.current();
      })
      .on("broadcast", { event: "shoot" }, ({ payload }) => {
        onReceiveShotRef.current(payload.row, payload.col);
      })
      .on("broadcast", { event: "shot_result" }, ({ payload }) => {
        onReceiveResultRef.current(payload);
      })
      .on("broadcast", { event: "forfeit" }, () => {
        onOpponentForfeitRef.current();
      })
      .on("broadcast", { event: "leave" }, () => {
        onOpponentLeftRef.current?.();
      })
      .on("presence", { event: "join" }, ({ key }) => {
        if (key && key !== myId) {
          onOpponentJoinedRef.current();
        }
      })
      .on("presence", { event: "leave" }, ({ key }) => {
        if (key && key !== myId) {
          onOpponentLeftRef.current?.();
        }
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ joined_at: Date.now() });
          channel.send({
            type: "broadcast",
            event: "join",
            payload: {},
          });
        }
      });

    channelRef.current = channel;

    return () => {
      if (channelRef.current === channel) {
        channelRef.current = null;
      }
      supabase.removeChannel(channel);
    };
  }, [roomCode]);

  const sendJoined = useCallback(() => {
    channelRef.current?.send({
      type: "broadcast",
      event: "join",
      payload: {},
    });
  }, []);

  const sendReady = useCallback(() => {
    channelRef.current?.send({
      type: "broadcast",
      event: "ready",
      payload: {},
    });
  }, []);

  const sendShot = useCallback((row: number, col: number) => {
    channelRef.current?.send({
      type: "broadcast",
      event: "shoot",
      payload: { row, col },
    });
  }, []);

  const sendShotResult = useCallback(
    (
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
    },
    [],
  );

  const sendForfeit = useCallback(async () => {
    await channelRef.current?.send({
      type: "broadcast",
      event: "forfeit",
      payload: {},
    });
  }, []);

  const sendLeave = useCallback(async () => {
    await channelRef.current?.send({
      type: "broadcast",
      event: "leave",
      payload: {},
    });
  }, []);

  const leaveRoom = useCallback(async () => {
    const ch = channelRef.current;
    if (!ch) return;
    channelRef.current = null;
    try {
      await ch.untrack();
    } catch {
      // Bỏ qua nếu channel đã đóng
    }
    await supabase.removeChannel(ch);
  }, []);

  return {
    sendJoined,
    sendReady,
    sendShot,
    sendShotResult,
    sendForfeit,
    sendLeave,
    leaveRoom,
  };
}
