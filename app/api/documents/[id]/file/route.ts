import { NextResponse, type NextRequest } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await guard("documents:read_all", "documents:read_division", "documents:create");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;
  const { id } = await params;

  const { data: doc, error } = await ctx.supabase
    .from("documents")
    .select("id, file_path")
    .eq("id", id)
    .maybeSingle();

  if (error) return pgError(error);
  if (!doc) return jsonError(404, "Dokumen tidak ditemukan atau akses ditolak.");

  const { data: signed, error: signErr } = await ctx.supabase.storage
    .from("documents")
    .createSignedUrl(doc.file_path, 60);

  if (signErr || !signed?.signedUrl) {
    return jsonError(500, "Gagal membuat tautan unduhan sementara.");
  }

  return NextResponse.redirect(signed.signedUrl, { status: 302 });
}
