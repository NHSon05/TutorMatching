import { http } from "./http";

export interface TutorTodaySession {
  sessionId: string;
  hireRequestId: string;
  learnerName: string;
  subjectName: string | null;
  teachingMode: string;
  startTime: string;
  endTime: string;
  status: "SCHEDULED" | "ATTENDED" | "CONFIRMED" | string;
}

export interface TutorOverview {
  activeLearners: number;
  pendingRequests: number;
  newOpportunities: number;
  paymentsToConfirm: number;
  sessionsToComplete: number;
  hasBankAccount: boolean;
  todaySessions: TutorTodaySession[];
}

export interface TutorBankAccount {
  bankCode: string;
  accountNumber: string;
  accountName: string;
}

export async function getTutorOverview(
  signal?: AbortSignal
): Promise<TutorOverview> {
  return (await http.get<TutorOverview>("/tutor/overview", { signal })).data;
}

export async function getTutorBankAccount(
  signal?: AbortSignal
): Promise<TutorBankAccount | null> {
  const { data } = await http.get<{ account: TutorBankAccount | null }>(
    "/tutor/bank-account",
    { signal }
  );
  return data.account;
}

export async function saveTutorBankAccount(
  body: TutorBankAccount
): Promise<void> {
  await http.put("/tutor/bank-account", body);
}
