"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { currentMentorshipConfig, mentorshipRequest, type MentorshipConfig } from "@/lib/mentorship";
import { LegalDocumentView } from "./legal-document";

export function MentorshipLegalPage({ kind }: { kind: "offer" | "privacy" }) {
  const [config, setConfig] = useState<MentorshipConfig | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setError("");
    let active = true;
    mentorshipRequest<MentorshipConfig>("mentorship_config")
      .then((data) => {
        if (active) setConfig(kind === "offer" ? currentMentorshipConfig(data) : data);
      })
      .catch((reason) => {
        if (active) setError(reason.message);
      });
    return () => {
      active = false;
    };
  }, [attempt, kind]);
  const document = config?.documents?.[kind];
  return (
    <div className="checkout-legal-page site-container">
      <Link href="/mentorship/buy/" className="site-text-link">
        Вернуться к оформлению
      </Link>
      <h1>{kind === "offer" ? "Условия менторства" : "Обработка данных"}</h1>
      {document ? (
        <LegalDocumentView document={document} />
      ) : (
        <div className="checkout-notice" role="status">
          {error ||
            config?.message ||
            (config
              ? "Документ пока недоступен."
              : "Загружаем актуальные условия…")}
          {(error || config) && (
            <button
              type="button"
              className="checkout-secondary"
              onClick={() => {
                setConfig(null);
                setAttempt((n) => n + 1);
              }}
            >
              Загрузить повторно
            </button>
          )}
        </div>
      )}
    </div>
  );
}
