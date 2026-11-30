"use client";

import { useActionState, useTransition, type FormEvent } from "react";

/**
 * Like a form `action`, but the form keeps what was typed and chosen when the server refuses
 * (React resets a form after an `action` runs, which can silently flip a choice back to its
 * default). Pass the returned handler as `onSubmit`.
 */
export function useKeptForm<S extends object>(
  fn: (prev: Awaited<S>, form: FormData) => Promise<S>,
  initial: Awaited<S>,
) {
  const [state, dispatch, pending] = useActionState<S, FormData>(fn, initial);
  const [, start] = useTransition();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    start(() => dispatch(data));
  };
  return [state, onSubmit, pending] as const;
}
