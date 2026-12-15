import Image from "next/image";
import { Kayaks } from "./Kayaks";

/** Decorative artwork. The parent layout supplies the panel dimensions. */
export function SideArt({
  src,
  className,
  sizes,
}: {
  src?: string;
  className: string;
  sizes: string;
}) {
  return (
    <div aria-hidden="true" className={`relative overflow-hidden ${className}`}>
      {src ? (
        <Image src={src} alt="" fill sizes={sizes} className="object-cover" />
      ) : (
        <>
          <Image
            src="/art/water.webp"
            alt=""
            fill
            sizes={sizes}
            className="object-cover dark:hidden"
          />
          <Image
            src="/art/water-night.webp"
            alt=""
            fill
            sizes={sizes}
            className="hidden object-cover dark:block"
          />
          <Kayaks />
        </>
      )}
    </div>
  );
}
