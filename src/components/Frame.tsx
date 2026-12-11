import Image from "next/image";
import type { SiteImage } from "@/content/images";
import { isEventUpload } from "@/lib/event-media";
import styles from "./Frame.module.css";

type Props = {
  image: Pick<SiteImage, "src" | "alt">;
  sizes: string;
  /** Width / height of the frame, e.g. "4 / 5". */
  ratio?: string;
  /** Inner drift in percent while the frame crosses the viewport. */
  parallax?: number;
  /** Opens upward when it scrolls into view. */
  wipe?: boolean;
  /** Label shown by the custom cursor while hovering. */
  cursor?: string;
  priority?: boolean;
  className?: string;
  position?: string;
};

/** A photograph in a fixed frame. The image moves inside the frame; the frame stays put. */
export default function Frame({ image, sizes, ratio, parallax, wipe, cursor, priority, className, position }: Props) {
  const pad = parallax ? `${parallax + 2}%` : "0%";
  return (
    <figure
      className={`${styles.frame} ${className ?? ""}`}
      style={ratio ? { aspectRatio: ratio } : undefined}
      data-parallax={parallax || undefined}
      data-wipe={wipe || undefined}
      data-cursor={cursor}
    >
      <div className={styles.inner} data-parallax-inner style={{ top: `-${pad}`, bottom: `-${pad}` }}>
        <Image
          src={image.src}
          alt={image.alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={isEventUpload(image.src)}
          style={{ objectFit: "cover", objectPosition: position ?? "center" }}
        />
      </div>
    </figure>
  );
}
