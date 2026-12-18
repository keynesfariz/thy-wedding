import { Skeleton } from '@/components/ui/skeleton';
export default function Loading() {
  return (
    <div role="status" className="flex flex-col gap-4 p-6">
      <span className="sr-only">Loading billing and features…</span>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-36 w-full" />
    </div>
  );
}
