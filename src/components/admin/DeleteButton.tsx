"use client";

export default function DeleteButton() {
  return (
    <button onClick={(e) => { if (!window.confirm("Delete permanently?")) e.preventDefault(); }} className="rounded bg-red-900 px-3 py-1 text-sm">
      Delete
    </button>
  );
}
