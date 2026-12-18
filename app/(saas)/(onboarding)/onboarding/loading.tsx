import { Skeleton } from '@/components/ui/skeleton';
export default function Loading() {
  return (
    <div role="status" className="flex w-full max-w-md flex-col gap-4">
      <Skeleton className="h-6 w-1/2" />
      <Skeleton className="h-24" />
      <span className="sr-only">Loading wedding setup…</span>
    </div>
  );
}
