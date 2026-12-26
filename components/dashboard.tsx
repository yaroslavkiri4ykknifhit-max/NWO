"use client";

import { UserProfile } from "@/lib/sheets-api";

interface DashboardProps {
  courseName: string;
  modulesCount: number;
  lessonsCount: number;
  completedCount: number;
  onStartLearning: () => void;
  user?: UserProfile | null;
}

export function Dashboard({
  courseName,
  modulesCount,
  lessonsCount,
  completedCount,
  onStartLearning,
}: DashboardProps) {
  const progress = lessonsCount
    ? Math.min(100, Math.round((completedCount / lessonsCount) * 100))
    : 0;
  return (
    <main className="flex-1 overflow-y-auto">
      <div className="course-welcome">
        <span className="site-eyebrow">Бесплатный курс</span>
        <h1>{courseName}</h1>
        <p>
          Выбери урок в оглавлении или проходи курс по порядку. Нажми «Завершить
          урок», чтобы сохранить прогресс в этом браузере.
        </p>
        <button onClick={onStartLearning} className="nw-button nw-orange">
          {completedCount >= lessonsCount
            ? "Повторить с начала"
            : completedCount
              ? "Продолжить обучение"
              : "Открыть первый урок"}
        </button>
        <div className="course-progress-grid">
          <section className="course-progress-card">
            <span>Твой прогресс</span>
            <strong>{progress}%</strong>
            <div
              className="course-progress-bar"
              role="progressbar"
              aria-label="Прогресс курса"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${progress}%` }} />
            </div>
            <p>
              Пройдено уроков — {completedCount} из {lessonsCount}
            </p>
          </section>
          <section className="course-progress-card">
            <span>Всего уроков</span>
            <strong>{lessonsCount}</strong>
            <p>Тематических блоков — {modulesCount}</p>
            <p>Свой темп. Без дедлайнов.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
