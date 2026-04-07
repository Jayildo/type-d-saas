export default function WarehouseLoading() {
  return (
    <div className="p-6 space-y-6 animate-pulse">
      {/* Header with search */}
      <div className="flex items-center justify-between">
        <div className="h-6 w-36 bg-gray-200 rounded" />
        <div className="h-9 w-48 bg-gray-100 rounded-lg" />
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-white rounded-lg shadow p-4 space-y-2">
            <div className="h-4 w-16 bg-gray-200 rounded" />
            <div className="h-6 w-12 bg-gray-200 rounded" />
          </div>
        ))}
      </div>

      {/* List / detail split layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* List panel */}
        <div className="lg:col-span-2 bg-white rounded-lg shadow">
          <div className="p-4 border-b border-gray-100 flex items-center gap-3">
            <div className="h-5 w-24 bg-gray-200 rounded" />
            <div className="ml-auto h-8 w-24 bg-gray-100 rounded" />
          </div>
          <div className="divide-y divide-gray-100">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="p-4 flex items-center gap-4">
                <div className="h-4 w-20 bg-gray-200 rounded" />
                <div className="h-4 w-28 bg-gray-100 rounded" />
                <div className="h-5 w-16 bg-gray-200 rounded-full" />
                <div className="ml-auto h-4 w-20 bg-gray-100 rounded" />
              </div>
            ))}
          </div>
        </div>

        {/* Detail panel */}
        <div className="bg-white rounded-lg shadow p-5 space-y-4">
          <div className="h-5 w-28 bg-gray-200 rounded" />
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex justify-between">
                <div className="h-4 w-16 bg-gray-200 rounded" />
                <div className="h-4 w-24 bg-gray-100 rounded" />
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-gray-100">
            <div className="h-9 w-full bg-gray-200 rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}
