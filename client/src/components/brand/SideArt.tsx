import Image from "next/image";

/** Decorative artwork. The parent layout supplies the panel dimensions. */
export function SideArt({
  src = "/art/kayaks.webp",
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
    </div>
  );
}
