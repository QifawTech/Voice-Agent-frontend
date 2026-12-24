import { useEffect, useState } from "react";
import { ExternalLink, FileText, ImageIcon, Reply } from "lucide-react";
import { mediaObjectUrl } from "@/api/sales";
import { cn } from "@/lib/utils";

/**
 * One message drawn the way WhatsApp shows it: an optional photo or PDF on
 * top, the text, and reply buttons underneath.
 *
 * The problem it solves: an owner writing "Price list" with three buttons
 * cannot picture how it will look on a customer's phone, and a button title
 * that is too long only shows up as an error from Meta. Seeing the bubble
 * while typing catches that before any customer does.
 *
 * Used by the saved-message builder (live preview), the Test chat (where the
 * buttons can be tapped) and Conversations.
 */

export interface BubbleMedia {
  id?: string | null;
  kind: string;
  filename: string;
}

interface Props {
  agentId: string;
  from: "customer" | "business";
  text?: string | null;
  media?: BubbleMedia | null;
  linkUrl?: string | null;
  buttons?: { id?: string; title: string }[];
  /** When given, the buttons can be tapped (Test chat). */
  onTap?: (button: { id: string; title: string }) => void;
  footer?: React.ReactNode;
  className?: string;
}

const urlCache = new Map<string, Promise<string>>();

function useMediaUrl(agentId: string, media?: BubbleMedia | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!media?.id || media.kind !== "image") {
      setUrl(null);
      return;
    }
    const key = `${agentId}:${media.id}`;
    if (!urlCache.has(key)) urlCache.set(key, mediaObjectUrl(agentId, media.id));
    let live = true;
    urlCache
      .get(key)!
      .then((u) => live && setUrl(u))
      .catch(() => {
        urlCache.delete(key);
        if (live) setUrl(null);
      });
    return () => {
      live = false;
    };
  }, [agentId, media?.id, media?.kind]);
  return url;
}

export default function WhatsAppBubble({ agentId, from, text, media, linkUrl, buttons, onTap, footer, className }: Props) {
  const image = useMediaUrl(agentId, media);
  const mine = from === "customer";
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start", className)}>
      <div className="max-w-[85%] sm:max-w-[75%]">
        <div
          className={cn(
            "overflow-hidden rounded-2xl text-sm text-text shadow-card",
            mine ? "rounded-tr-sm bg-[#d9fdd3]" : "rounded-tl-sm bg-bg-card",
          )}
        >
          {media && media.kind === "image" && (
            <div className="flex aspect-[4/3] w-64 max-w-full items-center justify-center bg-bg-subtle">
              {image ? (
                <img src={image} alt={media.filename} className="h-full w-full object-cover" />
              ) : (
                <ImageIcon size={28} className="text-text-dim" aria-label={media.filename} />
              )}
            </div>
          )}
          {media && media.kind !== "image" && (
            <div className="m-1.5 flex items-center gap-2 rounded-xl bg-bg-subtle px-3 py-2.5">
              <FileText size={22} className="shrink-0 text-danger" />
              <span className="truncate text-xs font-medium">{media.filename}</span>
            </div>
          )}
          {text && <p className="whitespace-pre-wrap break-words px-3.5 py-2">{text}</p>}
          {linkUrl && (
            <a
              href={linkUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="mx-3.5 mb-2 flex items-center gap-1 truncate text-xs text-info underline"
            >
              <ExternalLink size={12} className="shrink-0" />
              {linkUrl}
            </a>
          )}
          {footer && <div className="px-3.5 pb-1.5 text-right text-[11px] text-text-dim">{footer}</div>}
        </div>
        {buttons && buttons.length > 0 && (
          <div className="mt-1 space-y-1">
            {buttons.map((b, i) => (
              <button
                key={b.id || `${b.title}-${i}`}
                type="button"
                disabled={!onTap || !b.id}
                onClick={() => b.id && onTap?.({ id: b.id, title: b.title })}
                className={cn(
                  "flex w-full items-center justify-center gap-1.5 rounded-xl bg-bg-card px-3 py-2 text-sm font-medium text-info shadow-card",
                  onTap && b.id ? "transition-colors hover:bg-bg-hover" : "cursor-default",
                )}
              >
                <Reply size={14} />
                {b.title || "Button"}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
