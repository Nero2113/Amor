"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/components/ui/cn";
import { cropBox, type Crop } from "@/lib/photos/crop";

/**
 * A photo filling its box (the parent must be positioned and sized), showing the part the
 * member chose. Works in any box shape: polaroid, Discover card, round chat avatar.
 */
export function CroppedPhoto({
  src,
  alt,
  width,
  height,
  crop,
  aspectHint = 4 / 5,
  className,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  crop: Crop;
  /** The box's width ÷ height before it is measured (avoids a jump on first paint). */
  aspectHint?: number;
  className?: string;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [boxAspect, setBoxAspect] = useState(aspectHint);
  useLayoutEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) return;
    const measure = () => box.clientHeight && setBoxAspect(box.clientWidth / box.clientHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);
  const b = cropBox({ crop, imageAspect: width / height, boxAspect });
  return (
    // eslint-disable-next-line @next/next/no-img-element -- private, short-lived Storage links
    <img
      ref={ref}
      src={src}
      alt={alt}
      draggable={false}
      className={cn("absolute max-w-none select-none", className)}
      style={{ width: `${b.width}%`, height: `${b.height}%`, left: `${b.left}%`, top: `${b.top}%` }}
    />
  );
}
