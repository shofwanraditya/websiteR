import { z } from "zod";

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "NIM atau email wajib diisi")
    .max(255, "Terlalu panjang"),
  password: z
    .string()
    .min(1, "Kata sandi wajib diisi")
    .max(256, "Terlalu panjang"),
});

export type LoginInput = z.infer<typeof loginSchema>;

export type ParsedIdentifier =
  | { kind: "email"; value: string }
  | { kind: "nim"; value: string };

/** Satu kolom menerima NIM atau email institusi. Email dinormalisasi lowercase. */
export function parseIdentifier(raw: string): ParsedIdentifier {
  const value = raw.trim();
  if (value.includes("@")) return { kind: "email", value: value.toLowerCase() };
  return { kind: "nim", value: value.replace(/\s+/g, "") };
}
