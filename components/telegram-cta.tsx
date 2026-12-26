"use client";

import { useEffect, useState } from "react";
import { siteConfig } from "@/lib/site-config";
import { trackEvent } from "@/lib/analytics";

type Placement = "hero" | "sticky" | "midpage" | "footer" | "header";

export function TelegramCTA({
  placement,
  className = "",
  children = "Перейти в Telegram",
}: {
  placement: Placement;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <a
      href={siteConfig.telegramChannelUrl}
      className={`nw-button nw-channel ${className}`}
      data-telegram-primary={
        placement === "header" || placement === "sticky" ? undefined : placement
      }
      data-placement={placement}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        trackEvent(`telegram_click_${placement}`, { destination: "channel" })
      }
    >
      <svg
        aria-hidden="true"
        width="21"
        height="21"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M21.85 3.8c-.26-.21-.7-.19-1.12-.07-1.93.59-14.8 6.03-18.47 7.64-1.29.56-1.3 1.17-.25 1.49l4.86 1.52c.8.24 1.27.14 1.9-.26l9.09-5.91c.46-.3.79-.12.4.24l-7.13 6.57c-.48.45-.46.89.09 1.27l6.49 4.58c.95.6 1.65.37 1.9-.78L22.2 5.06c.08-.6-.05-1-.35-1.26Z" />
      </svg>
      <span>{children}</span>
    </a>
  );
}

/** Appears after the hero, and yields to an inline channel CTA or open menu. */
export function StickyTelegramCTA() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const hero = document.getElementById("hero");
    if (!hero || !("IntersectionObserver" in window)) return;
    const inView = new Set<Element>();
    let heroPassed = false;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === hero) {
            heroPassed = entry.boundingClientRect.bottom <= 80;
          } else if (entry.isIntersecting) inView.add(entry.target);
          else inView.delete(entry.target);
        }
        setVisible(heroPassed && inView.size === 0);
      },
      { rootMargin: "-80px 0px 0px 0px", threshold: 0 },
    );
    observer.observe(hero);
    document
      .querySelectorAll("[data-telegram-primary]")
      .forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);
  return visible ? (
    <aside className="sticky-telegram" aria-label="Telegram-канал NWO">
      <TelegramCTA placement="sticky" />
    </aside>
  ) : null;
}
