'use client';
import { useState, useEffect, Suspense, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Card,
  CardHeader,
  CardContent,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Field, FieldLabel, FieldGroup } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

function LoginHeading({ sent }: { sent: boolean }) {
  return (
    <CardHeader>
      <p className="text-primary text-sm font-semibold">ThyWedding</p>
      <CardTitle>
        <h1 aria-live="polite">{sent ? 'Check your inbox' : 'Sign in'}</h1>
      </CardTitle>
      <CardDescription>
        {sent
          ? 'Open the link in this browser to continue.'
          : 'We’ll send you a link to sign in without a password.'}
      </CardDescription>
    </CardHeader>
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
    <Card>
      <LoginHeading sent={sent} />
      <CardContent>
        <form onSubmit={submit}>
          <FieldGroup className="gap-5">
            <Field>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input
                required
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                readOnly={pending}
                onChange={() => setSent(false)}
              />
            </Field>
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <Button
              className="w-full"
              type="submit"
              disabled={pending || seconds > 0}>
              {buttonLabel(pending, seconds, sent)}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
