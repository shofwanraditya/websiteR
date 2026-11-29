"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/** Tema terang adalah bawaan; mode gelap hanya lewat tombol di header. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      themes={["light", "dark"]}
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
