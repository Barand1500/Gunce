"use client";

import { AnimatePresence, motion } from "motion/react";
import { Crown, Hand, Mic, MicOff, MoreHorizontal, SendHorizontal, UserMinus, Video, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { getEngine } from "../engine";
import { useIsHost, useMeetStore } from "../store";

export function SidePanel() {
  const panel = useMeetStore((s) => s.panel);
  const count = useMeetStore((s) => s.room?.participants.length ?? 0);
  const unread = useMeetStore((s) => s.chatUnread);
  const close = () => useMeetStore.setState({ panel: null });

  return (
    <AnimatePresence>
      {panel && (
        <>
          {/* Mobilde arka perde */}
          <motion.button
            aria-label="Paneli kapat"
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          />
          <motion.aside
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="fixed inset-x-2 bottom-2 z-50 flex h-[70dvh] flex-col overflow-hidden rounded-[1.6rem] bg-[#1b1310]/95 text-[var(--meet-ink)] shadow-2xl ring-1 ring-[var(--meet-line)] backdrop-blur-xl lg:static lg:inset-auto lg:z-auto lg:h-auto lg:w-[22rem] lg:shrink-0"
          >
            <div className="flex items-center gap-1 border-b border-[var(--meet-line)] p-2">
              {(
                [
                  ["people", `Katılımcılar · ${count}`],
                  ["chat", "Sohbet"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => useMeetStore.setState({ panel: id, ...(id === "chat" && { chatUnread: 0 }) })}
                  className={cn("relative h-9 flex-1 rounded-full text-sm font-medium transition-colors", panel === id ? "text-[#2a1408]" : "text-[var(--meet-muted)] hover:text-[var(--meet-ink)]")}
                >
                  {panel === id && <motion.span layoutId="meet-tab" className="absolute inset-0 rounded-full bg-[var(--meet-speak)]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                  <span className="relative">
                    {label}
                    {id === "chat" && unread > 0 && panel !== "chat" && <span className="ml-1.5 rounded-full bg-[var(--meet-danger)] px-1.5 text-[10px] text-white">{unread}</span>}
                  </span>
                </button>
              ))}
              <button onClick={close} aria-label="Kapat" className="grid size-9 place-items-center rounded-full text-[var(--meet-muted)] hover:bg-white/10 hover:text-[var(--meet-ink)]">
                <X className="size-4" />
              </button>
            </div>
            {panel === "people" ? <People /> : <Chat />}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function People() {
  const room = useMeetStore((s) => s.room);
  const mySid = useMeetStore((s) => s.sid);
  const isHost = useIsHost();
  const [menu, setMenu] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!room) return null;
  const list = [...room.participants].sort((a, b) => Number(b.hand) - Number(a.hand) || a.joinedAt - b.joinedAt);

  return (
    <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
      {list.map((p) => {
        const me = p.sid === mySid;
        return (
          <div key={p.sid} className="relative flex items-center gap-3 rounded-2xl px-2.5 py-2 hover:bg-white/5">
            <Avatar name={p.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                {p.name}
                {me && <span className="text-xs text-[var(--meet-muted)]">(sen)</span>}
                {p.sid === room.hostSid && <Crown className="size-3.5 text-[var(--meet-speak)]" />}
              </p>
              <p className="text-xs text-[var(--meet-muted)]">{p.sid === room.hostSid ? "Yönetici" : p.sharing ? "Ekran paylaşıyor" : "Katılımcı"}</p>
            </div>
            {p.hand && <Hand className="size-4 text-[var(--meet-speak)]" />}
            {p.camera && <Video className="size-4 text-[var(--meet-muted)]" />}
            {p.muted ? <MicOff className="size-4 text-[var(--meet-danger)]" /> : <Mic className="size-4 text-[var(--meet-muted)]" />}
            {isHost && !me && (
              <button onClick={() => setMenu(menu === p.sid ? null : p.sid)} aria-label={`${p.name} için işlemler`} className="grid size-8 place-items-center rounded-full hover:bg-white/10">
                <MoreHorizontal className="size-4" />
              </button>
            )}
            <AnimatePresence>
              {menu === p.sid && (
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  className="absolute top-12 right-2 z-10 w-52 overflow-hidden rounded-2xl bg-[#2a1d17] p-1 text-sm shadow-2xl ring-1 ring-[var(--meet-line)]"
                >
                  <MenuItem
                    icon={MicOff}
                    label="Mikrofonunu kapat"
                    disabled={p.muted}
                    onClick={() => {
                      void getEngine().host("mute", p.sid);
                      setMenu(null);
                    }}
                  />
                  <MenuItem
                    icon={Crown}
                    label="Yönetici yap"
                    onClick={() => {
                      void getEngine().host("transfer", p.sid);
                      setMenu(null);
                    }}
                  />
                  {confirm === p.sid ? (
                    <MenuItem
                      icon={UserMinus}
                      label="Evet, çıkar"
                      danger
                      onClick={() => {
                        void getEngine().host("kick", p.sid);
                        setMenu(null);
                        setConfirm(null);
                      }}
                    />
                  ) : (
                    <MenuItem icon={UserMinus} label="Odadan çıkar" danger onClick={() => setConfirm(p.sid)} />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

export function MenuItem({ icon: Icon, label, onClick, danger, disabled, hint }: { icon: React.ElementType; label: string; onClick: () => void; danger?: boolean; disabled?: boolean; hint?: string }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors disabled:opacity-40",
        danger ? "text-[#ff8f8f] hover:bg-[var(--meet-danger)]/15" : "text-[var(--meet-ink)] hover:bg-white/8",
      )}
    >
      <Icon className="size-4 shrink-0" />
      <span className="flex-1">{label}</span>
      {hint && <span className="text-[11px] text-[var(--meet-muted)]">{hint}</span>}
    </button>
  );
}

function Chat() {
  const chat = useMeetStore((s) => s.chat);
  const mySid = useMeetStore((s) => s.sid);
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [chat.length]);

  const send = () => {
    const t = text.trim();
    if (!t) return;
    getEngine().sendChat(t);
    setText("");
  };

  return (
    <>
      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {chat.length === 0 && <p className="mt-10 text-center text-sm text-[var(--meet-muted)]">Toplantı sohbeti burada. Bağlantı, not, soru… 💬</p>}
        {chat.map((m, i) => {
          const me = m.sid === mySid;
          const showName = !me && chat[i - 1]?.sid !== m.sid;
          return (
            <div key={m.id} className={cn("flex gap-2", me && "flex-row-reverse")}>
              {!me && <div className="w-7 shrink-0">{showName && <Avatar name={m.name} size="xs" className="size-7" />}</div>}
              <div className={cn("max-w-[80%]", me && "text-right")}>
                {showName && <p className="mb-0.5 text-[11px] font-medium text-[var(--meet-muted)]">{m.name.split(" ")[0]}</p>}
                <p className={cn("inline-block rounded-2xl px-3 py-1.5 text-sm break-words", me ? "rounded-br-md bg-[var(--meet-speak)] text-[#2a1408]" : "rounded-bl-md bg-white/8")}>{m.text}</p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-2 border-t border-[var(--meet-line)] p-2.5">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Herkese yaz…"
          className="h-10 min-w-0 flex-1 rounded-full bg-white/8 px-4 text-sm text-[var(--meet-ink)] outline-none placeholder:text-[var(--meet-muted)] focus:ring-2 focus:ring-[var(--meet-speak)]/50"
        />
        <button onClick={send} disabled={!text.trim()} aria-label="Gönder" className="grid size-10 place-items-center rounded-full bg-[var(--meet-speak)] text-[#2a1408] disabled:opacity-40">
          <SendHorizontal className="size-4" />
        </button>
      </div>
    </>
  );
}
