import { pageMetadata } from "@/lib/seo";

export const metadata = {
  ...pageMetadata(
    "Вход для участников NWO Black",
    "Личный кабинет для действующих участников курса.",
    "/premium/",
  ),
  robots: { index: false, follow: false },
};

export default function PremiumLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
