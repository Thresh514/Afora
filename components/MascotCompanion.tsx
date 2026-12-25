"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useUser } from "@/lib/auth-client";
import { getMascot, saveMascot, unlockMascot } from "@/actions/mascot";
import {
  accessories,
  expressions,
  mascotImage,
  type MascotConfig,
  type Accessory,
} from "@/lib/mascot";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useWorkspacePreferences } from "./providers/WorkspacePreferencesProvider";
import { useAnimations } from "./providers/AnimationContext";
import { workspaceQueryKey } from "@/lib/workspace-query-client";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import Link from "next/link";

function useMascot() {
  const { user, refreshProfile } = useUser();
  const client = useQueryClient();
  const key = workspaceQueryKey(user?.id || user?.email || "", "mascot");
  const query = useQuery({
    queryKey: key,
    queryFn: () => getMascot(),
    enabled: Boolean(user?.id),
    refetchInterval: 30000,
  });
  const [busy, setBusy] = useState(false);
  async function save(config: MascotConfig) {
    setBusy(true);
    try {
      client.setQueryData(key, await saveMascot(config));
      await refreshProfile();
      void client.invalidateQueries({ queryKey: ["workspace", user?.id || user?.email] });
      toast.success("Avatar saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save avatar");
    } finally {
      setBusy(false);
    }
  }
  async function unlock(item: Accessory) {
    setBusy(true);
    try {
      client.setQueryData(key, await unlockMascot(item));
      toast.success("Accessory unlocked!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not unlock accessory");
    } finally {
      setBusy(false);
    }
  }
  return { ...query, busy, save, unlock };
}

