"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";

/** The step's main taped-label button; disabled while saving. */
export function SubmitButton({ children, disabled }: { children: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending || disabled} className="w-full">
      {children}
    </Button>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-body-s text-danger">
      {message}
    </p>
  );
}
