import { Shell } from "@/components/ui";
import { requireCompany } from "@/lib/auth";
import { menu } from "@/lib/menu";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireCompany();
  return <Shell user={user} {...menu(user)}>{children}</Shell>;
}
