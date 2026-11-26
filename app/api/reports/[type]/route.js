import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { toCsv } from "@/lib/csv";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, reportQuerySchema } from "@/lib/validators";
import { buildReport } from "@/services/reportService";

// GET /api/reports/potholes?from=2026-08-01&to=2026-11-06&format=csv|json   (admins and officers)
export async function GET(request, { params }) {
  const { error } = await authorizeApi(PERMISSIONS.REPORTS_VIEW);
  if (error) return error;
  const { type } = await params;
  const q = new URL(request.url).searchParams;
  const parsed = reportQuerySchema.safeParse({ type, from: q.get("from") ?? undefined, to: q.get("to") ?? undefined, format: q.get("format") ?? undefined });
  if (!parsed.success) return NextResponse.json({ error: "Please fix the highlighted fields.", fieldErrors: getFieldErrors(parsed.error) }, { status: 400 });
  try {
    const report = await buildReport(parsed.data);
    if (parsed.data.format === "csv") {
      const name = `roadguard-${report.type}-${parsed.data.from || "start"}_to_${parsed.data.to || "today"}.csv`;
      return new NextResponse(toCsv(report.columns, report.rows), {
        headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store", "x-report-rows": String(report.total), "x-report-truncated": String(report.truncated) },
      });
    }
    return NextResponse.json(report, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("Report error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
