"use client";

interface StepBadgeProps {
  step: number;
}

export function StepBadge({ step }: StepBadgeProps) {
  return (
    <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-bold">
      {step}
    </div>
  );
}