export function MascotSettings() {
  const { data, isError, busy, save, unlock } = useMascot();
  const [draft, setDraft] = useState<MascotConfig | null>(null);
  if (!data)
    return (
      <p className="text-sm text-muted-foreground">
        {isError ? "Unable to load avatar." : "Loading avatar…"}
      </p>
    );
  const config = draft || data;
  function equip(item: Accessory) {
    setDraft({
      ...config,
      equipped: config.equipped.includes(item)
        ? config.equipped.filter((a) => a !== item)
        : [...config.equipped.filter((a) => accessories[a].slot !== accessories[item].slot), item],
    });
  }
  return (
    <section className="rounded-xl border bg-card p-5 sm:p-6">
      <h2 className="text-xl font-semibold">My avatar</h2>
      <div className="mt-6 grid gap-7 md:grid-cols-[200px_1fr]">
        <div className="flex flex-col items-center gap-4">
          <img src={mascotImage(config)} alt="Avatar preview" className="size-44" />
          <div className="rounded-full bg-muted px-4 py-2 text-sm font-medium">
            {data.points} reward points
          </div>
          <Button className="w-full" disabled={busy} onClick={() => void save(config)}>
            Save avatar
          </Button>
        </div>
        <div className="space-y-6">
          <div>
            <h3 className="mb-3 font-medium">Expressions</h3>
            <div className="grid grid-cols-3 gap-2">
              {expressions.map((expression) => (
                <button
                  key={expression}
                  type="button"
                  aria-pressed={config.expression === expression}
                  onClick={() => setDraft({ ...config, expression })}
                  className={`rounded-xl border p-2 text-sm capitalize ${config.expression === expression ? "border-brand bg-brand/10" : "border-border"}`}
                >
                  <img
                    src={mascotImage({ expression, equipped: [] })}
                    alt=""
                    className="mx-auto size-16 sm:size-20"
                  />
                  {expression}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3 className="mb-3 font-medium">Accessories</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {(Object.keys(accessories) as Accessory[]).map((item) => {
                const owned = data.owned.includes(item);
                const selected = config.equipped.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    disabled={busy || (!owned && data.points < accessories[item].cost)}
                    aria-pressed={selected}
                    onClick={() => (owned ? equip(item) : void unlock(item))}
                    className={`rounded-xl border p-2 text-xs disabled:opacity-60 ${selected ? "border-brand bg-brand/10" : "border-border"}`}
                  >
                    <img
                      src={mascotImage({ expression: "happy", equipped: [item] })}
                      alt=""
                      className="mx-auto size-14"
                    />
                    <span className="block font-medium">{accessories[item].name}</span>
                    <span className="text-muted-foreground">
                      {selected ? "Equipped" : owned ? "Owned" : `${accessories[item].cost} pts`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <label className="flex items-center justify-between gap-3 border-t pt-4 text-sm">
            Use as my profile avatar{" "}
            <Switch
              checked={config.publicAvatar}
              onCheckedChange={(publicAvatar) => setDraft({ ...config, publicAvatar })}
            />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            Show floating companion{" "}
            <Switch
              checked={config.visible}
              onCheckedChange={(visible) => setDraft({ ...config, visible })}
            />
          </label>
        </div>
      </div>
    </section>
  );
}

type CompanionPosition = { x: number; y: number };

function clampPosition(position: CompanionPosition, element: HTMLElement): CompanionPosition {
  const margin = 8;
  return {
    x: Math.max(margin, Math.min(position.x, window.innerWidth - element.offsetWidth - margin)),
    y: Math.max(margin, Math.min(position.y, window.innerHeight - element.offsetHeight - margin)),
  };
}

export default function MascotCompanion() {
  const { data, busy, save } = useMascot();
  const { preferences } = useWorkspacePreferences();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<CompanionPosition | null>(null);
  const [dragging, setDragging] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dragStart = useRef<{
    pointerId: number;
    pointer: CompanionPosition;
    origin: CompanionPosition;
  } | null>(null);
  const suppressClick = useRef(false);
  const { animationsEnabled } = useAnimations();
  const reduced = useReducedMotion();
  const previous = useRef<number | undefined>(undefined);
  const [celebrating, setCelebrating] = useState(false);
  const points = data?.points;
  useEffect(() => {
    if (
      points !== undefined &&
      previous.current !== undefined &&
      points > previous.current &&
      animationsEnabled &&
      !reduced
    ) {
      setCelebrating(true);
      const timer = window.setTimeout(() => setCelebrating(false), 650);
      previous.current = points;
      return () => {
        window.clearTimeout(timer);
        setCelebrating(false);
      };
    }
    previous.current = points;
  }, [points, animationsEnabled, reduced]);
  useEffect(() => {
    function constrain() {
      const button = buttonRef.current;
      if (button) {
        setPosition((current) => (current ? clampPosition(current, button) : null));
      }
    }
    window.addEventListener("resize", constrain);
    return () => window.removeEventListener("resize", constrain);
  }, [data?.visible]);

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    suppressClick.current = false;
    dragStart.current = {
      pointerId: event.pointerId,
      pointer: { x: event.clientX, y: event.clientY },
      origin: { x: rect.left, y: rect.top },
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const start = dragStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.pointer.x;
    const dy = event.clientY - start.pointer.y;
    if (!suppressClick.current && Math.hypot(dx, dy) < 5) return;
    if (!suppressClick.current) {
      suppressClick.current = true;
      setDragging(true);
      setOpen(false);
    }
    setPosition(
      clampPosition({ x: start.origin.x + dx, y: start.origin.y + dy }, event.currentTarget)
    );
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    if (dragStart.current?.pointerId !== event.pointerId) return;
    dragStart.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  if (!data?.visible) return null;
  return (
    <div
      className="fixed bottom-8 right-8 z-40 sm:bottom-12 sm:right-14"
      style={
        position ? { left: position.x, top: position.y, right: "auto", bottom: "auto" } : undefined
      }
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            ref={buttonRef}
            aria-label="My avatar"
            title="Click to open, drag to move"
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
            onClickCapture={(event) => {
              if (suppressClick.current && event.detail !== 0) {
                suppressClick.current = false;
                event.preventDefault();
                event.stopPropagation();
              }
            }}
            className={`block touch-none select-none rounded-full border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
          >
            <motion.img
              alt=""
              draggable={false}
              className="pointer-events-none size-24 sm:size-28"
              src={mascotImage(data, false)}
              animate={{ y: celebrating ? [0, -9, 0, -5, 0] : 0 }}
              transition={{ duration: celebrating ? 0.6 : 0 }}
            />
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" align="end" className="w-64 space-y-3">
          <div className="flex items-center gap-3">
            <img src={mascotImage(data)} className="size-14" alt="" />
            <div>
              <p className="font-semibold">My avatar</p>
              <p className="text-sm text-muted-foreground">{data.points} reward points</p>
            </div>
          </div>
          <div className="space-y-1 border-t pt-2">
            {preferences.showDailyQuest && (
              <Button variant="ghost" className="w-full justify-start" asChild>
                <Link href="/home#daily-quest" onClick={() => setOpen(false)}>
                  Daily quest
                </Link>
              </Button>
            )}
            <Button variant="ghost" className="w-full justify-start" asChild>
              <Link href="/setting?tab=avatar" onClick={() => setOpen(false)}>
                Customize avatar
              </Link>
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              className="w-full justify-start"
              onClick={() => void save({ ...data, visible: false })}
            >
              Hide companion
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
