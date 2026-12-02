import { NextResponse, type NextRequest } from "next/server";
import { guard, pgError } from "@/lib/api";
import { STATUS_META } from "@/lib/documents/shared";

export async function GET(request: NextRequest) {
  const auth = await guard("documents:read_all", "documents:read_division", "documents:create");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  const sp = request.nextUrl.searchParams;
  const status = sp.get("status");
  const q = sp.get("q")?.trim();

  let query = ctx.supabase
    .from("documents")
    .select(
      "id, title, doc_number, category, recipient, status, revision_no, file_name, file_size, created_at, updated_at, division:divisions(name), submitter:profiles!submitted_by(full_name)",
    )
    .order("updated_at", { ascending: false })
    .limit(100);

  if (status && status in STATUS_META) query = query.eq("status", status);
  if (q) query = query.or(`title.ilike.%${q}%,recipient.ilike.%${q}%,doc_number.ilike.%${q}%`);

  const { data, error } = await query;
  if (error) return pgError(error);
  return NextResponse.json({ documents: data });
}
