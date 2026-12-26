import Image from "next/image";
import Link from "next/link";
import { cn } from "@/utils/cn";

export default function BrandLogo({ className, onClick, preload = false }) {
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
      <span className="relative flex size-10 shrink-0 overflow-hidden rounded-xl bg-[#011fd7] shadow-sm ring-1 ring-blue/15 transition-transform duration-200 ease-out group-hover:scale-105">
        <Image
          src="/images/klLogo.jpeg"
          alt=""
          width={1254}
          height={1254}
          preload={preload}
          sizes="40px"
          className="h-full w-full scale-[1.35] object-cover"
        />
      </span>
      <span className="text-lg font-bold tracking-tight text-midnight">
        Khelo<span className="text-blue">League</span>
      </span>
    </Link>
  );
}
