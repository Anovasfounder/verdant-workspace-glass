"use client";

import type { Rive } from "@rive-app/webgl2";
import { useIsPresent } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import {
  createContext,
  useContext,
  useCallback,
  useLayoutEffect,
  type ReactNode,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import type { LeeMood } from "@/components/brand/Brand";

export type LeeBotHandle = { spin: () => void };

type Player = { bot: Rive; surface: HTMLCanvasElement };
const PlayerContext = createContext<Player | null>(null);

// Keep one GPU canvas alive across launcher, chat, Deep and phone transitions.
export function LeeBotProvider({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const [active, setActive] = useState<Player | null>(null);
  useEffect(() => {
    if (reduce || !window.WebGL2RenderingContext) return;
    const surface = document.createElement("canvas");
    // Start small while detached. The visible host sets the drawing resolution.
    surface.width = surface.height = 1;
    surface.className = "absolute size-[135%] max-w-none";
    let disposed = false;
    let player: Rive | undefined;
    function dispose() {
      if (disposed) return;
      disposed = true;
      surface.removeEventListener("webglcontextlost", dispose);
      player?.cleanup();
      player = undefined;
      setActive(null);
    }

    surface.addEventListener("webglcontextlost", dispose);
    void import("@rive-app/webgl2")
      .then(({ Rive, RuntimeLoader }) => {
        if (disposed) return;
        RuntimeLoader.setWasmUrl(
          new URL("@rive-app/webgl2/rive.wasm", import.meta.url).href,
        );
        RuntimeLoader.setWasmFallbackUrl(null);
        player = new Rive({
          canvas: surface,
          src: "/brand/bot_inok_demo.riv",
          artboard: "Bot Inok",
          stateMachine: "State Machine 1",
          autoplay: true,
          autoBind: true,
          enableGPUCanvas: true,
          // Request depth and stencil up front, including on Metal without pixel local storage.
          enableInkbleed: true,
          // The parent button handles mouse, touch and keyboard activation once.
          shouldDisableRiveListeners: true,
          onLoad() {
            if (disposed || !player?.viewModelInstance) return;
            setActive({ bot: player, surface });
          },
          onLoadError: dispose,
        });
      })
      .catch(dispose);
    return dispose;
  }, [reduce]);

  return (
    <PlayerContext.Provider value={active}>{children}</PlayerContext.Provider>
  );
}

export function LeeBot({
  mood,
  deep = false,
  size,
  ref,
}: {
  mood: LeeMood;
  deep?: boolean;
  size: number;
  ref?: Ref<LeeBotHandle>;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const active = useContext(PlayerContext);
  const present = useIsPresent();
  const bot = present ? active?.bot : undefined;
  const timer = useRef<number | undefined>(undefined);
  const working = mood === "searching" || mood === "thinking";

  useLayoutEffect(() => {
    if (!active || !present || !host.current) return;
    const { surface, bot } = active;
    host.current.appendChild(surface);
    // Rive sizes the shared canvas on first display, but moving it from the
    // launcher to the larger chat header can leave the old buffer in place.
    // Sample the untransformed box so hover and spin never resize the buffer.
    const observer = new ResizeObserver(([entry]) => {
      if (!entry || surface.parentElement !== host.current) return;
      const width = entry.contentRect.width;
      if (!width) return;
      const pixels = Math.ceil(width * 4);
      if (surface.width === pixels && surface.height === pixels) return;
      surface.width = surface.height = pixels;
      bot.resizeToCanvas();
    });
    observer.observe(surface);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer.current);
      surface.remove();
      bot.stopRendering();
    };
  }, [active, present]);

  // Allow the entrance, blends and spins to finish, then retain the last frame.
  const wake = useCallback(
    (player: Rive) => {
      window.clearTimeout(timer.current);
      player.startRendering();
      if (!working)
        timer.current = window.setTimeout(() => player.stopRendering(), 2800);
    },
    [working],
  );

  useImperativeHandle(ref, () => ({
    spin() {
      if (!bot) return;
      wake(bot);
      bot.viewModelInstance?.trigger("isSpin")?.trigger();
    },
  }));

  useEffect(() => {
    const vm = bot?.viewModelInstance;
    if (!bot || !vm) return;
    wake(bot);
    const state = vm.enum("isState");
    const shape = vm.enum("headShape");
    const color = vm.enum("botColor");
    const glow = vm.boolean("glowSwitch");
    if (state) state.value = working ? "Search" : "Idle";
    if (shape) shape.value = deep ? "Square" : "Circle";
    if (color)
      color.value =
        mood === "oops" ? "Coral" : deep || working ? "Violet" : "Blue";
    if (glow) glow.value = mood !== "snoozing";
    if (mood === "celebrate" || mood === "done")
      vm.trigger("isSpin")?.trigger();
  }, [bot, mood, deep, wake, working]);

  return (
    <span
      aria-hidden
      className="pointer-events-none relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      <span ref={host} className="absolute inset-0 grid place-items-center" />
      {!bot && (
        <span
          className="relative flex size-[62%] items-center justify-center gap-[19%]"
          style={{
            borderRadius: deep ? "29%" : "50%",
            background:
              deep || working
                ? "radial-gradient(#8855ff, #682bfa 55%, #c591ff)"
                : "radial-gradient(#008aff, #0066f7 55%, #00dfff)",
          }}
        >
          <span className="h-[19%] w-[12%] rounded-full bg-white" />
          <span className="h-[19%] w-[12%] rounded-full bg-white" />
          <span className="absolute bottom-[31%] h-[7%] w-[16%] rounded-b-full border-b border-white" />
        </span>
      )}
    </span>
  );
}
