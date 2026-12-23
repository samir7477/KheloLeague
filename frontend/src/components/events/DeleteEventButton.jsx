"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import Button from "@/components/ui/Button";
import { deleteEvent } from "@/services/events.service";
import { cn } from "@/utils/cn";

export default function DeleteEventButton({
  eventId,
  eventTitle,
  onDeleted,
  redirectTo,
  size = "sm",
  className,
  label = "Delete Event",
}) {
  const router = useRouter();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");

  const openConfirmation = () => {
    setError("");
    setIsConfirming(true);
  };

  const closeConfirmation = () => {
    if (isDeleting) return;
    setError("");
    setIsConfirming(false);
  };

  const handleDelete = async () => {
    if (isDeleting) return;

    setError("");
    setIsDeleting(true);

    try {
      await deleteEvent(eventId);
      setIsConfirming(false);
      onDeleted?.(eventId);
      if (redirectTo) {
        router.push(redirectTo);
        router.refresh();
      }
    } catch (deleteError) {
      setError(deleteError?.message ?? "Unable to delete this event. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className={cn("space-y-2", className)}>
      {!isConfirming ? (
        <Button
          type="button"
          variant="outline"
          size={size}
          onClick={openConfirmation}
          className="w-full border-danger/30 text-danger hover:border-danger hover:bg-danger-tint hover:text-danger"
        >
          <Trash2 className="size-4" aria-hidden="true" />
          {label}
        </Button>
      ) : (
        <div
          role="alertdialog"
          aria-label={`Confirm deleting ${eventTitle || "this event"}`}
          className="rounded-xl border border-danger/20 bg-danger-tint p-3 text-left"
        >
          <p className="text-sm font-semibold text-midnight">Delete this event?</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            {eventTitle ? `"${eventTitle}"` : "This event"} will be permanently removed.
            This cannot be undone.
          </p>
          {error ? (
            <p role="alert" className="mt-2 text-xs font-medium text-danger">
              {error}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={closeConfirmation}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-danger text-white hover:bg-danger/90 active:bg-danger/80"
            >
              {isDeleting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="size-4" aria-hidden="true" />
              )}
              {isDeleting ? "Deleting..." : "Delete event"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
