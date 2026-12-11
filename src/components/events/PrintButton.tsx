"use client";

export default function PrintButton() {
  return (
    <button type="button" className="btn" onClick={() => window.print()}>
      <span>Print or save</span>
    </button>
  );
}
