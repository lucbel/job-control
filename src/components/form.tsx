"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useTransition, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui";
import type { FormState } from "@/lib/validation";

const PendingContext = createContext<boolean | null>(null);
const StateContext = createContext<FormState>({});

/**
 * A form bound to a server action that keeps what the user typed when validation fails
 * (React resets uncontrolled fields after a native form action, which would lose input).
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  onSuccess,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: ReactNode | ((state: FormState) => ReactNode);
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const [state, dispatch, isPending] = useActionState(action, {});
  const [, startTransition] = useTransition();
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <PendingContext.Provider value={isPending}>
      <StateContext.Provider value={state}>
        <form
          ref={ref}
          className={className}
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => dispatch(fd));
          }}
        >
          {typeof children === "function" ? children(state) : children}
        </form>
      </StateContext.Provider>
    </PendingContext.Provider>
  );
}

export const useFormState = () => useContext(StateContext);

function usePending() {
  const ctx = useContext(PendingContext);
  const { pending } = useFormStatus();
  return ctx ?? pending;
}

export function SubmitButton({
  children,
  pendingText,
  variant = "primary",
  ...props
}: ComponentProps<"button"> & { pendingText?: string; variant?: keyof typeof buttonVariants }) {
  const pending = usePending();
  const t = useTranslations("common");
  return (
    <Button type="submit" variant={variant} disabled={pending || props.disabled} {...props}>
      {pending ? (pendingText ?? t("saving")) : children}
    </Button>
  );
}

export function FormMessage({ state }: { state?: FormState }) {
  const ctx = useFormState();
  const s = state ?? ctx;
  if (!s?.error) return null;
  return (
    <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
      {s.error}
    </p>
  );
}

/** Asks for confirmation before submitting the surrounding form (used with plain server-action forms). */
export function ConfirmButton({
  message,
  children,
  variant = "danger",
  ...props
}: ComponentProps<"button"> & { message: string; variant?: keyof typeof buttonVariants }) {
  const pending = usePending();
  return (
    <Button
      type="submit"
      variant={variant}
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
      {...props}
    >
      {children}
    </Button>
  );
}
