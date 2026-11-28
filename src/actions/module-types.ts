// Tipe bersama form modul (klien & server). Bukan file "use server".

export type ModuleFormValues = {
  orderNo: string;
  slug: string;
  title: string;
  description: string;
  /** datetime-local WIB, mis. "2026-11-28T08:00" */
  openAt: string;
  deadlineAt: string;
  latePolicy: "LOCK" | "ALLOW_LATE";
  lateUntil: string;
  taAllowFile: boolean;
  taAllowGithub: boolean;
  taMaxSizeMb: string;
  isPublished: boolean;
  academicPeriod: string;
};

export type ModuleFormState = {
  message: string | null;
  fieldErrors: Partial<Record<string, string[]>>;
  values: ModuleFormValues | null;
  /** Bertambah setiap respons agar form di-remount dengan nilai terakhir. */
  nonce: number;
};

export const initialModuleFormState: ModuleFormState = {
  message: null,
  fieldErrors: {},
  values: null,
  nonce: 0,
};
