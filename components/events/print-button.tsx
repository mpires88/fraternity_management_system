'use client'

/** Opens the browser's print dialog, where "Save as PDF" is a destination. */
export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()}>
      {label}
    </button>
  )
}
