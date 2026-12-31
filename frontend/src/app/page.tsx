import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";

export default async function Home() {
  redirect((await requireUser()).role === "GESTOR" ? "/gestor" : "/painel");
}
