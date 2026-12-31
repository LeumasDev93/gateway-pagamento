import type { Environment, PaymentStatus } from "./util";

export type Payment = {
  reference: string;
  status: PaymentStatus;
  message: string | null;
  amount: number;
  currency: string;
  description: string | null;
  merchantRef: string;
  environment: Environment;
  simulator: boolean;
  sispRef: string;
  sispTransactionId: string | null;
  panMasked: string | null;
  email: string;
  createdAt: string;
  paidAt: string | null;
  refundedAt: string | null;
  companyName: string;
  clientName: string;
};
export type Total = { status: PaymentStatus; count: number; total: number };
export type PaymentsPage = { totals: Total[]; rows: Payment[]; more: boolean };
export type PanelUser = { id: string; name: string; email: string; role: string; active: boolean };
