import { useEffect, useState } from "react";

import { formatShareQuery } from "@/state/shareUrl";
import { useStore } from "@/state/store";

type Status = "idle" | "copied" | "failed";

const LABEL: Record<Status, string> = {
  idle: "複製分享連結",
  copied: "已複製",
  failed: "複製失敗",
};

const STATUS_MS = 2000;

/** This page's address with the current view as its query. */
function shareUrl(): string {
  const { jd, focus, scale } = useStore.getState();
  const url = new URL(window.location.pathname, window.location.origin);
  url.search = formatShareQuery({ jd, focus, scale });

  return url.href;
}

type Props = {
  className?: string;
};

/** Copies a link that reopens the current date, focus and scale. */
export function ShareButton({ className }: Props) {
  const [status, setStatus] = useState<Status>("idle");

  useEffect(() => {
    if (status === "idle") return;

    const timer = setTimeout(() => setStatus("idle"), STATUS_MS);
    return () => clearTimeout(timer);
  }, [status]);

  const copy = () => {
    void navigator.clipboard.writeText(shareUrl()).then(
      () => setStatus("copied"),
      () => setStatus("failed"),
    );
  };

  return (
    <div className={className}>
      <button type="button" onClick={copy}>
        {LABEL[status]}
      </button>
    </div>
  );
}
