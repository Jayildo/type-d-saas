export default function AdminLoading() {
  return (
    <div className="p-6 space-y-6 animate-pulse">
      {/* Stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-lg shadow p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-20 bg-gray-200 rounded" />
              <div className="h-8 w-8 bg-gray-200 rounded-full" />
            </div>
            <div className="h-7 w-20 bg-gray-200 rounded" />
          </div>
        ))}
      </div>

      {/* Chart placeholder */}
      <div className="bg-white rounded-lg shadow p-5 space-y-4">
        <div className="h-5 w-28 bg-gray-200 rounded" />
        <div className="h-48 bg-gray-100 rounded" />
      </div>

      {/* Recent orders + outbounds tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Array.from({ length: 2 }).map((_, t) => (
          <div key={t} className="bg-white rounded-lg shadow">
            <div className="p-5 border-b border-gray-100">
              <div className="h-5 w-28 bg-gray-200 rounded" />
            </div>
            <div className="divide-y divide-gray-100">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="p-4 flex items-center gap-4">
                  <div className="h-4 w-20 bg-gray-200 rounded" />
                  <div className="h-4 w-24 bg-gray-100 rounded" />
                  <div className="h-5 w-14 bg-gray-200 rounded-full" />
                  <div className="ml-auto h-4 w-16 bg-gray-100 rounded" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
