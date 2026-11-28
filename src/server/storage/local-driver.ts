import "server-only";

import { randomBytes } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

import { StorageNotFoundError, type StorageDriver } from "./driver";

const KEY_PATTERN = /^[a-f0-9]{48}$/;

/** Driver disk lokal: ./uploads/<2 char>/<key>. Nama file asli tidak dipakai di disk. */
export class LocalDiskDriver implements StorageDriver {
  private readonly root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  private pathFor(key: string): string {
    if (!KEY_PATTERN.test(key)) throw new StorageNotFoundError(key);
    return path.join(this.root, key.slice(0, 2), key);
  }

  async put(data: Uint8Array): Promise<{ key: string }> {
    const key = randomBytes(24).toString("hex");
    const target = this.pathFor(key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data, { flag: "wx" });
    return { key };
  }

  async getStream(key: string) {
    const target = this.pathFor(key);
    let size: number;
    try {
      size = (await stat(target)).size;
    } catch {
      throw new StorageNotFoundError(key);
    }
    const nodeStream = createReadStream(target);
    const stream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
    return { stream, size };
  }

  async delete(key: string): Promise<void> {
    if (!KEY_PATTERN.test(key)) return;
    await rm(this.pathFor(key), { force: true });
  }
}
