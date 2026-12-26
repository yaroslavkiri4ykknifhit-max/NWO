import { JsonLd, pageMetadata } from "@/lib/seo";
import { bootcampFaq } from "@/lib/bootcamp-content";

import { LandingPage } from "@/components/landing-page";

export const metadata = pageMetadata(
  "Обучение продажам с нуля и личное менторство",
  "NWO с Ярославом Киричуком: продажи, переговоры и коммуникация. Бесплатный курс, менторство и разборы диалогов в Telegram.",
  "/",
);

export default function Home() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: bootcampFaq.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: { "@type": "Answer", text: item.answer },
          })),
        }}
      />
      <LandingPage />
    </>
  );
}
