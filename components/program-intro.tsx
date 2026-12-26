"use client";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { BrandMark } from "@/components/brand";

export function ProgramIntro({
  onStart,
  onOverview,
  resume,
}: {
  onStart: () => void;
  onOverview: () => void;
  resume: boolean;
}) {
  return (
    <div className="nw-public">
      <SiteHeader />
      <main id="main-content" className="nw-width">
        <section className="nw-sub">
          <div>
            <div className="nw-label">Без регистрации</div>
            <h1>
              Бесплатный
              <br />
              курс<span>.</span>
            </h1>
            <p>
              Разберись, как выйти на клиента и предложить то, что ему нужно.
              Проходи уроки в своём темпе. Прогресс останется в этом браузере.
            </p>
            <div className="nw-actions">
              <button className="nw-button nw-orange" onClick={onStart}>
                {resume ? "Продолжить курс" : "Начать курс"}
              </button>
              <button className="nw-button nw-outline" onClick={onOverview}>
                Мой прогресс
              </button>
            </div>
          </div>
          <span className="nw-print nw-horn" aria-hidden />
        </section>
        <section className="nw-syllabus">
          <h2>Чему научишься</h2>
          <ul>
            <li>
              <h3>Начинать разговор</h3>
              <p>Объясни за пару фраз, зачем звонишь и чем можешь помочь.</p>
            </li>
            <li>
              <h3>Задавать вопросы</h3>
              <p>Узнай, что клиент уже пробовал и что хочет изменить.</p>
            </li>
            <li>
              <h3>Делать предложение</h3>
              <p>
                Покажи, как твой продукт решает задачу конкретного человека.
              </p>
            </li>
          </ul>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
export function CourseLoading({
  label = "Открываем материалы",
}: {
  label?: string;
}) {
  return (
    <div className="course-loading" role="status" aria-live="polite">
      <BrandMark />
      <Loader2 size={24} className="animate-spin" />
      <p>{label}</p>
      <Link href="/">На главную</Link>
    </div>
  );
}
