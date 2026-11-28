import { AdminWorkspace } from "@/components/mentorship/admin-workspace";
import { pageMetadata } from "@/lib/seo";
export const metadata = {
  ...pageMetadata(
    "Управление менторством NWO",
    "Расписание созвонов и доступ участников.",
    "/mentorship/admin/",
  ),
  robots: { index: false, follow: false },
};
export default function MentorshipAdminPage() {
  return <AdminWorkspace />;
}
