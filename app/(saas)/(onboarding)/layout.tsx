import { Button } from '@/components/ui/button';
import { signOut } from '@/lib/auth/actions';
import { requireUser } from '@/lib/auth/session';
export const instant = false;

export default async function OnboardingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireUser();
  return (
    <main className="flex min-h-svh flex-col items-center p-4 sm:p-6">
      <div className="my-auto flex w-full flex-col items-center gap-4">
        {children}
        <form action={signOut}>
          <Button variant="link" type="submit">
            Sign out
          </Button>
        </form>
      </div>
    </main>
  );
}
