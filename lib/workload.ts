import "server-only";
import type { AuthContext } from "@/lib/auth/dal";

export type WorkloadStatus = "normal" | "warning" | "bottleneck";

export type DivisionWorkload = {
  division_id: string;
  division_code: string;
  division_name: string;
  sort_order: number;
  active_members: number;
  effective_capacity_weight: number;
  todo_tasks: number;
  in_progress_tasks: number;
  active_tasks: number;
  active_weight: number;
  overdue_tasks: number;
  critical_tasks: number;
  utilization_pct: number;
  workload_status: WorkloadStatus;
  is_bottleneck: boolean;
};

export type MemberWorkload = {
  user_id: string;
  full_name: string;
  email: string | null;
  role_code: string;
  division_id: string | null;
  division_code: string | null;
  division_name: string | null;
  active_tasks: number;
  active_weight: number;
  overdue_tasks: number;
  critical_tasks: number;
  member_capacity_weight: number;
  utilization_pct: number;
  is_overloaded: boolean;
};

export type OverCapacityAssessment = {
  assignee_id: string;
  full_name: string;
  current_active_weight: number;
  added_weight: number;
  projected_weight: number;
  capacity_weight: number;
  projected_utilization_pct: number;
  is_over_capacity: boolean;
  severity: "normal" | "warning" | "critical";
  message: string | null;
};

export const WORKLOAD_THRESHOLDS = {
  warningUtilizationPct: 65,
  bottleneckUtilizationPct: 85,
  bottleneckCriticalTasks: 3,
  bottleneckOverdueTasks: 2,
  memberCapacityWeight: 10,
} as const;

export async function getWorkloadReport(ctx: AuthContext, divisionFilter?: string | null) {
  const canAll = ctx.can("workload:read_all");
  const targetDivision = canAll ? (divisionFilter ?? null) : ctx.profile.divisionId;

  if (!canAll && !targetDivision) {
    return { data: { divisions: [] as DivisionWorkload[], members: [] as MemberWorkload[], bottlenecks: [] as DivisionWorkload[], thresholds: WORKLOAD_THRESHOLDS } };
  }

  let divQuery = ctx.supabase.from("v_division_workload").select("*").order("sort_order");
  let memQuery = ctx.supabase.from("v_member_workload").select("*").order("utilization_pct", { ascending: false });

  if (targetDivision) {
    divQuery = divQuery.eq("division_id", targetDivision);
    memQuery = memQuery.eq("division_id", targetDivision);
  }

  const [divRes, memRes] = await Promise.all([divQuery, memQuery]);
  const err = divRes.error ?? memRes.error;
  if (err) return { error: err };

  const divisions = (divRes.data ?? []) as DivisionWorkload[];
  const members = (memRes.data ?? []) as MemberWorkload[];
  const bottlenecks = divisions.filter((d) => d.is_bottleneck);

  return { data: { divisions, members, bottlenecks, thresholds: WORKLOAD_THRESHOLDS } };
}

export async function evaluateAssigneeCapacity(
  ctx: AuthContext,
  assigneeId: string,
  addedWeight: number,
  excludeTaskId?: string,
): Promise<OverCapacityAssessment | null> {
  const { data: profile } = await ctx.supabase
    .from("profiles")
    .select("id, full_name")
    .eq("id", assigneeId)
    .maybeSingle();

  if (!profile) return null;

  let taskQuery = ctx.supabase
    .from("tasks")
    .select("id, weight, status")
    .eq("assignee_id", assigneeId)
    .neq("status", "done");

  if (excludeTaskId) {
    taskQuery = taskQuery.neq("id", excludeTaskId);
  }

  const { data: activeTasks, error } = await taskQuery;
  if (error) return null;

  const currentWeight = (activeTasks ?? []).reduce((sum, t) => sum + Number(t.weight ?? 0), 0);
  const safeAdded = Math.max(0, Number(addedWeight) || 0);
  const projectedWeight = currentWeight + safeAdded;
  const capacityWeight = WORKLOAD_THRESHOLDS.memberCapacityWeight;
  const projectedPct = Math.round(((projectedWeight / Math.max(capacityWeight, 1)) * 100) * 10) / 10;

  const isOverCapacity = projectedWeight > capacityWeight;
  const severity: OverCapacityAssessment["severity"] =
    projectedWeight > capacityWeight
      ? "critical"
      : projectedPct >= WORKLOAD_THRESHOLDS.warningUtilizationPct
        ? "warning"
        : "normal";

  const message = isOverCapacity
    ? `Over-capacity: ${profile.full_name} akan memiliki bobot aktif ${projectedWeight}/${capacityWeight} (${projectedPct}%) jika tugas ini ditetapkan.`
    : severity === "warning"
      ? `Peringatan beban tinggi: ${profile.full_name} akan mencapai ${projectedWeight}/${capacityWeight} (${projectedPct}%).`
      : null;

  return {
    assignee_id: profile.id,
    full_name: profile.full_name,
    current_active_weight: currentWeight,
    added_weight: safeAdded,
    projected_weight: projectedWeight,
    capacity_weight: capacityWeight,
    projected_utilization_pct: projectedPct,
    is_over_capacity: isOverCapacity,
    severity,
    message,
  };
}
