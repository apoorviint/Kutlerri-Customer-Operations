"use client";

import { useState } from "react";

/** A Representative's photo (public/reps/<first name>.jpg). Without a photo it shows the first letter. */
export default function RepPhoto({ name, className }: { name: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const first = name.trim().toLowerCase().split(/\s+/)[0] ?? "";
  return (
    <span className={className}>
      {failed || !first
        ? (name.trim()[0] ?? "?").toUpperCase()
        : <img src={`/reps/${encodeURIComponent(first)}.jpg`} alt={name} onError={() => setFailed(true)} />}
    </span>
  );
}
