"use client";

import { useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  ImagePlus,
  IndianRupee,
  Loader2,
  MapPin,
  Phone,
  Save,
  Send,
  Type,
  UserRound,
  X,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormAlert from "@/components/ui/FormAlert";
import FormField from "@/components/ui/FormField";
import TextAreaField from "@/components/ui/TextAreaField";
import {
  createEvent,
  updateEvent,
  uploadEventPoster,
} from "@/services/events.service";
import {
  buildEventPayload,
  EVENT_FORM_FIELDS,
  getEventFormValuesFromEvent,
  validateEventForm,
} from "@/utils/event-form-validation";
import {
  IMAGE_UPLOAD_ACCEPT,
  MAX_IMAGE_SIZE_LABEL,
  validateImageFile,
} from "@/utils/image-upload";
import EventPoster from "./EventPoster";

const EMPTY_EVENT_VALUES = {
  title: "",
  description: "",
  eventDate: "",
  startTime: "",
  venueName: "",
  villageTownCity: "",
  district: "",
  state: "",
  posterUrl: "",
  posterPublicId: "",
  mapLocation: "",
  entryFee: "",
  organiserName: "",
  contactNumber: "",
};

export default function EventForm({
  mode = "create",
  eventId,
  initialEvent,
  onUpdated,
}) {
  const isEdit = mode === "edit";
  const fileInputRef = useRef(null);

  const [values, setValues] = useState(() =>
    initialEvent ? getEventFormValuesFromEvent(initialEvent) : EMPTY_EVENT_VALUES,
  );
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [createdEvent, setCreatedEvent] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingPoster, setIsUploadingPoster] = useState(false);
  const [posterError, setPosterError] = useState("");
  const [posterNotice, setPosterNotice] = useState("");

  const handleChange = (field) => (event) => {
    const { value } = event.target;
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setFormError("");
    setSuccessMessage("");
  };

  const handlePosterSelection = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setPosterError("");
    setPosterNotice("");
    setSuccessMessage("");

    const validationError = validateImageFile(file, "Poster image");
    if (validationError) {
      setPosterError(validationError);
      return;
    }

    setIsUploadingPoster(true);

    try {
      const data = await uploadEventPoster(file);
      if (!data?.url) {
        throw new Error("Unable to upload the poster. Please try again.");
      }
      setValues((current) => ({
        ...current,
        posterUrl: data.url,
        posterPublicId: data.publicId ?? "",
      }));
      setFieldErrors((current) => ({ ...current, posterUrl: undefined }));
      setPosterNotice("Poster uploaded. Submit the event to save it.");
    } catch (uploadError) {
      setPosterError(
        uploadError?.message ?? "Unable to upload the poster. Please try again.",
      );
    } finally {
      setIsUploadingPoster(false);
    }
  };

  const handleRemovePoster = () => {
    if (isUploadingPoster || isSubmitting) return;
    setValues((current) => ({
      ...current,
      posterUrl: "",
      posterPublicId: "",
    }));
    setPosterError("");
    setPosterNotice("");
    setFieldErrors((current) => ({ ...current, posterUrl: undefined }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || isUploadingPoster) return;

    setFormError("");
    setSuccessMessage("");

    const nextErrors = validateEventForm(values);
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError("Please fix the highlighted fields and try again.");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = buildEventPayload(values);

      if (isEdit) {
        const data = await updateEvent(eventId, payload);
        setValues(getEventFormValuesFromEvent(data.event));
        setSuccessMessage("Event updated successfully.");
        onUpdated?.(data.event);
      } else {
        const data = await createEvent(payload);
        setCreatedEvent(data.event);
      }
    } catch (submitError) {
      const apiErrors = submitError?.errors ?? null;
      if (apiErrors) {
        setFieldErrors((current) => {
          const merged = { ...current };
          for (const field of EVENT_FORM_FIELDS) {
            if (apiErrors[field]) merged[field] = apiErrors[field];
          }
          return merged;
        });
      }
      setFormError(
        apiErrors?._form ??
          submitError?.message ??
          (isEdit
            ? "Unable to update the event. Please try again."
            : "Unable to submit the event. Please try again."),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePostAnother = () => {
    setValues(EMPTY_EVENT_VALUES);
    setFieldErrors({});
    setFormError("");
    setSuccessMessage("");
    setPosterError("");
    setPosterNotice("");
    setCreatedEvent(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  if (createdEvent) {
    return (
      <Card padding="lg" className="mx-auto max-w-2xl text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-success-tint text-success">
          <CheckCircle2 className="size-7" aria-hidden="true" />
        </span>
        <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-orange-tint px-3 py-1 text-xs font-semibold uppercase tracking-wider text-midnight">
          Pending Approval
        </span>
        <h2 className="mt-4 text-2xl font-bold tracking-tight text-midnight sm:text-3xl">
          Event submitted successfully!
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-muted">
          <span className="font-semibold text-midnight">{createdEvent.title}</span> has been
          saved with pending approval status. It will become publicly visible only after an
          admin approves it.
        </p>

        <FormAlert type="success" className="mt-6 text-left">
          Your event has been received. Track its approval status anytime from your
          dashboard.
        </FormAlert>

        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
          <Button href={`/events/${createdEvent.id}`} size="lg">
            View Event Details
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
          <Button href="/dashboard" variant="outline" size="lg">
            View My Events
          </Button>
          <Button type="button" variant="ghost" size="lg" onClick={handlePostAnother}>
            Post Another Event
          </Button>
        </div>
      </Card>
    );
  }

  const isBusy = isSubmitting || isUploadingPoster;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError ? <FormAlert type="error">{formError}</FormAlert> : null}
      {successMessage ? <FormAlert type="success">{successMessage}</FormAlert> : null}

      <Card padding="lg" className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-midnight">Event details</h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Fields marked (optional) can be left blank. All other fields are required.
          </p>
        </div>

        <FormField
          id="event-title"
          name="title"
          type="text"
          label="Event Title"
          placeholder="Enter the event title"
          icon={Type}
          value={values.title}
          onChange={handleChange("title")}
          error={fieldErrors.title}
          autoComplete="off"
          maxLength={120}
          required
          disabled={isBusy}
        />

        <TextAreaField
          id="event-description"
          name="description"
          label="Event Description"
          placeholder="Describe the event, activities, and what participants can expect"
          value={values.description}
          onChange={handleChange("description")}
          error={fieldErrors.description}
          maxLength={5000}
          rows={5}
          required
          disabled={isBusy}
          hint={`${values.description.length}/5000 characters`}
        />
      </Card>

      <Card padding="lg" className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-midnight">Date, venue & location</h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Help players and visitors find the event.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="event-date"
            name="eventDate"
            type="date"
            label="Event Date"
            icon={CalendarDays}
            value={values.eventDate}
            onChange={handleChange("eventDate")}
            error={fieldErrors.eventDate}
            required
            disabled={isBusy}
          />

          <FormField
            id="event-start-time"
            name="startTime"
            type="time"
            label="Start Time (optional)"
            icon={Clock}
            value={values.startTime}
            onChange={handleChange("startTime")}
            error={fieldErrors.startTime}
            hint="Leave blank if the start time is not decided."
            disabled={isBusy}
          />
        </div>

        <FormField
          id="event-venue-name"
          name="venueName"
          type="text"
          label="Venue Name"
          placeholder="Ground, stadium, hall, or complex name"
          icon={MapPin}
          value={values.venueName}
          onChange={handleChange("venueName")}
          error={fieldErrors.venueName}
          autoComplete="off"
          maxLength={150}
          required
          disabled={isBusy}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="event-village-town-city"
            name="villageTownCity"
            type="text"
            label="Village / Town / City"
            placeholder="Enter village, town, or city"
            value={values.villageTownCity}
            onChange={handleChange("villageTownCity")}
            error={fieldErrors.villageTownCity}
            autoComplete="address-level2"
            maxLength={120}
            required
            disabled={isBusy}
          />

          <FormField
            id="event-district"
            name="district"
            type="text"
            label="District"
            placeholder="Enter district"
            value={values.district}
            onChange={handleChange("district")}
            error={fieldErrors.district}
            autoComplete="address-level2"
            maxLength={120}
            required
            disabled={isBusy}
          />
        </div>

        <FormField
          id="event-state"
          name="state"
          type="text"
          label="State"
          placeholder="Enter state"
          value={values.state}
          onChange={handleChange("state")}
          error={fieldErrors.state}
          autoComplete="address-level1"
          maxLength={120}
          required
          disabled={isBusy}
        />

        <FormField
          id="event-map-location"
          name="mapLocation"
          type="text"
          label="Map Location (optional)"
          placeholder="Paste a Google Maps link or nearby landmark"
          icon={MapPin}
          value={values.mapLocation}
          onChange={handleChange("mapLocation")}
          error={fieldErrors.mapLocation}
          hint="A map link or simple directions for reaching the venue."
          maxLength={500}
          disabled={isBusy}
        />
      </Card>

      <Card padding="lg" className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-midnight">Entry & organiser</h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Share who is organising the event and how attendees can reach them.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="event-entry-fee"
            name="entryFee"
            type="number"
            label="Entry Fee (optional)"
            placeholder="Leave blank if not decided"
            icon={IndianRupee}
            value={values.entryFee}
            onChange={handleChange("entryFee")}
            error={fieldErrors.entryFee}
            hint="Enter 0 for free entry."
            inputMode="decimal"
            min="0"
            max="100000000"
            step="0.01"
            disabled={isBusy}
          />

          <FormField
            id="event-organiser-name"
            name="organiserName"
            type="text"
            label="Organiser Name"
            placeholder="Person, club, or organisation"
            icon={UserRound}
            value={values.organiserName}
            onChange={handleChange("organiserName")}
            error={fieldErrors.organiserName}
            autoComplete="organization"
            maxLength={120}
            required
            disabled={isBusy}
          />
        </div>

        <FormField
          id="event-contact-number"
          name="contactNumber"
          type="tel"
          label="Contact Number"
          placeholder="+91 98765 43210"
          icon={Phone}
          value={values.contactNumber}
          onChange={handleChange("contactNumber")}
          error={fieldErrors.contactNumber}
          autoComplete="tel"
          maxLength={20}
          required
          disabled={isBusy}
        />
      </Card>

      <Card padding="lg" className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-midnight">Event Poster (optional)</h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Upload a JPG, JPEG, or PNG image up to {MAX_IMAGE_SIZE_LABEL}. Events without a
            poster use a Khelo League date artwork.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-[1fr_1.15fr] md:items-start">
          <div className="rounded-2xl border border-dashed border-border-strong bg-light/70 p-4">
            <label
              htmlFor="event-poster-upload"
              className="block text-sm font-medium text-midnight"
            >
              Choose poster image
            </label>
            <input
              ref={fileInputRef}
              id="event-poster-upload"
              name="poster"
              type="file"
              accept={IMAGE_UPLOAD_ACCEPT}
              onChange={handlePosterSelection}
              disabled={isBusy}
              className="mt-2 block w-full cursor-pointer text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-xl file:border-0 file:bg-blue file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-white hover:file:bg-blue-hover disabled:cursor-not-allowed disabled:opacity-60"
            />
            <p className="mt-2 text-xs leading-5 text-muted">
              Accepted formats: JPG, JPEG, PNG. Maximum size: {MAX_IMAGE_SIZE_LABEL}.
            </p>

            {isUploadingPoster ? (
              <p className="mt-3 flex items-center gap-2 text-sm font-medium text-blue">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Uploading poster...
              </p>
            ) : null}

            {posterError || fieldErrors.posterUrl ? (
              <p role="alert" className="mt-3 text-sm font-medium text-danger">
                {posterError || fieldErrors.posterUrl}
              </p>
            ) : null}

            {posterNotice ? (
              <p className="mt-3 text-sm font-medium text-success">{posterNotice}</p>
            ) : null}

            {values.posterUrl && !isUploadingPoster ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={handleRemovePoster}
                disabled={isBusy}
              >
                <X className="size-4" aria-hidden="true" />
                Remove poster
              </Button>
            ) : null}
          </div>

          <div>
            {values.posterUrl ? (
              <EventPoster
                date={values.eventDate}
                posterUrl={values.posterUrl}
                title={values.title || "Event"}
                className="aspect-[16/10] rounded-2xl ring-1 ring-border"
              />
            ) : (
              <div className="flex aspect-[16/10] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-light px-4 text-center">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-orange-tint text-midnight">
                  <ImagePlus className="size-6" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-semibold text-midnight">
                  No poster uploaded
                </p>
                <p className="mt-1 text-xs leading-5 text-muted">
                  Upload an image to see a preview here.
                </p>
              </div>
            )}
          </div>
        </div>
      </Card>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button
          href={isEdit ? `/events/${eventId}` : "/dashboard"}
          variant="outline"
          size="lg"
        >
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={isBusy} aria-busy={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : isEdit ? (
            <Save className="size-4" aria-hidden="true" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
          {isSubmitting
            ? isEdit
              ? "Saving changes..."
              : "Submitting event..."
            : isEdit
              ? "Save changes"
              : "Submit event for approval"}
        </Button>
      </div>
    </form>
  );
}
