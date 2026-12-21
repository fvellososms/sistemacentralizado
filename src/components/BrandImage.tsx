import Image, { type StaticImageData } from "next/image";

/**
 * The logo of the installation. With the built-in logo it renders exactly as before; with the customer's
 * (a path in /public or an https address) it uses that image at the given size.
 */
export function BrandImage({
  builtIn,
  custom,
  alt,
  className,
  size,
  priority,
}: {
  builtIn: StaticImageData;
  custom: string | null;
  alt: string;
  className?: string;
  size: { width: number; height: number };
  priority?: boolean;
}) {
  if (!custom) return <Image src={builtIn} alt={alt} className={className} priority={priority} />;
  return <Image src={custom} alt={alt} width={size.width} height={size.height} className={className} priority={priority} unoptimized />;
}
