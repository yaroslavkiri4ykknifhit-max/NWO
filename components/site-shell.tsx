"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Menu, UserRound, X } from "lucide-react";
import { TelegramCTA } from "@/components/telegram-cta";
import { siteConfig } from "@/lib/site-config";

const navigation = [
  ["/#formats", "Обучение"],
  ["/mentorship/", "Менторство"],
  ["/#host", "Об авторе"],
  ["/blog/", "Журнал"],
  ["/#faq", "Вопросы"],
];
const accounts = [
  ["/mentorship/cabinet/", "Кабинет менторства"],
  ["/premium/#login", "Вход для участников Black"],
];

export function Logo() {
  return (
    <Link className="nw-logo" href="/" aria-label="New Way Out — главная">
      NWO<sup>®</sup>
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const panel = menu.current!;
    panel.open = false;
    function closeOutside(event: Event) {
      if (!panel.contains(event.target as Node)) panel.open = false;
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && panel.open) {
        panel.open = false;
        panel.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", escape);
    };
  }, [pathname]);
  const links = navigation.map(([href, label]) => (
    <Link
      key={href}
      href={href}
      aria-current={pathname === href ? "page" : undefined}
    >
      {label}
    </Link>
  ));
  return (
    <>
      <a className="skip-link" href="#main-content">
        Перейти к содержимому
      </a>
      <header className="nw-header">
        <div className="nw-width nw-bar">
          <Logo />
          <nav aria-label="Основная навигация">{links}</nav>
          <div className="nw-tools">
            <TelegramCTA placement="header">Telegram</TelegramCTA>
            <details ref={menu} className="nw-menu">
              <summary>
                <UserRound size={20} aria-hidden />
                <Menu size={22} aria-hidden />
                <X size={22} aria-hidden />
                <span className="sr-only">Меню и вход в кабинет</span>
              </summary>
              <nav
                aria-label="Разделы и личный кабинет"
                onClick={(event) => {
                  if ((event.target as Element).closest("a"))
                    menu.current!.open = false;
                }}
              >
                <div>
                  {links}
                  <Link href="/free/">Бесплатный курс</Link>
                </div>
                <small>Для участников</small>
                {accounts.map(([href, label]) => (
                  <Link key={href} href={href}>
                    {label}
                  </Link>
                ))}
              </nav>
            </details>
          </div>
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="nw-footer">
      <div className="nw-width">
        <div className="nw-end">
          <Logo />
          <nav aria-label="Разделы в подвале">
            <Link href="/free/">Бесплатный курс</Link>
            <Link href="/mentorship/">Менторство</Link>
            <Link href="/blog/">Журнал</Link>
            <a
              href={siteConfig.telegramContactUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Написать Ярославу
            </a>
          </nav>
          <TelegramCTA placement="footer">Канал NWO</TelegramCTA>
        </div>
        <p>
          Материалы NWO посвящены продажам и коммуникации. Результат зависит от
          продукта, рынка и практики. Обучение не гарантирует доход или
          трудоустройство.
        </p>
        <div className="nw-legal">
          <span>© {new Date().getFullYear()} New Way Out</span>
          <Link href="/mentorship/terms/">Условия менторства</Link>
          <Link href="/mentorship/privacy/">Конфиденциальность</Link>
        </div>
      </div>
    </footer>
  );
}
