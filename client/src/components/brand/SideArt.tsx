import Image from "next/image";
import { GiftBoats } from "./GiftBoats";
import { Kayaks } from "./Kayaks";

/** Painted scenes: a day and a night wash, plus the moving parts drawn over them. */
const SCENES = {
  lake: { day: "/art/water.webp", night: "/art/water-night.webp", Moving: Kayaks },
  gift: { day: "/art/gift-pond.webp", night: "/art/gift-pond-night.webp", Moving: GiftBoats },
} as const;
export type Scene = keyof typeof SCENES;

/** Decorative artwork. The parent layout supplies the panel dimensions. */
export function SideArt({
  src,
  className,
  sizes,
  scene = "lake",
}: {
  src?: string;
  className: string;
  sizes: string;
  scene?: Scene;
}) {
  const { day, night, Moving } = SCENES[scene];
  return (
    <div aria-hidden="true" className={`relative overflow-hidden ${className}`}>
      {src ? (
        <Image src={src} alt="" fill sizes={sizes} className="object-cover" />
      ) : (
        <>
          <Image
            src={day}
            alt=""
            fill
            sizes={sizes}
            className="object-cover dark:hidden"
          />
          <Image
            src={night}
            alt=""
            fill
            sizes={sizes}
            className="hidden object-cover dark:block"
          />
          <Moving />
        </>
      )}
    </div>
  );
}
