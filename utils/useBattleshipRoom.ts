"use client";

import { useCallback, useEffect, useRef } from "react";
import { supabase } from "@/utils/supabase";
import { RealtimeChannel } from "@supabase/supabase-js";
import { BOARD_SIZE } from "@/utils/gameLogic";
import { PlacedShip } from "@/types/game";

type ShotResult = {
  row: number;
  col: number;
  result: "hit" | "miss" | "sunk";
  sunkShipName?: string;
  isGameOver?: boolean;
  sunkShip?: PlacedShip;
};

const isValidCoordinate = (payload: unknown): payload is {
  row: number;
  col: number;
} & Record<string, unknown> => {
  if (!payload || typeof payload !== "object") return false;
  const { row, col } = payload as Record<string, unknown>;
  return (
    typeof row === "number" &&
    typeof col === "number" &&
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    row >= 0 &&
    row < BOARD_SIZE &&
    col >= 0 &&
    col < BOARD_SIZE
  );
};

const isValidShotResult = (payload: unknown): payload is ShotResult => {
  if (!isValidCoordinate(payload)) return false;
  if (
    (payload.result !== "hit" &&
      payload.result !== "miss" &&
      payload.result !== "sunk") ||
    (payload.sunkShipName !== undefined &&
      typeof payload.sunkShipName !== "string") ||
    (payload.isGameOver !== undefined &&
      typeof payload.isGameOver !== "boolean")
  ) {
    return false;
  }

  const ship = payload.sunkShip;
  if (ship === undefined) return true;
  if (!ship || typeof ship !== "object") return false;
  const candidate = ship as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.size === "number" &&
    Number.isInteger(candidate.size) &&
    candidate.size > 0 &&
    typeof candidate.hits === "number" &&
    Number.isInteger(candidate.hits) &&
    candidate.hits === candidate.size &&
    candidate.isSunk === true &&
    Array.isArray(candidate.coordinates) &&
    candidate.coordinates.length === candidate.size &&
    candidate.coordinates.every(isValidCoordinate)
  );
};

