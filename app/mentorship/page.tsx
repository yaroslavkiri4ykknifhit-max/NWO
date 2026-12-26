import Link from "next/link";
import { SiteHeader, SiteFooter } from "@/components/site-shell";
import { MENTORSHIP_DAYS, MENTORSHIP_PRICE_USD } from "@/lib/mentorship";

export default function MentorshipPage() {
  return (
    <div className="nw-public">
      <SiteHeader />
      <main id="main-content" className="nw-width">
        <section className="nw-sub">
          <div>
            <div className="nw-label">Один на один</div>
            <h1>
              Менторство<span>.</span>
            </h1>
            <p>
              За {MENTORSHIP_DAYS} дней вместе с Ярославом Киричуком разберёшь
              свои переговоры, от первого сообщения до обсуждения цены.
            </p>
            <div className="nw-actions">
              <Link className="nw-button nw-orange" href="/mentorship/buy/">
                Оформить за ${MENTORSHIP_PRICE_USD}
              </Link>
              <Link
                className="nw-button nw-outline"
                href="/mentorship/cabinet/"
              >
                Войти в кабинет
              </Link>
            </div>
            <small>
              До оплаты согласуем твои задачи, график созвонов и объём обратной
              связи.
            </small>
          </div>
          <span className="nw-print nw-shake" aria-hidden />
        </section>
        <section className="nw-syllabus">
          <h2>Как работаем</h2>
          <ul>
            <li>
              <h3>Выбираем цель</h3>
              <p>
                Определяем нишу и клиентов. Если уже продаёшь, находим, где
                прерывается разговор.
              </p>
            </li>
            <li>
              <h3>Разбираем диалоги</h3>
              <p>
                На созвонах обсуждаем конкретные реплики, возражения и варианты
                ответа.
              </p>
            </li>
            <li>
              <h3>Проверяем на деле</h3>
              <p>
                Ты пробуешь новый подход и присылаешь результат в Telegram.
                Ярослав даёт обратную связь.
              </p>
            </li>
          </ul>
          <p>
            При необходимости можно разобрать резюме и подготовиться к
            собеседованию.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
