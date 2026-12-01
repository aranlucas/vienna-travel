"use client";

import { useState } from "react";

export function CopyAddressButton({ address }: CopyAddressButtonProps) {
  const [copied, setCopied] = useState(false);

  async function copyAddress() {
    await navigator.clipboard.writeText(address);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={() => {
        copyAddress().catch(() => setCopied(false));
      }}
      className="inline-flex min-h-touch items-center text-amber transition-colors hover:text-cream"
      aria-live="polite"
    >
      {copied ? "Copied ✓" : "Copy address"}
    </button>
  );
}

type CopyAddressButtonProps = { address: string };
