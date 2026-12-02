export default function PublicSegmentLoading() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-8 w-48 rounded bg-gray-200" />
      <div className="h-4 w-72 max-w-full rounded bg-gray-100" />
      <div className="mt-6 space-y-3">
        <div className="h-24 w-full rounded-2xl bg-gray-100" />
        <div className="h-24 w-full rounded-2xl bg-gray-100" />
        <div className="h-24 w-full rounded-2xl bg-gray-100" />
      </div>
    </div>
  );
}
