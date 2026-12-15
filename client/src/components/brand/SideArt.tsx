import Image from "next/image";
import { Kayaks } from "./Kayaks";

/** Decorative artwork. The parent layout supplies the panel dimensions. */
export function SideArt({
  src = "/art/water.webp",
  className,
  sizes,
}: {
  src?: string;
  className: string;
  sizes: string;
}) {
  return (
    <div aria-hidden="true" className={`relative overflow-hidden ${className}`}>
      <Image src={src} alt="" fill sizes={sizes} className="object-cover" />
      {src === "/art/water.webp" && <Kayaks />}
    </div>
  );
}
