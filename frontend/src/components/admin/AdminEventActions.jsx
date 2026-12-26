"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Trash2, XCircle } from "lucide-react";
import Button from "@/components/ui/Button";
import {
  deleteAdminEvent,
  updateAdminEventPublishingStatus,
} from "@/services/admin.service";

export default function AdminEventActions({ event, onUpdated, onDeleted }) {
  const [busyAction, setBusyAction] = useState("");
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState("");

  if (!event) return null;

  const handlePublishingStatus = async (publishingStatus) => {
    if (busyAction) return;

    setError("");
    setBusyAction(publishingStatus);

    try {
      const data = await updateAdminEventPublishingStatus(
        event.id,
        publishingStatus,
      );
      onUpdated?.(data.event, data.message);
    } catch (updateError) {
      setError(updateError?.message ?? "Unable to update this event. Please try again.");
    } finally {
      setBusyAction("");
    }
  };

  const handleDelete = async () => {
    if (busyAction) return;

    setError("");
    setBusyAction("delete");

    try {
      const data = await deleteAdminEvent(event.id);
      setIsConfirming(false);
      onDeleted?.(event.id, data.message ?? "Event deleted successfully.");
    } catch (deleteError) {
      setError(deleteError?.message ?? "Unable to delete this event. Please try again.");
    } finally {
      setBusyAction("");
    }
  };

  const isPublished = event.publishingStatus === "published";

  return (
    <div className="space-y-2">
      <div className="grid gap-2">
        {!isPublished ? (
          <Button
            type="button"
            size="sm"
            onClick={() => handlePublishingStatus("published")}
            disabled={Boolean(busyAction)}
            aria-label={`Publish Event ${event.title}`}
            className="w-full"
          >
            {busyAction === "published" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
            {busyAction === "published" ? "Publishing..." : "Publish Event"}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handlePublishingStatus("hidden")}
            disabled={Boolean(busyAction)}
            aria-label={`Hide Event ${event.title}`}
            className="w-full border-danger/30 text-danger hover:border-danger hover:bg-danger-tint hover:text-danger"
          >
            {busyAction === "hidden" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <XCircle className="size-4" aria-hidden="true" />
            )}
            {busyAction === "hidden" ? "Hiding..." : "Hide Event"}
          </Button>
        )}
      </div>

      {!isConfirming ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setError("");
            setIsConfirming(true);
          }}
          disabled={Boolean(busyAction)}
          aria-label={`Delete Event ${event.title}`}
          className="w-full border-danger/30 text-danger hover:border-danger hover:bg-danger-tint hover:text-danger"
        >
          <Trash2 className="size-4" aria-hidden="true" />
          Delete Event
        </Button>
      ) : (
        <div
          role="alertdialog"
          aria-label={`Confirm admin deletion of ${event.title || "this event"}`}
          className="rounded-xl border border-danger/20 bg-danger-tint p-3 text-left"
        >
          <p className="text-sm font-semibold text-midnight">Delete this event permanently?</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            {event.title ? `"${event.title}"` : "This event"} will be removed for everyone,
            including its public page.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsConfirming(false)}
              disabled={busyAction === "delete"}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleDelete}
              disabled={Boolean(busyAction)}
              className="bg-danger text-white hover:bg-danger/90 active:bg-danger/80"
            >
              {busyAction === "delete" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="size-4" aria-hidden="true" />
              )}
              {busyAction === "delete" ? "Deleting..." : "Delete Permanently"}
            </Button>
          </div>
        </div>
      )}

      {error ? (
        <p role="alert" className="text-xs font-medium leading-5 text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
