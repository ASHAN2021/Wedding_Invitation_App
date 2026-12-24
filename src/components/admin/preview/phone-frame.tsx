import { cn } from "@/lib/utils";

export const PHONE_WIDTH = 390;
export const PHONE_HEIGHT = 780;

/**
 * A phone-shaped frame around a same-origin iframe of the invitation preview. `scale` shrinks
 * the whole phone (the page inside still lays out at phone width).
 */
export function PhoneFrame({
  src,
  title,
  scale = 1,
  className,
}: {
  src: string;
  title: string;
  scale?: number;
  className?: string;
}) {
  return (
    <div
      className={cn("relative max-w-full shrink-0", className)}
      style={{ width: PHONE_WIDTH * scale, height: PHONE_HEIGHT * scale }}
    >
      <div
        className="absolute top-0 left-0 overflow-hidden rounded-[2.75rem] border-[10px] border-neutral-900 bg-neutral-900 shadow-xl dark:border-neutral-700"
        style={{
          width: PHONE_WIDTH,
          height: PHONE_HEIGHT,
          transform: scale === 1 ? undefined : `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        <iframe src={src} title={title} className="size-full rounded-[2rem] bg-white" />
      </div>
    </div>
  );
}
