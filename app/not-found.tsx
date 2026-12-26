import Link from "next/link";
import { SiteHeader, SiteFooter } from "@/components/site-shell";

export default function NotFound() {
  return (
    <div className="nw-public">
      <SiteHeader />
      <main id="main-content" className="nw-width nw-sub">
        <div>
          <div className="nw-label">Ошибка 404</div>
          <h1>
            Страница
            <br />
            не найдена<span>.</span>
          </h1>
          <p>Проверь адрес или выбери, куда перейти.</p>
          <div className="nw-actions">
            <Link className="nw-button nw-orange" href="/">
              На главную
            </Link>
            <Link className="nw-button nw-outline" href="/free/">
              Бесплатный курс
            </Link>
          </div>
        </div>
        <span className="nw-print nw-plane" aria-hidden />
      </main>
      <SiteFooter />
    </div>
  );
}
