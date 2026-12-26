"use client";

import { ProgramIntro, CourseLoading } from "@/components/program-intro";

import { useEffect, useState } from "react";
import { CourseHeader } from "@/components/course-header";
import { Dashboard } from "@/components/dashboard";
import { LessonSidebar } from "@/components/lesson-sidebar";
import { LessonViewer } from "@/components/lesson-viewer";
import {
  CourseData,
  fetchPublicCourseData,
  getLocalFreeProgress,
  saveLocalFreeProgress,
} from "@/lib/sheets-api";

export default function FreeCoursePage() {
  const [resume, setResume] = useState(false);
  const [started, setStarted] = useState(false);
  const [progressError, setProgressError] = useState("");
  const [courseData, setCourseData] = useState<CourseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentModuleId, setCurrentModuleId] = useState("");
  const [currentLessonId, setCurrentLessonId] = useState("");
  const [completedLessons, setCompletedLessons] = useState<string[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    setCompletedLessons(getLocalFreeProgress());

    const handleResize = () => setIsSidebarOpen(window.innerWidth >= 1024);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const loadCourseData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPublicCourseData();
      setCourseData(data);
      const firstModule = data.modules.find(
        (module) => module.lessons.length > 0,
      );
      const directStart = window.location.hash === "#first-lesson";
      setCurrentModuleId(directStart ? firstModule?.id || "" : "");
      setCurrentLessonId(directStart ? firstModule?.lessons[0].id || "" : "");
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Не удалось загрузить бесплатный курс",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCourseData();
  }, []);

  useEffect(() => {
    const openFirstLesson = () => {
      if (window.location.hash !== "#first-lesson") return;
      setStarted(true);
      const firstModule = courseData?.modules.find(
        (module) => module.lessons.length > 0,
      );
      if (firstModule) {
        setCurrentModuleId(firstModule.id);
        setCurrentLessonId(firstModule.lessons[0].id);
      }
    };
    openFirstLesson();
    window.addEventListener("hashchange", openFirstLesson);
    return () => window.removeEventListener("hashchange", openFirstLesson);
  }, [courseData]);

  const nextModule =
    courseData?.modules.find((module) =>
      module.lessons.some((lesson) => !completedLessons.includes(lesson.id)),
    ) ?? courseData?.modules.find((module) => module.lessons.length);
  const nextLesson =
    nextModule?.lessons.find(
      (lesson) => !completedLessons.includes(lesson.id),
    ) ?? nextModule?.lessons[0];

  useEffect(() => {
    if (!resume || !nextModule || !nextLesson) return;
    setCurrentModuleId(nextModule.id);
    setCurrentLessonId(nextLesson.id);
    setResume(false);
  }, [resume, nextModule, nextLesson]);

  if (!started)
    return (
      <ProgramIntro
        resume={completedLessons.length > 0}
        onStart={() => {
          setResume(true);
          setStarted(true);
        }}
        onOverview={() => setStarted(true)}
      />
    );

  if (loading) {
    return <CourseLoading />;
  }

  if (error) {
    return (
      <div className="course-state min-h-screen flex flex-col items-center justify-center bg-background gap-4 p-4 text-center">
        <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center text-2xl">
          ⚠️
        </div>
        <h1 className="text-xl font-semibold text-foreground">
          Курс временно недоступен
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">{error}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={loadCourseData}
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground cursor-pointer"
          >
            Повторить
          </button>
          <a
            href="/"
            className="rounded-xl bg-secondary px-5 py-2.5 text-sm font-semibold text-secondary-foreground"
          >
            На главную
          </a>
        </div>
      </div>
    );
  }

  if (!courseData || courseData.modules.length === 0) {
    return (
      <div className="course-state min-h-screen flex flex-col items-center justify-center bg-background gap-4 p-4 text-center">
        <h1 className="text-2xl font-semibold text-foreground">
          Материалы пока недоступны
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Материалы скоро появятся. Пока можно посмотреть программы или задать
          вопрос Ярославу в Telegram.
        </p>
        <a
          href="/"
          className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
        >
          Вернуться на главную
        </a>
      </div>
    );
  }

  const modulesWithCompletion = courseData.modules.map((module) => ({
    ...module,
    lessons: module.lessons.map((lesson) => ({
      ...lesson,
      completed: completedLessons.includes(lesson.id),
    })),
  }));

  const currentModule = courseData.modules.find(
    (module) => module.id === currentModuleId,
  );
  const currentLesson = currentModule?.lessons.find(
    (lesson) => lesson.id === currentLessonId,
  );
  const allLessons = courseData.modules.flatMap((module) => module.lessons);
  const currentIndex = allLessons.findIndex(
    (lesson) => lesson.id === currentLessonId,
  );
  const hasNext = currentIndex >= 0 && currentIndex < allLessons.length - 1;

  const handleSelectLesson = (moduleId: string, lessonId: string) => {
    setCurrentModuleId(moduleId);
    setCurrentLessonId(lessonId);
  };

  const handleCompleteLesson = () => {
    if (!completedLessons.includes(currentLessonId)) {
      const updated = [...completedLessons, currentLessonId];
      setCompletedLessons(updated);
      try {
        saveLocalFreeProgress(updated);
        setProgressError("");
      } catch {
        setProgressError(
          "Браузер не разрешил сохранить прогресс. Он останется доступен, пока открыта эта страница.",
        );
      }
    }
  };

  const handleNextLesson = () => {
    if (!hasNext) return;
    const nextLesson = allLessons[currentIndex + 1];
    const nextModule = courseData.modules.find((module) =>
      module.lessons.some((lesson) => lesson.id === nextLesson.id),
    );
    if (nextModule) handleSelectLesson(nextModule.id, nextLesson.id);
  };

  return (
    <div className="learning-shell flex flex-col overflow-hidden">
      <CourseHeader
        courseName={courseData.name}
        onToggleSidebar={() => setIsSidebarOpen((open) => !open)}
        isSidebarOpen={isSidebarOpen}
        showUser={false}
        backHref="/"
        backLabel="На главную"
        onClickLogo={() => {
          setCurrentModuleId("");
          setCurrentLessonId("");
        }}
      />
      {progressError && (
        <p role="status" className="px-4 py-2 text-sm text-white bg-amber-950">
          {progressError}
        </p>
      )}
      <div className="flex flex-1 overflow-hidden relative">
        <LessonSidebar
          modules={modulesWithCompletion}
          currentLessonId={currentLessonId}
          onSelectLesson={handleSelectLesson}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />
        {currentLesson && currentModule ? (
          <LessonViewer
            title={currentLesson.title}
            moduleName={currentModule.title}
            textContent={currentLesson.textContent}
            videoUrl={currentLesson.videoUrl}
            onComplete={handleCompleteLesson}
            isCompleted={completedLessons.includes(currentLessonId)}
            onNext={handleNextLesson}
            hasNext={hasNext}
          />
        ) : (
          <Dashboard
            courseName={courseData.name}
            modulesCount={courseData.modules.length}
            lessonsCount={allLessons.length}
            completedCount={
              allLessons.filter((lesson) =>
                completedLessons.includes(lesson.id),
              ).length
            }
            onStartLearning={() => setResume(true)}
          />
        )}
      </div>
    </div>
  );
}
