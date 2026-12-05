"use client";
import type { FC } from "react";
import type { LearnerDashboardClientProps } from "./types";
import { PublicSmartDemandSearch } from "../tutors/PublicSmartDemandSearch";
export type * from "./types";
// Home is the AI prompt only; the full list lives at /tutors ("Danh sách gia sư").
export const LearnerDashboardClient: FC<LearnerDashboardClientProps> = () => (
  <PublicSmartDemandSearch compact />
);
export default LearnerDashboardClient;
