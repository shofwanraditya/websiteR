import "server-only";

/**
 * Abstraksi penyimpanan objek. Driver lokal dipakai di dev; driver lain
 * (S3/MinIO) bisa ditambahkan tanpa mengubah pemanggil.
 */
export interface StorageDriver {
  /** Simpan bytes, kembalikan storage key acak yang dibuat driver. */
  put(data: Uint8Array): Promise<{ key: string }>;
  /** Stream isi objek. Lempar StorageNotFoundError bila tidak ada. */
  getStream(key: string): Promise<{ stream: ReadableStream<Uint8Array>; size: number }>;
  /** Hapus objek; tidak error bila sudah tidak ada. */
  delete(key: string): Promise<void>;
}

export class StorageNotFoundError extends Error {
  constructor(key: string) {
    super(`Objek tidak ditemukan: ${key}`);
    this.name = "StorageNotFoundError";
  }
}
