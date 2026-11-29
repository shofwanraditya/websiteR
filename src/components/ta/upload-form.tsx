"use client";

import { useActionState } from "react";

import { submitTaAction, type UploadState } from "@/actions/submission";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: UploadState = { error: null, nonce: 0 };

export function TaUploadForm({
  moduleId,
  maxMb,
  replacing,
  lateNotice,
}: {
  moduleId: string;
  maxMb: number;
  replacing: boolean;
  lateNotice: boolean;
}) {
  const [state, action, pending] = useActionState(submitTaAction.bind(null, moduleId), initial);

  return (
    <form key={state.nonce} action={action} className="space-y-3" noValidate>
      {state.error ? (
        <div
          role="alert"
          className="bg-danger-soft text-destructive border-destructive/25 rounded-md border px-3 py-2 text-sm"
        >
          {state.error}
        </div>
      ) : null}
      {lateNotice ? (
        <p className="bg-warning-soft text-warning border-warning/25 rounded-md border px-3 py-2 text-sm">
          Deadline sudah lewat. Pengumpulan masih diterima, tetapi akan ditandai terlambat.
        </p>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="ta-file">{replacing ? "Ganti dengan file baru" : "File PDF"}</Label>
        <Input id="ta-file" name="file" type="file" accept="application/pdf,.pdf" required />
        <p className="text-muted-foreground text-xs">
          Hanya PDF, maksimal {maxMb} MB. Isi file diperiksa di server.
          {replacing ? " File sebelumnya akan dihapus dan nomor revisi bertambah." : ""}
        </p>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Mengunggah…" : replacing ? "Ganti file" : "Kumpulkan"}
      </Button>
    </form>
  );
}
