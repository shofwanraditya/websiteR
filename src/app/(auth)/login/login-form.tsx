"use client";

import { AlertCircleIcon, LogInIcon } from "lucide-react";
import { useActionState } from "react";

import { loginAction, type LoginState } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: LoginState = { error: null, identifier: "" };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.error ? (
        <div
          role="alert"
          className="bg-danger-soft text-destructive flex items-start gap-2 rounded-md px-3 py-2.5 text-sm"
        >
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="identifier">NIM atau email</Label>
        <Input
          id="identifier"
          name="identifier"
          autoComplete="username"
          placeholder="1101220001 atau nama@student.univ.ac.id"
          defaultValue={state.identifier}
          required
          autoFocus
          className="font-mono"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Kata sandi</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>

      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        <LogInIcon />
        {pending ? "Memeriksa…" : "Masuk"}
      </Button>
    </form>
  );
}
