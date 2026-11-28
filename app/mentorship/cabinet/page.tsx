import { MemberWorkspace } from "@/components/mentorship/member-workspace";
import { pageMetadata } from "@/lib/seo";
export const metadata = {
  ...pageMetadata(
    "Кабинет менторства NWO",
    "Личный кабинет участника: запись на индивидуальные созвоны с Ярославом.",
    "/mentorship/cabinet/",
  ),
  robots: { index: false, follow: false },
};
export default function MentorshipCabinetPage() {
  return <MemberWorkspace />;
}
