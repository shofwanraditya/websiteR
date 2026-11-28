"use client";

import { EyeIcon, EyeOffIcon, Trash2Icon } from "lucide-react";
import { useActionState, useState } from "react";

import { deleteModuleAction, setPublishedAction, type SimpleActionState } from "@/actions/module";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const initial: SimpleActionState = { error: null };

export function ModuleDangerZone({
  moduleId,
  title,
  isPublished,
  submissionCount,
}: {
  moduleId: string;
  title: string;
  isPublished: boolean;
  submissionCount: number;
}) {
  const [publishState, publishAction, publishPending] = useActionState(
    setPublishedAction.bind(null, moduleId, !isPublished),
    initial,
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteModuleAction.bind(null, moduleId),
    initial,
  );
  const [open, setOpen] = useState(false);
  const blocked = submissionCount > 0;
  const error = publishState.error ?? deleteState.error;

  return (
    <section className="border-destructive/30 space-y-4 rounded-xl border p-5">
      <div>
        <h2 className="text-sm font-semibold">Publikasi &amp; penghapusan</h2>
        <p className="text-muted-foreground mt-1 text-xs">
          Modul yang sudah memiliki pengumpulan TA tidak dapat dihapus — batalkan publikasi saja.
        </p>
      </div>
      {error ? (
        <p role="alert" className="bg-danger-soft text-destructive rounded-md px-3 py-2 text-sm">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <form action={publishAction}>
          <Button type="submit" variant="outline" disabled={publishPending}>
            {isPublished ? <EyeOffIcon /> : <EyeIcon />}
            {isPublished ? "Batalkan publikasi" : "Terbitkan"}
          </Button>
        </form>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              type="button"
              variant="destructive"
              disabled={blocked}
              aria-describedby={blocked ? "delete-blocked-note" : undefined}
            >
              <Trash2Icon /> Hapus modul
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Hapus modul?</DialogTitle>
              <DialogDescription>
                Modul <strong>{title}</strong> beserta file materinya akan dihapus permanen. Tindakan ini
                tercatat di log audit dan tidak dapat dibatalkan.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Batal
                </Button>
              </DialogClose>
              <form action={deleteAction} onSubmit={() => setOpen(false)}>
                <Button type="submit" variant="destructive" disabled={deletePending}>
                  <Trash2Icon /> {deletePending ? "Menghapus…" : "Ya, hapus"}
                </Button>
              </form>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      {blocked ? (
        <p id="delete-blocked-note" className="text-muted-foreground font-mono text-xs">
          Tidak dapat dihapus: {submissionCount} pengumpulan TA tercatat.
        </p>
      ) : null}
    </section>
  );
}
