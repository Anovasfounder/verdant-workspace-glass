import useEmblaCarousel from "embla-carousel-react";
import { motion } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import {
  ChevronLeft,
  ChevronRight,
  GalleryHorizontalEnd,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PDoc, PTemplate } from "@/data/pipeline";
import { docTemplates } from "@/data/tools";
import { Paper } from "./DocPaper";

export function TemplateGallery({
  draft,
  studio,
  onApply,
}: {
  draft: PDoc;
  studio: string;
  onApply: (template: PTemplate) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="capsule flex items-center gap-2 px-3 py-2 text-sm font-medium"
        onClick={() => setOpen(true)}
      >
        <GalleryHorizontalEnd size={16} />
        Compare styles
      </button>
      {open && (
        <StyleSheet
          draft={draft}
          studio={studio}
          onClose={() => setOpen(false)}
          onApply={onApply}
        />
      )}
    </>
  );
}

function StyleSheet({
  draft,
  studio,
  onClose,
  onApply,
}: {
  draft: PDoc;
  studio: string;
  onClose: () => void;
  onApply: (template: PTemplate) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const startIndex = Math.max(
    0,
    docTemplates.findIndex((t) => t.id === draft.template),
  );
  const [index, setIndex] = useState(startIndex);
  const [viewport, api] = useEmblaCarousel({
    startIndex,
    containScroll: false,
    duration: reduced ? 0 : 24,
  });
  const selected = docTemplates[index]!;
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (!api) return;
    const sync = () => setIndex(api.selectedScrollSnap());
    api.on("select", sync);
    return () => {
      api.off("select", sync);
    };
  }, [api]);

  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      aria-label="Compare document styles"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
        if (e.key === "ArrowLeft") api?.scrollPrev();
        if (e.key === "ArrowRight") api?.scrollNext();
      }}
      className="fixed inset-0 mx-auto mt-auto mb-0 w-full max-w-[520px] max-h-dvh overflow-y-auto overscroll-contain bg-transparent text-foreground backdrop:bg-black/40 backdrop:backdrop-blur-sm sm:my-auto"
    >
      <motion.div
        initial={reduced ? false : { y: "100%", opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 310, damping: 30 }}
        className="menu-glass form-glass overflow-hidden rounded-t-[28px] pt-2 pb-[max(20px,env(safe-area-inset-bottom))] sm:rounded-b-[28px]"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-foreground/20" />
        <header className="flex items-center justify-between px-5">
          <span className="truncate text-sm font-medium">{draft.title}</span>
          <button
            type="button"
            aria-label="Close styles"
            className="capsule grid size-9 shrink-0 place-items-center"
            onClick={onClose}
          >
            <X size={17} />
          </button>
        </header>
        <div className="my-3 text-center" aria-live="polite">
          <h2 className="type-headline">{selected.name}</h2>
          <p className="type-footnote text-muted-foreground">{selected.note}</p>
        </div>
        <div ref={viewport} className="overflow-hidden">
          <div className="flex touch-pan-y select-none py-3">
            {docTemplates.map((t, i) => (
              <div
                key={t.id}
                className="min-w-0 flex-[0_0_76%] px-2"
                aria-hidden
              >
                <div
                  inert
                  className={`pointer-events-none h-[clamp(140px,46dvh,440px)] overflow-hidden rounded-xl bg-white shadow-lg motion-safe:transition-transform ${i === index ? "" : "scale-90 opacity-60"}`}
                >
                  <div className="w-[166.667%] origin-top-left scale-[0.6]">
                    <Paper
                      d={{ ...draft, template: t.id }}
                      studio={studio}
                      editing={false}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="my-2 flex items-center justify-center gap-1">
          <button
            type="button"
            aria-label="Previous style"
            className="grid size-10 place-items-center disabled:opacity-30"
            disabled={!index}
            onClick={() => api?.scrollPrev()}
          >
            <ChevronLeft size={18} />
          </button>
          {docTemplates.map((t, i) => (
            <button
              type="button"
              key={t.id}
              aria-label={t.name}
              aria-current={i === index}
              className="grid h-10 w-7 place-items-center"
              onClick={() => api?.scrollTo(i)}
            >
              <span
                className={`h-2 rounded-full motion-safe:transition-all ${i === index ? "w-5 bg-foreground" : "w-2 bg-foreground/25"}`}
              />
            </button>
          ))}
          <button
            type="button"
            aria-label="Next style"
            className="grid size-10 place-items-center disabled:opacity-30"
            disabled={index === docTemplates.length - 1}
            onClick={() => api?.scrollNext()}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <button
          type="button"
          className="mx-auto block min-h-11 w-[76%] rounded-full bg-ink font-semibold text-ink-foreground"
          onClick={() => {
            if (selected.id !== draft.template) onApply(selected.id);
            onClose();
          }}
        >
          Use {selected.name}
        </button>
      </motion.div>
    </dialog>
  );
}
