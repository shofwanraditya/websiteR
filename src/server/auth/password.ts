import "server-only";

import { hash, verify } from "@node-rs/argon2";

// Argon2id (algorithm: 2) dengan parameter rekomendasi OWASP:
// m=19 MiB, t=2, p=1.
const ARGON2_OPTIONS = {
  algorithm: 2,
  memoryCost: 19456,
  timeCost: 2,
  outputLen: 32,
  parallelism: 1,
} as const;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    // Hash rusak / format tidak dikenal → anggap tidak cocok.
    return false;
  }
}

// Hash dummy untuk menyamakan waktu respons saat pengguna tidak ditemukan,
// sehingga waktu respons tidak membocorkan keberadaan akun.
let dummyHashPromise: Promise<string> | null = null;
export async function verifyDummyPassword(password: string): Promise<void> {
  dummyHashPromise ??= hashPassword("rnest-dummy-password-for-timing");
  await verifyPassword(await dummyHashPromise, password);
}
