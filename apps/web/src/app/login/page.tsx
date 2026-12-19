'use client';
import { useActionState } from 'react';
import { signIn } from './actions';

export default function LoginPage() {
  const [state, action, pending] = useActionState(signIn, undefined);
  return (
    <main className="auth card stack">
      <h1>Venue dashboard</h1>
      <p className="muted">Sign in with your merchant or admin account.</p>
      <form action={action} className="stack">
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        {state?.error ? <p className="error" role="alert">{state.error}</p> : null}
        <button className="btn" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
