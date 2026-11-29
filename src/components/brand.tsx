import Image from "next/image";

import logo from "@/assets/rnest-logo.png";
import { cn } from "@/lib/utils";

/** Emblem roda gigi RnEST (dari modul praktikum resmi lab). */
export function BrandMark({ className }: { className?: string }) {
  return <Image src={logo} alt="" width={32} height={32} priority className={cn("size-8", className)} />;
}

export function BrandName({ className }: { className?: string }) {
  return (
    <span className={cn("flex flex-col leading-tight", className)}>
      <span className="text-[15px] font-semibold tracking-tight">RnEST</span>
      <span className="text-muted-foreground text-xs">Portal Praktikum</span>
    </span>
  );
}
