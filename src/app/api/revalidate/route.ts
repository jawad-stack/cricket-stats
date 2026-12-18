import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const secret =
    process.env.REVALIDATE_SECRET?.trim() || process.env.ADMIN_SECRET?.trim();
  const provided = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");

  if (!secret || provided !== secret) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  revalidateTag("data");
  revalidatePath("/", "layout");
  return NextResponse.json(
    { ok: true, revalidated: true, tag: "data" },
    { status: 200, headers: { "X-Robots-Tag": "noindex, nofollow" } }
  );
}
