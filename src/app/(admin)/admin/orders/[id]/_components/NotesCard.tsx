"use client";

interface NotesCardProps {
  customerNote: string | null;
  internalNote: string | null;
}

export default function NotesCard({ customerNote, internalNote }: NotesCardProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700">
      <div className="px-6 py-4 border-b dark:border-gray-700">
        <h2 className="font-semibold text-gray-900 dark:text-white">메모</h2>
      </div>
      <div className="p-6 space-y-3">
        {customerNote && (
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">고객 요청사항</p>
            <p className="text-sm text-gray-700 dark:text-gray-300 mt-1">{customerNote}</p>
          </div>
        )}
        {internalNote && (
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">내부 메모</p>
            <p className="text-sm text-gray-700 dark:text-gray-300 mt-1">{internalNote}</p>
          </div>
        )}
      </div>
    </div>
  );
}
