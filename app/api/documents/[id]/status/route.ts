import { NextResponse, type NextRequest } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";
import { STATUS_META, type DocStatus } from "@/lib/documents/shared";
import { uploadDocumentFile } from "@/lib/documents/upload";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await guard("documents:read_all", "documents:read_division", "documents:create");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;
  const { id } = await params;

  const contentType = request.headers.get("content-type") ?? "";
  let toStatus = "";
  let note: string | null = null;
  let file: File | null = null;

  if (contentType.includes("multipart/form-data")) {
    const fd = await request.formData();
    toStatus = String(fd.get("status") ?? "").trim();
    note = String(fd.get("note") ?? "").trim() || null;
    const rawFile = fd.get("file");
    if (rawFile instanceof File && rawFile.size > 0) file = rawFile;
  } else {
    let body: { status?: unknown; note?: unknown };
    try {
      body = (await request.json()) as { status?: unknown; note?: unknown };
    } catch {
      return jsonError(400, "Payload tidak valid.");
    }
    toStatus = typeof body.status === "string" ? body.status.trim() : "";
    note = typeof body.note === "string" && body.note.trim() ? body.note.trim() : null;
  }

  if (!toStatus || !(toStatus in STATUS_META)) {
    return jsonError(422, "Status tujuan tidak valid.");
  }

  let uploaded: { path: string; name: string; size: number; mime: string } | null = null;
  if (file) {
    const up = await uploadDocumentFile(ctx, id, file);
    if ("error" in up) return jsonError(up.error.status, up.error.message);
    uploaded = up.ok;
  }

  const { data, error } = await ctx.supabase.rpc("transition_document", {
    p_document_id: id,
    p_to_status: toStatus as DocStatus,
    p_note: note,
    p_file_path: uploaded?.path ?? null,
    p_file_name: uploaded?.name ?? null,
    p_file_size: uploaded?.size ?? null,
    p_file_mime: uploaded?.mime ?? null,
  });

  if (error) {
    if (uploaded) await ctx.supabase.storage.from("documents").remove([uploaded.path]);
    return pgError(error);
  }

  return NextResponse.json({ document: data });
}
