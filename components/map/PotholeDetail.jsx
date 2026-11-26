"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ExternalLink, X } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/providers/ToastProvider";
import { POTHOLE_SOURCE_LABELS, getLabel } from "@/lib/constants";
import { formatDate, formatWardNumber } from "@/lib/format";

// Details of the pothole chosen on the map. Officers and admins can confirm or reject a detection here.
export default function PotholeDetail({ pothole, canReview, canCreateTicket = false, onClose, onReviewed }) {
  const toast = useToast();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function review(decision) {
    setBusy(decision);
    setError("");
    try {
      const response = await fetch(`/api/potholes/${pothole.potholeId}/review`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Could not save the decision.");
      } else {
        toast.success(`${pothole.potholeId} ${decision === "confirm" ? "confirmed. It now waits for a repair team." : "rejected."}`);
        onReviewed();
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    }
    setBusy("");
  }

  return (
    <Card data-testid="pothole-detail">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{pothole.potholeId}</h2>
          <p className="text-sm text-muted">{pothole.road}, {pothole.wardNumber ? formatWardNumber(pothole.wardNumber) : "ward unknown"}{pothole.wardName ? ` · ${pothole.wardName}` : ""}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close details" className="rounded-lg p-1.5 text-muted hover:bg-surface-muted">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <StatusBadge kind="severity" value={pothole.severity} />
        <StatusBadge kind="pothole" value={pothole.status} />
      </div>

      {pothole.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={pothole.image} alt={`Photo of ${pothole.potholeId}`} className="mt-3 max-h-48 w-full rounded-lg border border-border object-cover" />
      )}

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div><dt className="text-xs text-muted">Detected</dt><dd>{formatDate(pothole.detectedAt)}</dd></div>
        <div><dt className="text-xs text-muted">Source</dt><dd>{getLabel(POTHOLE_SOURCE_LABELS, pothole.source)}</dd></div>
        <div><dt className="text-xs text-muted">AI confidence</dt><dd>{pothole.confidence != null ? `${pothole.confidence}%` : "Not available"}</dd></div>
        <div><dt className="text-xs text-muted">Estimated size</dt><dd>{pothole.sizeLengthM != null ? `${pothole.sizeLengthM} m × ${pothole.sizeWidthM} m` : "Not available"}</dd></div>
        <div className="col-span-2"><dt className="text-xs text-muted">Location</dt><dd>{pothole.latitude}, {pothole.longitude}</dd></div>
      </dl>

      <a
        href={`https://www.google.com/maps?q=${pothole.latitude},${pothole.longitude}`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand underline-offset-2 hover:underline"
      >
        Open in Google Maps <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </a>

      {pothole.ticket && (
        <p className="mt-3 text-sm" data-testid="pothole-ticket">
          Repair ticket: <Link href={`/tickets/${pothole.ticket.ticketId}`} className="font-medium text-brand underline-offset-2 hover:underline">{pothole.ticket.ticketId}</Link>
        </p>
      )}
      {canCreateTicket && pothole.status === "confirmed" && !pothole.ticket && (
        <Link href={`/tickets/new?pothole=${pothole.potholeId}`} className="mt-3 inline-flex text-sm font-medium text-brand underline-offset-2 hover:underline" data-testid="create-ticket-link">
          Open a repair ticket
        </Link>
      )}

      {canReview && pothole.status === "detected" && (
        <div className="mt-4 border-t border-border pt-4">
          <p className="mb-2 text-sm font-medium">Is this a real pothole?</p>
          {error && <Alert tone="error" className="mb-2">{error}</Alert>}
          <div className="flex gap-2">
            <Button size="sm" onClick={() => review("confirm")} loading={busy === "confirm"} disabled={!!busy}>
              <Check className="h-4 w-4" aria-hidden="true" /> Confirm
            </Button>
            <Button size="sm" variant="secondary" onClick={() => review("reject")} loading={busy === "reject"} disabled={!!busy}>
              <X className="h-4 w-4" aria-hidden="true" /> Reject
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
