import Link from "next/link";
import { Trophy } from "lucide-react";
import { cn } from "@/utils/cn";

export default function BrandLogo({ className, onClick }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      aria-label="Khelo League home"
      className={cn(
        "group inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2",
        className,
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue text-white shadow-sm transition-transform duration-200 ease-out group-hover:scale-105">
        <Trophy className="size-5" aria-hidden="true" />
      </span>
      <span className="text-lg font-bold tracking-tight text-midnight">
        Khelo<span className="text-blue">League</span>
      </span>
    </Link>
  );
}
