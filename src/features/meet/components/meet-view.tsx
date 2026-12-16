"use client";

import { AnimatePresence } from "motion/react";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { MeetAgenda } from "@/server/repo";
import { useMeetStore } from "../store";
import { Lobby } from "./lobby";
import { Room } from "./room";

const noop = () => () => {};

/** /toplanti: odadaysan tam ekran oda (body'ye taşınır, şablon animasyonundan etkilenmez), değilsen lobi */
export function MeetView({ agenda }: { agenda: MeetAgenda }) {
  const inRoom = useMeetStore((s) => !!s.room);
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  return (
    <>
      <Lobby agenda={agenda} />
      {mounted && createPortal(<AnimatePresence>{inRoom && <Room key="room" />}</AnimatePresence>, document.body)}
    </>
  );
}
