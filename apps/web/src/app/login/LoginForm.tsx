'use client';
import { useActionState } from 'react';
import { signIn } from './actions';

export function LoginForm({ labels }: { labels: { email: string; password: string; submit: string; submitting: string } }) {
  const [state, action, pending] = useActionState(signIn, undefined);
  return (
    <form action={action} className="stack">
      <label>{labels.email}<input name="email" type="email" autoComplete="email" required /></label>
      <label>{labels.password}<input name="password" type="password" autoComplete="current-password" required /></label>
      {state?.error ? <p className="error" role="alert">{state.error}</p> : null}
      <button className="btn" disabled={pending}>{pending ? labels.submitting : labels.submit}</button>
    </form>
  );
}
