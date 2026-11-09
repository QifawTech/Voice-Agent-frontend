import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-shimmer rounded-md bg-bg-hover", className)} />;
}

/**
 * Loading state that mirrors the dashboard's real layout. A layout-shaped
 * skeleton tells the user what is arriving; a centred spinner tells them
 * nothing and makes the wait feel longer.
 */
export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      {/* Calls band */}
      <div className="rounded-lg bg-band px-5 py-4">
        <div className="h-3 w-24 animate-shimmer rounded-md bg-band-line" />
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="mt-4 flex items-center gap-4 border-t border-band-line pt-4">
            <div className="h-5 w-24 animate-shimmer rounded-md bg-band-line" />
            <div className="h-3 flex-1 animate-shimmer rounded-md bg-band-line" />
            <div className="h-3 w-12 animate-shimmer rounded-md bg-band-line" />
          </div>
        ))}
      </div>

      {/* Metric strip */}
      <div className="grid grid-cols-2 gap-px border-y border-border bg-border sm:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="bg-bg px-4 py-4 last:col-span-2 xl:first:pl-0 xl:last:col-span-1">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-3 h-7 w-24" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div>
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-4 h-[240px] w-full rounded-lg" />
        </div>
        <div className="space-y-3">
          <Skeleton className="h-4 w-32" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-5 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default Skeleton;
