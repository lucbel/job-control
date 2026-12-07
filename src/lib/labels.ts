import type {
  ATTACHMENT_KINDS,
  CONTRACT_TIME_TYPES,
  CONTRACT_TYPES,
  FEEDBACK_SOURCES,
  INTERVIEW_FORMATS,
  INTERVIEW_RESULTS,
  INTERVIEW_TYPES,
  PROCESS_STATUSES,
  WFH_POLICIES,
} from "@/db/schema";

type Labels<T extends readonly string[]> = Record<T[number], string>;

export const statusLabels: Labels<typeof PROCESS_STATUSES> = {
  saved: "Saved",
  applied: "Applied",
  in_review: "In review",
  interviewing: "Interviewing",
  technical_test: "Technical test",
  offer_received: "Offer received",
  negotiating: "Negotiating",
  hired: "Hired",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
  offer_closed: "Offer closed",
};

export const statusColors: Labels<typeof PROCESS_STATUSES> = {
  saved: "bg-slate-100 text-slate-700",
  applied: "bg-blue-100 text-blue-800",
  in_review: "bg-indigo-100 text-indigo-800",
  interviewing: "bg-violet-100 text-violet-800",
  technical_test: "bg-amber-100 text-amber-800",
  offer_received: "bg-emerald-100 text-emerald-800",
  negotiating: "bg-teal-100 text-teal-800",
  hired: "bg-green-600 text-white",
  rejected: "bg-red-100 text-red-800",
  withdrawn: "bg-zinc-200 text-zinc-700",
  offer_closed: "bg-zinc-200 text-zinc-700",
};

export const contractTypeLabels: Labels<typeof CONTRACT_TYPES> = {
  freelance: "Freelance",
  contract: "Contract",
};

export const contractTimeTypeLabels: Labels<typeof CONTRACT_TIME_TYPES> = {
  full_time: "Full time",
  partial: "Part time",
};

export const wfhPolicyLabels: Labels<typeof WFH_POLICIES> = {
  remote: "Remote",
  hybrid: "Hybrid",
  on_site: "On-site",
};

export const interviewTypeLabels: Labels<typeof INTERVIEW_TYPES> = {
  screening: "HR / screening",
  technical: "Technical",
  take_home: "Take-home / case study",
  manager: "Manager",
  culture: "Culture / team",
  final: "Final",
};

export const interviewFormatLabels: Labels<typeof INTERVIEW_FORMATS> = {
  video: "Video call",
  phone: "Phone",
  on_site: "On-site",
};

export const interviewResultLabels: Labels<typeof INTERVIEW_RESULTS> = {
  pending: "Pending",
  passed: "Passed",
  failed: "Not passed",
};

export const feedbackSourceLabels: Labels<typeof FEEDBACK_SOURCES> = {
  company: "Company",
  recruiter: "Recruiter",
  own: "My own notes",
};

export const attachmentKindLabels: Labels<typeof ATTACHMENT_KINDS> = {
  cv: "CV",
  cover_letter: "Cover letter",
  job_description: "Job description",
  other: "Other",
};
