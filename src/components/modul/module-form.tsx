"use client";

import { AlertCircleIcon, FileTextIcon, SaveIcon } from "lucide-react";
import { useActionState, useState } from "react";

import {
  initialModuleFormState,
  type ModuleFormState,
  type ModuleFormValues,
} from "@/actions/module-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Action = (prev: ModuleFormState, fd: FormData) => Promise<ModuleFormState>;

export function ModuleForm({
  action,
  defaults,
  currentMaterial,
  submitLabel,
}: {
  action: Action;
  defaults: ModuleFormValues;
  currentMaterial?: { id: string; originalName: string } | null;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialModuleFormState);
  const values = state.values ?? defaults;
  const errors = state.fieldErrors;

  return (
    <form key={state.nonce} action={formAction} className="space-y-8" noValidate>
      {state.message ? (
        <div
          role="alert"
          className="bg-danger-soft text-destructive flex items-start gap-2 rounded-md px-3 py-2.5 text-sm"
        >
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      ) : null}

      <Fieldset legend="Identitas modul">
        <div className="grid gap-4 sm:grid-cols-[120px_1fr_200px]">
          <Field name="orderNo" label="No. urut" error={errors.orderNo}>
            <Input
              id="orderNo"
              name="orderNo"
              type="number"
              min={1}
              max={99}
              defaultValue={values.orderNo}
              className="font-mono"
              aria-invalid={!!errors.orderNo}
              required
            />
          </Field>
          <Field name="slug" label="Slug URL" error={errors.slug} hint="mis. modul-1-gpio">
            <Input
              id="slug"
              name="slug"
              defaultValue={values.slug}
              className="font-mono"
              aria-invalid={!!errors.slug}
              required
            />
          </Field>
          <Field
            name="academicPeriod"
            label="Periode akademik"
            error={errors.academicPeriod}
            hint="Format 2026/2027-1"
          >
            <Input
              id="academicPeriod"
              name="academicPeriod"
              defaultValue={values.academicPeriod}
              className="font-mono"
              aria-invalid={!!errors.academicPeriod}
              required
            />
          </Field>
        </div>
        <Field name="title" label="Judul" error={errors.title}>
          <Input id="title" name="title" defaultValue={values.title} aria-invalid={!!errors.title} required />
        </Field>
        <Field name="description" label="Deskripsi" error={errors.description} hint="Markdown diperbolehkan">
          <Textarea
            id="description"
            name="description"
            rows={6}
            defaultValue={values.description}
            aria-invalid={!!errors.description}
          />
        </Field>
      </Fieldset>

      <Fieldset legend="Jadwal" description="Semua waktu dalam WIB (Asia/Jakarta).">
        <LateFields values={values} errors={errors} />
      </Fieldset>

      <Fieldset legend="Pengumpulan TA">
        <div className="flex flex-wrap gap-6">
          <CheckboxField name="taAllowFile" label="Izinkan unggah file" defaultChecked={values.taAllowFile} />
          <CheckboxField
            name="taAllowGithub"
            label="Izinkan tautan GitHub"
            defaultChecked={values.taAllowGithub}
          />
        </div>
        {errors.taAllowFile ? <ErrorText messages={errors.taAllowFile} /> : null}
        <div className="max-w-[200px]">
          <Field name="taMaxSizeMb" label="Ukuran file maks. (MB)" error={errors.taMaxSizeMb}>
            <Input
              id="taMaxSizeMb"
              name="taMaxSizeMb"
              type="number"
              min={1}
              max={100}
              defaultValue={values.taMaxSizeMb}
              className="font-mono"
              aria-invalid={!!errors.taMaxSizeMb}
            />
          </Field>
        </div>
      </Fieldset>

      <Fieldset legend="Materi (PDF)" description="Maksimal 20 MB. File diverifikasi sebagai PDF.">
        {currentMaterial ? (
          <div className="bg-muted/50 flex flex-wrap items-center gap-3 rounded-md border px-3 py-2 text-sm">
            <FileTextIcon className="text-signal size-4" />
            <a className="underline-offset-4 hover:underline" href={`/api/files/${currentMaterial.id}`}>
              {currentMaterial.originalName}
            </a>
            <span className="ml-auto">
              <CheckboxField name="removeMaterial" label="Hapus materi" />
            </span>
          </div>
        ) : null}
        <Field
          name="material"
          label={currentMaterial ? "Ganti dengan file baru" : "Unggah file"}
          error={errors.material}
        >
          <Input
            id="material"
            name="material"
            type="file"
            accept="application/pdf,.pdf"
            aria-invalid={!!errors.material}
          />
        </Field>
      </Fieldset>

      <Fieldset legend="Publikasi">
        <CheckboxField
          name="isPublished"
          label="Terbitkan (terlihat oleh praktikan)"
          defaultChecked={values.isPublished}
        />
      </Fieldset>

      <div className="flex justify-end border-t pt-6">
        <Button type="submit" size="lg" disabled={pending}>
          <SaveIcon />
          {pending ? "Menyimpan…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function LateFields({
  values,
  errors,
}: {
  values: ModuleFormValues;
  errors: ModuleFormState["fieldErrors"];
}) {
  const [policy, setPolicy] = useState(values.latePolicy);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field name="openAt" label="Waktu buka" error={errors.openAt}>
        <Input
          id="openAt"
          name="openAt"
          type="datetime-local"
          defaultValue={values.openAt}
          className="font-mono"
          aria-invalid={!!errors.openAt}
          required
        />
      </Field>
      <Field name="deadlineAt" label="Deadline" error={errors.deadlineAt}>
        <Input
          id="deadlineAt"
          name="deadlineAt"
          type="datetime-local"
          defaultValue={values.deadlineAt}
          className="font-mono"
          aria-invalid={!!errors.deadlineAt}
          required
        />
      </Field>
      <Field name="latePolicy" label="Kebijakan keterlambatan" error={errors.latePolicy}>
        <select
          id="latePolicy"
          name="latePolicy"
          value={policy}
          onChange={(e) => setPolicy(e.target.value === "ALLOW_LATE" ? "ALLOW_LATE" : "LOCK")}
          className="border-input focus-visible:ring-ring/50 dark:bg-input/30 h-8 w-full rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3"
        >
          <option value="LOCK">Kunci setelah deadline</option>
          <option value="ALLOW_LATE">Izinkan terlambat (ditandai)</option>
        </select>
      </Field>
      <Field name="lateUntil" label="Terlambat diterima s.d." error={errors.lateUntil}>
        <Input
          id="lateUntil"
          name="lateUntil"
          type="datetime-local"
          defaultValue={values.lateUntil}
          className="font-mono"
          disabled={policy !== "ALLOW_LATE"}
          aria-invalid={!!errors.lateUntil}
        />
      </Field>
    </div>
  );
}

function Fieldset({
  legend,
  description,
  children,
}: {
  legend: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="grid gap-4 md:grid-cols-[200px_1fr] md:gap-8">
      <div>
        <legend className="text-sm font-semibold">{legend}</legend>
        {description ? <p className="text-muted-foreground mt-1 text-xs">{description}</p> : null}
      </div>
      <div className="space-y-4">{children}</div>
    </fieldset>
  );
}

function Field({
  name,
  label,
  hint,
  error,
  children,
}: {
  name: string;
  label: string;
  hint?: string;
  error?: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      {children}
      {error?.length ? (
        <ErrorText messages={error} />
      ) : hint ? (
        <p className="text-muted-foreground text-xs">{hint}</p>
      ) : null}
    </div>
  );
}

function ErrorText({ messages }: { messages: string[] }) {
  return <p className="text-destructive text-xs">{messages[0]}</p>;
}

function CheckboxField({
  name,
  label,
  defaultChecked,
}: {
  name: string;
  label: string;
  defaultChecked?: boolean;
}) {
  return (
    <label className={cn("inline-flex cursor-pointer items-center gap-2 text-sm select-none")}>
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="accent-signal size-4 rounded border"
      />
      {label}
    </label>
  );
}
