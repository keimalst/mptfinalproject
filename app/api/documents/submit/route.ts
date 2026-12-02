import { NextResponse, type NextRequest } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";
import { validateMeta } from "@/lib/documents/shared";
import { uploadDocumentFile } from "@/lib/documents/upload";

export async function POST(request: NextRequest) {
  const auth = await guard("documents:create");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError(400, "Request harus berupa multipart/form-data.");
  }

  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const recipient = String(formData.get("recipient") ?? "").trim();
  const docNumber = String(formData.get("doc_number") ?? "").trim() || null;
  const description = String(formData.get("description") ?? "").trim() || null;
  const intent = String(formData.get("intent") ?? "submit");
  const file = formData.get("file");

  const metaErrors = validateMeta({ title, category, recipient });
  if (Object.keys(metaErrors).length > 0) {
    return jsonError(422, Object.values(metaErrors)[0] ?? "Metadata dokumen tidak valid.", { fields: metaErrors });
  }
  if (!(file instanceof File)) {
    return jsonError(422, "Berkas dokumen wajib dilampirkan.");
  }

  const documentId = crypto.randomUUID();
  const upload = await uploadDocumentFile(ctx, documentId, file);
  if ("error" in upload) {
    return jsonError(upload.error.status, upload.error.message);
  }

  const { data: inserted, error: insertErr } = await ctx.supabase
    .from("documents")
    .insert({
      id: documentId,
      title,
      doc_number: docNumber,
      category,
      recipient,
      description,
      submitted_by: ctx.profile.id,
      file_path: upload.ok.path,
      file_name: upload.ok.name,
      file_size: upload.ok.size,
      file_mime: upload.ok.mime,
    })
    .select("*")
    .single();

  if (insertErr) {
    await ctx.supabase.storage.from("documents").remove([upload.ok.path]);
    return pgError(insertErr);
  }

  if (intent === "submit") {
    const { data: transitioned, error: transErr } = await ctx.supabase.rpc("transition_document", {
      p_document_id: documentId,
      p_to_status: "submitted",
      p_note: "Dokumen diajukan",
    });
    if (transErr) return pgError(transErr);
    return NextResponse.json({ id: documentId, document: transitioned }, { status: 201 });
  }

  return NextResponse.json({ id: documentId, document: inserted }, { status: 201 });
}
