import { Skeleton } from "@/components/ui/skeleton";

export default function BiomarkersLoading() {
  return (
    <div className="space-y-8">
      <div>
        <Skeleton className="h-9 w-48" />
        <Skeleton className="mt-2 h-5 w-80" />
      </div>

      {/* Category groups skeleton */}
      {[1, 2, 3].map((group) => (
        <div key={group}>
          <div className="mb-3 flex items-center gap-2">
            <Skeleton className="size-5 rounded-full" />
            <Skeleton className="h-6 w-32" />
          </div>
          <div className="space-y-1">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="flex items-center gap-4 rounded-lg border p-3"
              >
                <div className="min-w-[180px]">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="mt-1 h-3 w-20" />
                </div>
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-3 flex-1" />
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
