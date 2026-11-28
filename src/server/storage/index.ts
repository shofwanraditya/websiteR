import "server-only";

import type { StorageDriver } from "./driver";
import { LocalDiskDriver } from "./local-driver";

export { StorageNotFoundError, type StorageDriver } from "./driver";

let driver: StorageDriver | null = null;

export function getStorage(): StorageDriver {
  driver ??= new LocalDiskDriver(process.env.UPLOAD_DIR ?? "./uploads");
  return driver;
}
