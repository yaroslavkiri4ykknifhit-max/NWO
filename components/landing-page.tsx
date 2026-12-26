import { LandingMotion } from "@/components/landing-motion";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import {
  bootcampFaq,
  eventContactHref,
  eventProgram,
} from "@/lib/bootcamp-content";
import { siteConfig } from "@/lib/site-config";
import { MENTORSHIP_DAYS, MENTORSHIP_PRICE_USD } from "@/lib/mentorship";
import { SiteHeader, SiteFooter } from "@/components/site-shell";
import { TelegramCTA, StickyTelegramCTA } from "@/components/telegram-cta";

export function LandingPage() {
  return (
    <div className="nw-public">
      <SiteHeader />
      <LandingMotion>
        <main id="main-content">
          <section
            id="hero"
            className="nw-width nw-hero"
            aria-labelledby="nw-title"
          >
            <div className="nw-copy">
              <div className="nw-label">New Way Out</div>
              <h1 id="nw-title">
                Научись
                <br />
                продавать<span>.</span>
              </h1>
              <p>
                От первого «алло» до сделки. Разбираем, как начать разговор,
                назвать цену и ответить на&nbsp;«дорого».
              </p>
              <div className="nw-actions">
                <TelegramCTA placement="hero" />
                <a href="#formats" className="nw-button nw-outline">
                  Выбрать обучение
                </a>
              </div>
            </div>
            <Image
              className="nw-portrait"
              alt=""
              src="/art/call.webp"
              width={1402}
              height={1122}
              preload
            />
          </section>

          <section id="formats" className="nw-width nw-formats">
            <h2>Форматы обучения</h2>
            <div className="nw-options">
              <Link
                className="nw-option"
                href="/free/"
                data-program-link="Открытая база"
              >
                <span aria-hidden className="nw-print nw-horn" />
                <span className="nw-tag">Без регистрации</span>
                <h3>Бесплатный курс</h3>
                <p>
                  Начни с основ. Уроки о первом контакте, вопросах клиенту и
                  подаче предложения.
                </p>
                <span className="nw-more">Открыть курс</span>
              </Link>
              <Link
                className="nw-option"
                href="/mentorship/"
                data-program-link="Менторство"
              >
                <span aria-hidden className="nw-print nw-shake" />
                <span className="nw-tag">
                  ${MENTORSHIP_PRICE_USD} за {MENTORSHIP_DAYS} дней
                </span>
                <h3>Менторство</h3>
                <p>
                  Работай с Ярославом один на один. Вместе выберете нишу и
                  разберёте твои звонки и переписки.
                </p>
                <span className="nw-more">Как проходит менторство</span>
              </Link>
            </div>
          </section>

          <section data-reveal id="program" className="nw-width nw-split">
            <div>
              <h2>Что разберём</h2>
              <p>Пять этапов разговора с клиентом</p>
              <span className="nw-print nw-phone" aria-hidden />
            </div>
            <div className="nw-list">
              {eventProgram.map((item, index) => (
                <details key={item.tag} open={index === 0}>
                  <summary>
                    {item.title}
                    <Plus aria-hidden />
                  </summary>
                  <ul>
                    {item.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </details>
              ))}
              <Link className="nw-button nw-dark" href="/free/#first-lesson">
                Открыть первый урок
              </Link>
            </div>
          </section>

          <section data-reveal id="host" className="nw-author">
            <div className="nw-width nw-split">
              <div>
                <div className="nw-label">Автор NWO</div>
                <h2>
                  Ярослав
                  <br />
                  Киричук
                </h2>
              </div>
              <div>
                <blockquote>
                  «Мои первые звонки были неуверенными, а цену я называл
                  извиняющимся тоном».
                </blockquote>
                <p>
                  Я долго думал, что для сделки надо лучше рассказывать о
                  продукте. А потом стал спрашивать, что у клиента сейчас не
                  получается и сколько он на этом теряет. С этого и начались
                  нормальные разговоры.
                </p>
                <Link href="/blog/how-i-made-11k/" className="nw-more">
                  Как я пришёл в продажи
                </Link>
              </div>
            </div>
          </section>

          <section id="faq" className="nw-width nw-split">
            <div>
              <h2>Частые вопросы</h2>
              <a
                className="nw-more"
                href={siteConfig.telegramContactUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Задать вопрос Ярославу
              </a>
            </div>
            <div className="nw-list">
              {bootcampFaq.map((item) => (
                <details key={item.question}>
                  <summary>
                    {item.question}
                    <Plus aria-hidden />
                  </summary>
                  <p>{item.answer}</p>
                  {item.question.includes("эфира") && (
                    <a
                      className="nw-more"
                      href={eventContactHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Узнать дату эфира
                    </a>
                  )}
                </details>
              ))}
            </div>
          </section>
          <section id="pricing" className="nw-width nw-invite">
            <div>
              <h2>NWO в Telegram</h2>
              <p>
                Разборы диалогов, опыт участников и новости о наборе на
                менторство.
              </p>
              <TelegramCTA placement="midpage" />
            </div>
            <span className="nw-print nw-plane" aria-hidden />
          </section>
        </main>
      </LandingMotion>
      <SiteFooter />
      <StickyTelegramCTA />
    </div>
  );
}
