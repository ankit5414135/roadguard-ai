import { Download } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import PrintButton from "@/components/reports/PrintButton";
import { inputClasses } from "@/components/ui/Input";
import { formatDateTime } from "@/lib/format";
import { getFieldErrors, REPORT_TYPES, reportQuerySchema } from "@/lib/validators";
import { buildReport, MAX_ROWS, REPORTS } from "@/services/reportService";

export const metadata = { title: "Reports" };
const PREVIEW = 25;

// The form is an ordinary GET form: the chosen report and dates are in the URL, so the page can be bookmarked and works without JavaScript.
export default async function ReportsPage({ searchParams }) {
  const params = await searchParams;
  const one = (k) => (Array.isArray(params[k]) ? params[k][0] : params[k]);
  const chosen = one("type");
  const parsed = chosen ? reportQuerySchema.safeParse({ type: chosen, from: one("from"), to: one("to") }) : null;
  const errors = parsed && !parsed.success ? getFieldErrors(parsed.error) : {};
  const report = parsed?.success ? await buildReport(parsed.data) : null;
  const query = parsed?.success ? new URLSearchParams({ ...(parsed.data.from ? { from: parsed.data.from } : {}), ...(parsed.data.to ? { to: parsed.data.to } : {}), format: "csv" }).toString() : "";

  return (
    <>
      <div className="print:hidden">
        <PageHeader title="Reports" description="Pick a report and a date range. Download it as a spreadsheet (CSV) or print it." />
        <Card className="mb-6">
          <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="report-form">
            <label className="text-sm font-medium">Report
              <select name="type" defaultValue={chosen || ""} className={`${inputClasses} mt-1`} required>
                <option value="" disabled>Choose a report</option>
                {REPORT_TYPES.map((t) => <option key={t} value={t}>{REPORTS[t].title}</option>)}
              </select>
              {errors.type && <span className="mt-1 block text-xs text-red-600 dark:text-red-400" role="alert">{errors.type}</span>}
            </label>
            <label className="text-sm font-medium">From
              <input type="date" name="from" defaultValue={one("from") || ""} className={`${inputClasses} mt-1`} />
              {errors.from && <span className="mt-1 block text-xs text-red-600 dark:text-red-400" role="alert">{errors.from}</span>}
            </label>
            <label className="text-sm font-medium">To
              <input type="date" name="to" defaultValue={one("to") || ""} className={`${inputClasses} mt-1`} />
              {errors.to && <span className="mt-1 block text-xs text-red-600 dark:text-red-400" role="alert">{errors.to}</span>}
            </label>
            <div className="flex items-end"><Button type="submit">Create report</Button></div>
          </form>
          <p className="mt-3 text-xs text-muted">Leave the dates empty to include everything. The date used depends on the report (detected, received, opened or planned for).</p>
        </Card>
      </div>

      {!chosen && <Card><p className="text-sm text-muted" data-testid="report-empty">Choose a report above to see it here.</p></Card>}

      {report && (
        <section aria-label={`${report.title} report`} data-testid="report">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold" data-testid="report-title">{report.title} report</h2>
              <p className="text-sm text-muted" data-testid="report-period">
                {report.dateLabel}: {report.period.from || "the beginning"} to {report.period.to || "today"} · {report.total} row{report.total === 1 ? "" : "s"} · Created {formatDateTime(report.generatedAt)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 print:hidden">
              <Button plain href={`/api/reports/${report.type}?${query}`} download data-testid="download-csv"><Download className="h-4 w-4" aria-hidden="true" /> Download CSV</Button>
              <PrintButton />
            </div>
          </div>
          {report.truncated && <Alert tone="info" className="mb-4">This report has more than {MAX_ROWS} rows, so only the newest {MAX_ROWS} are included. Choose a shorter date range to see the rest.</Alert>}
          {report.total === 0 ? (
            <Card><p className="text-sm text-muted" data-testid="report-none">No records in this period.</p></Card>
          ) : (
            <Card className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm" data-testid="report-table">
                  <thead><tr className="text-xs text-muted">{report.columns.map((c) => <th key={c.key} className="whitespace-nowrap px-3 py-2 font-medium">{c.label}</th>)}</tr></thead>
                  <tbody>
                    {report.rows.map((r, i) => (
                      <tr key={i} className={`border-t border-border ${i >= PREVIEW ? "hidden print:table-row" : ""}`}>
                        {report.columns.map((c) => <td key={c.key} className="px-3 py-2 align-top">{r[c.key] === "" || r[c.key] == null ? "" : String(r[c.key])}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {report.total > PREVIEW && <p className="border-t border-border px-3 py-2 text-xs text-muted print:hidden" data-testid="report-more">Showing the first {PREVIEW} of {report.total} rows. The download and the printout contain all {report.total}.</p>}
            </Card>
          )}
        </section>
      )}
    </>
  );
}
