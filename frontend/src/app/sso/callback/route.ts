import type { NextRequest } from "next/server";
import { irPara } from "@/lib/sso";

/** O portal pode ter o callback registado como /sso/callback, como noutros painéis: segue para a rota verdadeira. */
export function GET(req: NextRequest) {
  return irPara(`/api/auth/sso/callback${req.nextUrl.search}`);
}
