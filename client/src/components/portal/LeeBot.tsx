"use client";

import type { Rive } from "@rive-app/webgl2";
import { useReducedMotion } from "framer-motion";
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { Lee, type LeeMood } from "@/components/brand/Brand";

export type LeeBotHandle = { spin: () => void };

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
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  const [bot, setBot] = useState<Rive | null>(null);

  useEffect(() => {
    const surface = canvas.current;
    if (!surface || reduce || !window.WebGL2RenderingContext) return;
    let disposed = false;
    let player: Rive | undefined;
    // Supersample the small face so its eyes stay clear on standard displays.
    const fit = () =>
      player?.resizeDrawingSurfaceToCanvas(
        Math.max(2, window.devicePixelRatio),
      );
    const resize = new ResizeObserver(fit);
    function dispose() {
      if (disposed) return;
      disposed = true;
      resize.disconnect();
      surface?.removeEventListener("webglcontextlost", dispose);
      player?.cleanup();
      player = undefined;
      setBot(null);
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
            fit();
            resize.observe(surface);
            setBot(player);
          },
          onLoadError: dispose,
        });
      })
      .catch(dispose);
    return dispose;
  }, [reduce]);

  useImperativeHandle(
    ref,
    () => ({
      spin: () => bot?.viewModelInstance?.trigger("isSpin")?.trigger(),
    }),
    [bot],
  );

  useEffect(() => {
    const vm = bot?.viewModelInstance;
    if (!vm) return;
    const working = mood === "searching" || mood === "thinking";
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
  }, [bot, mood, deep]);

  return (
    <span
      aria-hidden
      className="pointer-events-none relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      {!bot && <Lee mood={mood} size={size * 0.78} still={!!reduce} />}
      <canvas
        ref={canvas}
        className="absolute size-[135%] max-w-none"
        style={{ opacity: bot ? 1 : 0 }}
      />
    </span>
  );
}
