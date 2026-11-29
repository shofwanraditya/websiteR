import "server-only";

import { createHash } from "node:crypto";

import { MATERIAL_MAX_BYTES, isPdfMagic, sanitizeFileName } from "@/lib/validation/file";
import { getStorage } from "@/server/storage";

import { ServiceError } from "./errors";

export type StoredBlob = {
  storageKey: string;
  originalName: string;
  mime: string;
  sizeBytes: number;
  sha256: string;
};

/**
 * Validasi & simpan PDF materi ke storage. Baris tabel `files` dibuat oleh
 * pemanggil di dalam transaksi; bila transaksi gagal pemanggil wajib
 * memanggil discardBlob().
 */
export async function storeMaterialPdf(file: File): Promise<StoredBlob> {
  if (file.size === 0) {
    throw new ServiceError("VALIDATION", "File materi kosong", { material: ["File kosong"] });
  }
  if (file.size > MATERIAL_MAX_BYTES) {
    throw new ServiceError("VALIDATION", "File materi terlalu besar", {
      material: ["Ukuran maksimal 20 MB"],
    });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isPdfMagic(bytes)) {
    throw new ServiceError("VALIDATION", "File bukan PDF", {
      material: ["File harus berupa PDF yang valid"],
    });
  }
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const { key } = await getStorage().put(bytes);
  let originalName = sanitizeFileName(file.name, "materi.pdf");
  if (!originalName.toLowerCase().endsWith(".pdf")) originalName = `${originalName}.pdf`.slice(-255);
  return {
    storageKey: key,
    originalName,
    mime: "application/pdf",
    sizeBytes: bytes.byteLength,
    sha256,
  };
}

/**
 * Validasi & simpan PDF Tugas Awal. Magic bytes `%PDF-` diperiksa (ekstensi /
 * MIME dari klien tidak dipercaya).
 */
export async function storeTaPdf(file: File, maxMb: number): Promise<StoredBlob> {
  const field = (msg: string) => new ServiceError("VALIDATION", msg, { file: [msg] });
  if (file.size === 0) throw field("File kosong.");
  if (file.size > maxMb * 1024 * 1024) throw field(`Ukuran file melebihi batas ${maxMb} MB.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength > maxMb * 1024 * 1024) throw field(`Ukuran file melebihi batas ${maxMb} MB.`);
  if (!isPdfMagic(bytes)) throw field("File harus berupa PDF yang valid.");
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const { key } = await getStorage().put(bytes);
  let originalName = sanitizeFileName(file.name, "tugas-awal.pdf");
  if (!originalName.toLowerCase().endsWith(".pdf")) originalName = `${originalName}.pdf`.slice(-255);
  return { storageKey: key, originalName, mime: "application/pdf", sizeBytes: bytes.byteLength, sha256 };
}

export async function discardBlob(storageKey: string): Promise<void> {
  try {
    await getStorage().delete(storageKey);
  } catch (err) {
    console.error("[storage] gagal menghapus objek", storageKey, err);
  }
}
