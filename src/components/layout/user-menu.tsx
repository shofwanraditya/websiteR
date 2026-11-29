"use client";

import { ChevronDownIcon, LogOutIcon } from "lucide-react";

import { logoutAction } from "@/actions/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function UserMenu({
  name,
  identifier,
  roleLabel,
}: {
  name: string;
  identifier: string;
  roleLabel: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="hover:bg-muted flex h-9 items-center gap-1.5 rounded-md px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
        <span className="max-w-[180px] truncate font-medium">{name}</span>
        <ChevronDownIcon className="text-muted-foreground size-4" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="space-y-0.5 px-2 py-1.5">
          <div className="text-foreground truncate text-sm font-medium">{name}</div>
          <div className="text-muted-foreground font-mono text-xs">{identifier}</div>
          <div className="text-muted-foreground text-xs">{roleLabel}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <form action={logoutAction}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full">
              <LogOutIcon /> Keluar
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
