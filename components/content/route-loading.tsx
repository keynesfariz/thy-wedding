import { Skeleton } from '@/components/ui/skeleton';

export function ContentRouteLoading({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-col gap-4 p-6">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-36 w-full" />
    </div>
  );
}
