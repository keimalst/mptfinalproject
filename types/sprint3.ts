export type TaskStatus = "todo" | "in_progress" | "review" | "blocked" | "done";
export type TaskPriority = "low" | "medium" | "high" | "critical" | "urgent";

export interface ProfileSummary {
  id: string;
  full_name: string;
  email?: string | null;
  role_code?: string;
  division_id?: string | null;
}

export interface EventMilestone {
  id: string;
  title: string;
  description: string | null;
  milestone_type: "deadline" | "plenary" | "event_day" | "evaluation";
  start_at: string;
  end_at: string | null;
  location: string | null;
  division_id: string | null;
  is_critical: boolean;
  created_by: string;
  created_at: string;
}

export interface LPJReportPayload {
  period_start: string;
  period_end: string;
  division_id?: string;
  executive_summary: string;
  recommendations: string;
}
