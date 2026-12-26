"use client";
import Link from "next/link";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { X, Loader2, LogOut } from "lucide-react";
import { Logo } from "@/components/site-shell";
import { MENTORSHIP_CONTACT_URL } from "@/lib/mentorship";
export function WorkspaceShell({
  children,
  admin = false,
  onLogout,
}: {
  children: ReactNode;
  admin?: boolean;
  onLogout?: () => void;
}) {
  return (
    <div className="editorial-site workspace-site">
      <a className="skip-link" href="#main-content">
        К содержимому
      </a>
      <header className="workspace-header">
        <Logo />
        <div className="workspace-header-end">
          <span>{admin ? "Управление" : "Личный кабинет"}</span>
          {onLogout && (
            <button
              className="workspace-icon"
              aria-label="Выйти из кабинета"
              onClick={onLogout}
            >
              <LogOut size={19} />
            </button>
          )}
        </div>
      </header>
      <main id="main-content" className="workspace-main">
        {children}
      </main>
      <footer className="workspace-footer">
        <span>NWO · Менторство</span>
        <a
          href={MENTORSHIP_CONTACT_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          Связаться с Ярославом
        </a>
        <Link href={admin ? "/mentorship/cabinet/" : "/mentorship/admin/"}>
          {admin ? "Кабинет участника" : "Вход для администратора"}
        </Link>
      </footer>
    </div>
  );
}
export function WorkspaceDialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      className="workspace-dialog"
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section>
        <header>
          <h2 id={id}>{title}</h2>
          <button
            className="workspace-icon"
            aria-label="Закрыть окно"
            onClick={onClose}
          >
            <X size={21} />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  );
}
export function WorkspaceButton({
  children,
  busy,
  disabled,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  return (
    <button
      {...rest}
      aria-busy={busy || undefined}
      disabled={disabled || busy}
      className={`workspace-button ${rest.className || ""}`}
    >
      {busy && <Loader2 size={18} className="workspace-spin" />}
      {children}
    </button>
  );
}
export function WorkspaceErrorNotice({ children }: { children: ReactNode }) {
  return children ? (
    <p className="workspace-error" role="alert">
      {children}
    </p>
  ) : null;
}
export function readWorkspaceSession(admin: boolean) {
  try {
    return (
      sessionStorage.getItem(
        admin ? "nwo-admin-session" : "nwo-member-session",
      ) || ""
    );
  } catch {
    return "";
  }
}
export function saveWorkspaceSession(admin: boolean, token: string) {
  try {
    const key = admin ? "nwo-admin-session" : "nwo-member-session";
    if (token) sessionStorage.setItem(key, token);
    else sessionStorage.removeItem(key);
  } catch {
    /* Session still works in memory. */
  }
}
