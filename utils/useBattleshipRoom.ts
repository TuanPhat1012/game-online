"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/utils/supabase";
import { RealtimeChannel } from "@supabase/supabase-js";
import { BOARD_SIZE } from "@/utils/gameLogic";
import { PlacedShip } from "@/types/game";
import {
  DEFAULT_PLAYER_PROFILE,
  sanitizeRemoteProfile,
  type PlayerProfile,
} from "@/types/profile";

type ShotResult = {
  row: number;
  col: number;
  result: "hit" | "miss" | "sunk";
  sunkShipName?: string;
  isGameOver?: boolean;
  sunkShip?: PlacedShip;
};

type PresencePlayer = {
  playerId: string;
  joinedAt: number;
};

const toPresenceProfile = (profile: PlayerProfile) => ({
  name: profile.name,
  tag: profile.tag,
  avatarId: profile.avatarId,
  title: profile.title,
  accentColor: profile.accentColor,
  showExtraInRoom: profile.showExtraInRoom,
  ...(profile.showExtraInRoom
    ? { gender: profile.gender, birthday: profile.birthday }
    : {}),
});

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
  onHostRoleChange?: (isHost: boolean) => boolean,
  localProfile: PlayerProfile = DEFAULT_PLAYER_PROFILE,
  allowProfileUpdate: boolean = true,
) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const playerIdRef = useRef<string>("");
  const joinedRoomCodeRef = useRef("");
  const joinedAtRef = useRef(0);
  const isHostRef = useRef(isHost);
  const roomVerifiedRef = useRef(false);
  const roomCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const presenceLeaveTimersRef = useRef(
    new Map<string, ReturnType<typeof setTimeout>>(),
  );
  const [opponentProfileState, setOpponentProfileState] = useState<{
    roomCode: string;
    profile: PlayerProfile | null;
  }>({ roomCode: "", profile: null });
  const localProfileRef = useRef(localProfile);
  const channelSubscribedRef = useRef(false);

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
  const onHostRoleChangeRef = useRef(onHostRoleChange);

  useEffect(() => {
    isHostRef.current = isHost;
  }, [isHost]);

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
    onHostRoleChangeRef.current = onHostRoleChange;
    localProfileRef.current = localProfile;
  });

  useEffect(() => {
    if (!roomCode) {
      joinedRoomCodeRef.current = "";
      joinedAtRef.current = 0;
      roomVerifiedRef.current = false;
      return;
    }

    if (joinedRoomCodeRef.current !== roomCode) {
      joinedRoomCodeRef.current = roomCode;
      joinedAtRef.current = Date.now();
      roomVerifiedRef.current = false;
    }

    const presenceLeaveTimers = presenceLeaveTimersRef.current;
    const shouldVerifyRoom = !isHostRef.current;

    if (!playerIdRef.current) {
      playerIdRef.current =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }

    const myId = playerIdRef.current;
    const joinedAt = joinedAtRef.current;
    let presenceSynced = false;

    const channel = supabase.channel(`battleship-${roomCode}`, {
      config: {
        broadcast: { self: false },
        presence: { key: myId },
      },
    });
    channelRef.current = channel;

    const getPlayers = (): PresencePlayer[] => {
      const playersById = new Map<string, PresencePlayer>();
      for (const [key, presences] of Object.entries(channel.presenceState())) {
        for (const presence of presences) {
          const metadata = presence as Record<string, unknown>;
          const playerId =
            typeof metadata.playerId === "string" ? metadata.playerId : key;
          const metadataJoinedAt =
            typeof metadata.joinedAt === "number"
              ? metadata.joinedAt
              : metadata.joined_at;
          const playerJoinedAt =
            typeof metadataJoinedAt === "number" &&
            Number.isFinite(metadataJoinedAt)
              ? metadataJoinedAt
              : Number.MAX_SAFE_INTEGER;
          const current = playersById.get(playerId);
          if (!current || playerJoinedAt < current.joinedAt) {
            playersById.set(playerId, {
              playerId,
              joinedAt: playerJoinedAt,
            });
          }
        }
      }

      if (!playersById.has(myId)) {
        playersById.set(myId, { playerId: myId, joinedAt });
      }
      return [...playersById.values()];
    };

    const syncOpponentProfile = () => {
      let nextProfile: PlayerProfile | null = null;
      for (const [key, presences] of Object.entries(channel.presenceState())) {
        for (const presence of presences) {
          const metadata = presence as Record<string, unknown>;
          const playerId =
            typeof metadata.playerId === "string" ? metadata.playerId : key;
          if (playerId !== myId) {
            nextProfile = sanitizeRemoteProfile(metadata.profile);
            if (nextProfile) break;
          }
        }
        if (nextProfile) break;
      }
      setOpponentProfileState({ roomCode, profile: nextProfile });
    };

    const hasOtherPlayer = () =>
      Object.entries(channel.presenceState()).some(([key, presences]) =>
        presences.some((presence) => {
          const metadata = presence as Record<string, unknown>;
          const playerId =
            typeof metadata.playerId === "string" ? metadata.playerId : key;
          return playerId !== myId;
        }),
      );

    const clearRoomCheckTimer = () => {
      if (roomCheckTimerRef.current) {
        clearTimeout(roomCheckTimerRef.current);
        roomCheckTimerRef.current = null;
      }
    };

    const verifyRoom = () => {
      if (roomVerifiedRef.current) return;
      roomVerifiedRef.current = true;
      clearRoomCheckTimer();
    };

    const trackPresence = (host: boolean) => {
      const profile = localProfileRef.current;
      return channel.track({
        playerId: myId,
        joinedAt,
        isHost: host,
        joined_at: joinedAt,
        is_host: host,
        profile: toPresenceProfile(profile),
      });
    };

    const reconcileHost = () => {
      if (!presenceSynced) return;
      const players = getPlayers();
      players.sort((left, right) => {
        if (left.joinedAt !== right.joinedAt) {
          return left.joinedAt - right.joinedAt;
        }
        return left.playerId < right.playerId
          ? -1
          : left.playerId > right.playerId
            ? 1
            : 0;
      });
      const electedHost = players[0]?.playerId === myId;
      if (electedHost === isHostRef.current) return;

      if (onHostRoleChangeRef.current?.(electedHost) === false) return;
      isHostRef.current = electedHost;
      void trackPresence(electedHost);
    };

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
          if (hasOtherPlayer()) verifyRoom();
          reconcileHost();
          syncOpponentProfile();
          onOpponentJoinedRef.current();
        }
      })
      .on("presence", { event: "leave" }, ({ key, leftPresences }) => {
        if (key && key !== myId) {
          const wasHost = leftPresences.some(
            (presence) =>
              ("isHost" in presence && presence.isHost === true) ||
              ("is_host" in presence && presence.is_host === true),
          );
          const previousTimer = presenceLeaveTimers.get(key);
          if (previousTimer) clearTimeout(previousTimer);
          const timer = setTimeout(() => {
            presenceLeaveTimers.delete(key);
            const stillPresent = Object.entries(channel.presenceState()).some(
              ([presenceKey, presences]) =>
                presenceKey === key && presences.length > 0,
            );
            if (!stillPresent) {
              reconcileHost();
              syncOpponentProfile();
              onOpponentLeftRef.current?.(wasHost);
            }
          }, 400);
          presenceLeaveTimers.set(key, timer);
        }
      })
      .on("presence", { event: "sync" }, () => {
        presenceSynced = true;
        if (hasOtherPlayer()) {
          verifyRoom();
          onOpponentJoinedRef.current();
        }
        syncOpponentProfile();
        reconcileHost();
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED" && channelRef.current === channel) {
          channelSubscribedRef.current = true;
          await trackPresence(isHostRef.current);
          if (channelRef.current !== channel) return;
          channel.send({
            type: "broadcast",
            event: "join",
            payload: {},
          });

          if (shouldVerifyRoom && !roomVerifiedRef.current) {
            if (hasOtherPlayer()) {
              verifyRoom();
            } else if (!roomCheckTimerRef.current) {
              roomCheckTimerRef.current = setTimeout(() => {
                roomCheckTimerRef.current = null;
                if (roomVerifiedRef.current) return;
                if (hasOtherPlayer()) {
                  verifyRoom();
                  return;
                }
                roomVerifiedRef.current = true;
                onRoomNotFoundRef.current?.();
              }, 2500);
            }
          }
          reconcileHost();
        }
      });

    return () => {
      clearRoomCheckTimer();
      presenceLeaveTimers.forEach(clearTimeout);
      presenceLeaveTimers.clear();
      channelSubscribedRef.current = false;
      if (channelRef.current === channel) {
        channelRef.current = null;
      }
      supabase.removeChannel(channel);
    };
  }, [roomCode]);

  useEffect(() => {
    const channel = channelRef.current;
    if (
      !roomCode ||
      !allowProfileUpdate ||
      !channel ||
      !channelSubscribedRef.current
    ) {
      return;
    }
    void channel.track({
      playerId: playerIdRef.current,
      joinedAt: joinedAtRef.current,
      isHost: isHostRef.current,
      joined_at: joinedAtRef.current,
      is_host: isHostRef.current,
      profile: toPresenceProfile(localProfile),
    });
  }, [allowProfileUpdate, localProfile, roomCode]);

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
    opponentProfile:
      opponentProfileState.roomCode === roomCode
        ? opponentProfileState.profile
        : null,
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
