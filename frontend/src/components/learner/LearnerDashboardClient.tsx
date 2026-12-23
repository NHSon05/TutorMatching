"use client";
import { PublicSmartDemandSearch } from "../tutors/PublicSmartDemandSearch";
export type * from "./types";
// Home is the AI prompt only; the full list lives at /tutors ("Danh sách gia sư").
export const LearnerDashboardClient = () => (
  <PublicSmartDemandSearch compact />
);
export default LearnerDashboardClient;
