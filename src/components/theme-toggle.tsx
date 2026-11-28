"use client";

import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";

const ORDER = ["system", "light", "dark"] as const;
const LABEL: Record<(typeof ORDER)[number], string> = {
  system: "Tema: ikuti sistem",
  light: "Tema: terang",
  dark: "Tema: gelap",
};

const subscribe = () => () => {};

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  // Hindari mismatch hidrasi: tema baru diketahui di klien.
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const current = (mounted ? (theme ?? "system") : "system") as (typeof ORDER)[number];
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
  const Icon = current === "light" ? SunIcon : current === "dark" ? MoonIcon : MonitorIcon;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={() => setTheme(next)}
      aria-label={`${LABEL[current]}. Klik untuk ganti.`}
      title={LABEL[current]}
    >
      <Icon />
    </Button>
  );
}
