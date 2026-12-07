import type { DataSource } from "@/lib/admin-data";

export function DataSourceBanner({ source, onRetry }: { source: DataSource; onRetry: () => void }) {
  if (source === "device") {
    return (
      <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <strong className="font-semibold">No database is connected.</strong> This only shows what was submitted in this
        browser. Customers' orders and messages aren't reaching this page yet.
      </div>
    );
  }
  if (source === "error") {
    return (
      <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
        <strong className="font-semibold">Couldn't load from the database.</strong> Nothing has been lost.{" "}
        <button type="button" onClick={onRetry} className="underline font-medium cursor-pointer">
          Try again
        </button>
      </div>
    );
  }
  return null;
}
