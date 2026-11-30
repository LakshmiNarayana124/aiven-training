import Link from "next/link";
import { CalendarClock } from "lucide-react";

export function BrandLogo({
  href = "/",
  size = "md",
}: {
  href?: string;
  size?: "sm" | "md";
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-zinc-950 hover:opacity-90 transition-opacity"
    >
      <span
        className={`inline-flex items-center justify-center rounded-lg bg-zinc-950 text-white ${
          size === "sm" ? "h-7 w-7" : "h-8 w-8"
        }`}
      >
        <CalendarClock className={size === "sm" ? "h-4 w-4" : "h-4.5 w-4.5"} />
      </span>
      <span className={size === "sm" ? "text-base" : "text-lg"}>Schedula</span>
    </Link>
  );
}
