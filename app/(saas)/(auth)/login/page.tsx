'use client';
import { useState, useEffect, Suspense, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';

function LoginHeading({ sent }: { sent: boolean }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-primary">ThyWedding</p>
      <h1 className="font-heading text-3xl font-semibold" aria-live="polite">
        {sent ? 'Check your inbox' : 'Sign in'}
      </h1>
      <p className="text-sm text-muted-foreground">
        {sent
          ? 'Open the link in this browser to continue.'
          : 'We’ll send you a link to sign in without a password.'}
      </p>
    </div>
  );
}

function buttonLabel(pending: boolean, seconds: number, sent: boolean) {
  return pending
    ? 'Sending…'
    : seconds
      ? 'Try again in ' + seconds + 's'
      : sent
        ? 'Resend magic link'
        : 'Send magic link';
}

function LoginForm() {
  const query = useSearchParams();
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState(
    query.has('error')
      ? 'This link is invalid or expired. Request a new one.'
      : '',
  );
  useEffect(() => {
    if (seconds === 0) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get('email');
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/auth/magic-link?' + query, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      handleResponse(response);
    } catch {
      setError('Unable to send your link. Please try again.');
    } finally {
      setPending(false);
    }
  }

  function handleResponse(response: Response) {
    if (response.status === 429) {
      setSeconds(Number(response.headers.get('Retry-After')));
      setError('Too many attempts. Please wait before trying again.');
    } else if (response.status === 400)
      setError('Enter a valid email address.');
    else if (response.ok) {
      setSent(true);
      setSeconds(60);
    } else throw new Error();
  }
  return (
    <form
      className="space-y-5 rounded-xl border bg-card p-8 shadow-sm"
      onSubmit={submit}>
      <LoginHeading sent={sent} />
      <label className="block text-sm font-medium">
        Email
        <input
          required
          className="
            mt-2 block h-11 w-full rounded-md border bg-background px-3
          "
          name="email"
          type="email"
          autoComplete="email"
          readOnly={pending}
          onChange={() => setSent(false)}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button
        className="w-full"
        type="submit"
        disabled={pending || seconds > 0}>
        {buttonLabel(pending, seconds, sent)}
      </Button>
    </form>
  );
}
export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
