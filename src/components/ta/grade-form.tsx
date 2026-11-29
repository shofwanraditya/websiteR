"use client";

import { useActionState, useState } from "react";

import { gradeAction, resetSubmissionAction, type GradeFormState, type ResetState } from "@/actions/grading";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const initial: GradeFormState = { error: null, fieldErrors: {}, values: null, nonce: 0 };

export function GradeForm({
  moduleId,
  submissionId,
  revision,
  defaults,
}: {
  moduleId: string;
  submissionId: string;
  revision: number;
  defaults: { score: string; feedback: string };
}) {
  const [state, action, pending] = useActionState(gradeAction.bind(null, moduleId, submissionId), initial);
  const values = state.values ?? defaults;
  return (
    <form key={state.nonce} action={action} className="space-y-4" noValidate>
      {state.error ? (
        <div role="alert" className="bg-danger-soft text-destructive border-destructive/25 rounded-md border px-3 py-2 text-sm">
          {state.error}
        </div>
      ) : null}
      <input type="hidden" name="revision" value={revision} />
      <div className="space-y-1.5">
        <Label htmlFor="score">Nilai (0–100)</Label>
        <Input
          id="score"
          name="score"
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          step={1}
          defaultValue={values.score}
          className="w-28 font-mono"
          aria-invalid={!!state.fieldErrors.score}
          required
        />
        {state.fieldErrors.score ? (
          <p className="text-destructive text-xs">{state.fieldErrors.score[0]}</p>
        ) : null}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="feedback">Feedback</Label>
        <Textarea
          id="feedback"
          name="feedback"
          rows={8}
          defaultValue={values.feedback}
          aria-invalid={!!state.fieldErrors.feedback}
        />
        {state.fieldErrors.feedback ? (
          <p className="text-destructive text-xs">{state.fieldErrors.feedback[0]}</p>
        ) : (
          <p className="text-muted-foreground text-xs">Ditampilkan ke praktikan bersama nilai.</p>
        )}
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Menyimpan…" : "Simpan nilai"}
      </Button>
    </form>
  );
}

const resetInitial: ResetState = { error: null };

export function ResetSubmissionButton({
  moduleId,
  submissionId,
  studentLabel,
}: {
  moduleId: string;
  submissionId: string;
  studentLabel: string;
}) {
  const [state, action, pending] = useActionState(
    resetSubmissionAction.bind(null, moduleId, submissionId),
    resetInitial,
  );
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2">
      {state.error ? (
        <p role="alert" className="text-destructive text-sm">
          {state.error}
        </p>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="destructive" size="sm">
            Reset pengumpulan
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset pengumpulan?</DialogTitle>
            <DialogDescription>
              File, nilai, dan feedback Tugas Awal milik <strong>{studentLabel}</strong> akan dihapus
              permanen sehingga praktikan dapat mengumpulkan ulang. Tindakan ini tercatat di log audit.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Batal
              </Button>
            </DialogClose>
            <form action={action} onSubmit={() => setOpen(false)}>
              <Button type="submit" variant="destructive" disabled={pending}>
                {pending ? "Mereset…" : "Ya, reset"}
              </Button>
            </form>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