export function useBattleshipRoom(
  roomCode: string,
  onReceiveShot: (row: number, col: number) => void,
  onReceiveResult: (data: ShotResult) => void,
  onOpponentReady: () => void,
  onOpponentJoined: () => void,
  onOpponentForfeit: () => void,
  onOpponentLeft?: (wasHost: boolean) => void,
  onOpponentRematchRequest?: () => void,
  onOpponentRematchAccept?: () => void,
  onOpponentRematchDecline?: () => void,
  onRoomNotFound?: () => void,
  isHost: boolean = false,
) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const playerIdRef = useRef<string>("");
  const roomCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const presenceLeaveTimersRef = useRef(
    new Map<string, ReturnType<typeof setTimeout>>(),
  );

  const onReceiveShotRef = useRef(onReceiveShot);
  const onReceiveResultRef = useRef(onReceiveResult);
  const onOpponentReadyRef = useRef(onOpponentReady);
  const onOpponentJoinedRef = useRef(onOpponentJoined);
  const onOpponentForfeitRef = useRef(onOpponentForfeit);
  const onOpponentLeftRef = useRef(onOpponentLeft);
  const onOpponentRematchRequestRef = useRef(onOpponentRematchRequest);
  const onOpponentRematchAcceptRef = useRef(onOpponentRematchAccept);
  const onOpponentRematchDeclineRef = useRef(onOpponentRematchDecline);
  const onRoomNotFoundRef = useRef(onRoomNotFound);

  useEffect(() => {
    onReceiveShotRef.current = onReceiveShot;
    onReceiveResultRef.current = onReceiveResult;
    onOpponentReadyRef.current = onOpponentReady;
    onOpponentJoinedRef.current = onOpponentJoined;
    onOpponentForfeitRef.current = onOpponentForfeit;
    onOpponentLeftRef.current = onOpponentLeft;
    onOpponentRematchRequestRef.current = onOpponentRematchRequest;
    onOpponentRematchAcceptRef.current = onOpponentRematchAccept;
    onOpponentRematchDeclineRef.current = onOpponentRematchDecline;
    onRoomNotFoundRef.current = onRoomNotFound;
  });

  useEffect(() => {
    if (!roomCode) return;
    const presenceLeaveTimers = presenceLeaveTimersRef.current;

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
        if (isValidCoordinate(payload)) {
          onReceiveShotRef.current(payload.row, payload.col);
        }
      })
      .on("broadcast", { event: "shot_result" }, ({ payload }) => {
        if (isValidShotResult(payload)) onReceiveResultRef.current(payload);
      })
      .on("broadcast", { event: "rematch_request" }, () => {
        onOpponentRematchRequestRef.current?.();
      })
      .on("broadcast", { event: "rematch_accept" }, () => {
        onOpponentRematchAcceptRef.current?.();
      })
      .on("broadcast", { event: "rematch_decline" }, () => {
        onOpponentRematchDeclineRef.current?.();
      })
      .on("broadcast", { event: "forfeit" }, () => {
        onOpponentForfeitRef.current();
      })
      .on("broadcast", { event: "leave" }, ({ payload }) => {
        onOpponentLeftRef.current?.(payload?.isHost === true);
      })
      .on("presence", { event: "join" }, ({ key }) => {
        if (key && key !== myId) {
          const pendingLeave = presenceLeaveTimers.get(key);
          if (pendingLeave) {
            clearTimeout(pendingLeave);
            presenceLeaveTimers.delete(key);
          }
          const hostPresent = channel
            .presenceState()[key]
            ?.some(
              (presence) =>
                "is_host" in presence && presence.is_host === true,
            );
          if (hostPresent && roomCheckTimerRef.current) {
            clearTimeout(roomCheckTimerRef.current);
            roomCheckTimerRef.current = null;
          }
          onOpponentJoinedRef.current();
        }
      })
      .on("presence", { event: "leave" }, ({ key, leftPresences }) => {
        if (key && key !== myId) {
          const wasHost = leftPresences.some(
            (presence) =>
              "is_host" in presence && presence.is_host === true,
          );
          const previousTimer = presenceLeaveTimers.get(key);
          if (previousTimer) clearTimeout(previousTimer);
          const timer = setTimeout(() => {
            presenceLeaveTimers.delete(key);
            const stillPresent = Object.entries(channel.presenceState()).some(
              ([presenceKey, presences]) =>
                presenceKey === key && presences.length > 0,
            );
            if (!stillPresent) onOpponentLeftRef.current?.(wasHost);
          }, 400);
          presenceLeaveTimers.set(key, timer);
        }
      })
      .on("presence", { event: "sync" }, () => {
        const presenceState = channel.presenceState();
        const hostPresent = Object.values(presenceState).some((presences) =>
          presences.some(
            (presence) => "is_host" in presence && presence.is_host === true,
          ),
        );
        if (hostPresent && roomCheckTimerRef.current) {
          clearTimeout(roomCheckTimerRef.current);
          roomCheckTimerRef.current = null;
        }
        const othersPresent = Object.keys(presenceState).some((key) => key !== myId);
        if (othersPresent) onOpponentJoinedRef.current();
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ joined_at: Date.now(), is_host: isHost });
          channel.send({
            type: "broadcast",
            event: "join",
            payload: {},
          });

          if (!isHost) {
            roomCheckTimerRef.current = setTimeout(() => {
              roomCheckTimerRef.current = null;
              const hostPresent = Object.values(channel.presenceState()).some(
                (presences) =>
                  presences.some(
                    (presence) =>
                      "is_host" in presence && presence.is_host === true,
                  ),
              );
              if (!hostPresent) onRoomNotFoundRef.current?.();
            }, 2500);
          }
        }
      });

    channelRef.current = channel;

    return () => {
      if (roomCheckTimerRef.current) {
        clearTimeout(roomCheckTimerRef.current);
        roomCheckTimerRef.current = null;
      }
      presenceLeaveTimers.forEach(clearTimeout);
      presenceLeaveTimers.clear();
      if (channelRef.current === channel) {
        channelRef.current = null;
      }
      supabase.removeChannel(channel);
    };
  }, [isHost, roomCode]);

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

  const sendRematchRequest = useCallback(() => {
    channelRef.current?.send({
      type: "broadcast",
      event: "rematch_request",
      payload: {},
    });
  }, []);

  const sendRematchAccept = useCallback(() => {
    channelRef.current?.send({
      type: "broadcast",
      event: "rematch_accept",
      payload: {},
    });
  }, []);

  const sendRematchDecline = useCallback(() => {
    channelRef.current?.send({
      type: "broadcast",
      event: "rematch_decline",
      payload: {},
    });
  }, []);

  const sendForfeit = useCallback(async () => {
    await channelRef.current?.send({
      type: "broadcast",
      event: "forfeit",
      payload: {},
    });
  }, []);

  const sendLeave = useCallback(async (isHost = false) => {
    await channelRef.current?.send({
      type: "broadcast",
      event: "leave",
      payload: { isHost },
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
    sendRematchRequest,
    sendRematchAccept,
    sendRematchDecline,
    sendForfeit,
    sendLeave,
    leaveRoom,
  };
}
