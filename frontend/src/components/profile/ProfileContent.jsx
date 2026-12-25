"use client";

import { useRef, useState } from "react";
import {
  CalendarDays,
  Camera,
  Loader2,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import LogoutButton from "@/components/auth/LogoutButton";
import DashboardShell from "@/components/dashboard/DashboardShell";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormAlert from "@/components/ui/FormAlert";
import FormField from "@/components/ui/FormField";
import { useAuth } from "@/hooks/useAuth";
import { validateProfileForm } from "@/utils/auth-validation";
import { resolveMediaUrl } from "@/utils/event-display";
import {
  IMAGE_UPLOAD_ACCEPT,
  MAX_IMAGE_SIZE_LABEL,
  validateImageFile,
} from "@/utils/image-upload";

function getInitials(fullName = "") {
  const initials = fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return initials || "KL";
}

function formatMemberSince(value) {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function ProfileContent() {
  const { user, updateProfile, updateProfileImage, removeProfileImage } = useAuth();
  const imageInputRef = useRef(null);

  const [values, setValues] = useState({
    fullName: user?.fullName ?? "",
    phone: user?.phone ?? "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdatingImage, setIsUpdatingImage] = useState(false);
  const [imageError, setImageError] = useState("");
  const [imageNotice, setImageNotice] = useState("");

  if (!user) return null;

  const roleLabel = user.role === "Admin" ? "Admin" : "User";
  const verifiedLabel =
    user.emailVerified || user.verifiedVia === "Email"
      ? "Email verified"
      : user.accountStatus === "active"
        ? "Account active"
        : "Not verified";

  const handleChange = (field) => (event) => {
    const { value } = event.target;
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setFormError("");
    setSuccessMessage("");
  };

  const handleImageSelection = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setImageError("");
    setImageNotice("");

    const validationError = validateImageFile(file, "Profile picture");
    if (validationError) {
      setImageError(validationError);
      return;
    }

    setIsUpdatingImage(true);

    try {
      await updateProfileImage(file);
      setImageNotice("Profile picture updated successfully.");
    } catch (uploadError) {
      setImageError(
        uploadError?.message ?? "Unable to update your profile picture. Please try again.",
      );
    } finally {
      setIsUpdatingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const handleRemoveImage = async () => {
    if (isUpdatingImage || !user.profileImageUrl) return;

    setImageError("");
    setImageNotice("");
    setIsUpdatingImage(true);

    try {
      await removeProfileImage();
      setImageNotice("Profile picture removed.");
      if (imageInputRef.current) imageInputRef.current.value = "";
    } catch (removeError) {
      setImageError(
        removeError?.message ?? "Unable to remove your profile picture. Please try again.",
      );
    } finally {
      setIsUpdatingImage(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving || isUpdatingImage) return;

    setFormError("");
    setSuccessMessage("");

    const nextErrors = validateProfileForm(values);
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSaving(true);

    try {
      const updatedUser = await updateProfile({
        fullName: values.fullName,
        phone: values.phone,
      });

      setValues({
        fullName: updatedUser.fullName,
        phone: updatedUser.phone,
      });
      setSuccessMessage("Profile updated successfully.");
    } catch (error) {
      if (error?.errors) {
        setFieldErrors((current) => ({
          ...current,
          ...(error.errors.fullName ? { fullName: error.errors.fullName } : {}),
          ...(error.errors.phone ? { phone: error.errors.phone } : {}),
        }));
      }
      setFormError(error?.message ?? "Unable to update profile. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DashboardShell variant="user" activeKey="profile">
      <div className="space-y-8">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue/15 bg-blue-tint px-3.5 py-1.5 text-sm font-semibold text-blue-hover">
            <UserRound className="size-4" aria-hidden="true" />
            Profile Settings
          </span>
          <h1
            id="profile-heading"
            className="mt-5 text-3xl font-bold tracking-tight text-midnight sm:text-4xl"
          >
            Your account details
          </h1>
          <p className="mt-3 text-base leading-7 text-muted">
            Review your Khelo League profile and keep your basic information up to date.
          </p>
        </div>

        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <Card padding="lg" className="flex flex-col">
            <div className="flex items-center gap-4">
              {user.profileImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolveMediaUrl(user.profileImageUrl)}
                  alt={`${user.fullName || "User"} profile picture`}
                  className="size-16 shrink-0 rounded-2xl object-cover shadow-sm"
                />
              ) : (
                <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-blue text-xl font-bold text-white shadow-sm">
                  {getInitials(user.fullName)}
                </span>
              )}
              <div className="min-w-0">
                <h2 className="truncate text-xl font-semibold text-midnight">
                  {user.fullName}
                </h2>
                <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-orange-tint px-2.5 py-1 text-xs font-semibold text-midnight">
                  <ShieldCheck className="size-3.5" aria-hidden="true" />
                  {roleLabel}
                </span>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-dashed border-border-strong bg-light/70 p-4">
              <label
                htmlFor="profile-picture-upload"
                className="flex items-center gap-2 text-sm font-medium text-midnight"
              >
                <Camera className="size-4 text-blue" aria-hidden="true" />
                Profile picture
              </label>
              <input
                ref={imageInputRef}
                id="profile-picture-upload"
                name="profileImage"
                type="file"
                accept={IMAGE_UPLOAD_ACCEPT}
                onChange={handleImageSelection}
                disabled={isUpdatingImage || isSaving}
                className="mt-2 block w-full cursor-pointer text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-xl file:border-0 file:bg-blue file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-white hover:file:bg-blue-hover disabled:cursor-not-allowed disabled:opacity-60"
              />
              <p className="mt-2 text-xs leading-5 text-muted">
                JPG, JPEG, or PNG up to {MAX_IMAGE_SIZE_LABEL}.
              </p>

              {isUpdatingImage ? (
                <p className="mt-3 flex items-center gap-2 text-sm font-medium text-blue">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Updating profile picture...
                </p>
              ) : null}

              {imageError ? (
                <p role="alert" className="mt-3 text-sm font-medium text-danger">
                  {imageError}
                </p>
              ) : null}

              {imageNotice ? (
                <p className="mt-3 text-sm font-medium text-success">{imageNotice}</p>
              ) : null}

              {user.profileImageUrl && !isUpdatingImage ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={handleRemoveImage}
                  disabled={isSaving}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Remove picture
                </Button>
              ) : null}
            </div>

            <dl className="mt-6 space-y-4 border-t border-border pt-6 text-sm">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Email
                  </dt>
                  <dd className="mt-0.5 break-words text-midnight">
                    {user.email || <span className="text-muted">Not provided</span>}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Phone number
                  </dt>
                  <dd className="mt-0.5 text-midnight">
                    {user.phone || <span className="text-muted">Not provided</span>}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Verification
                  </dt>
                  <dd className="mt-0.5 text-midnight">{verifiedLabel}</dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <CalendarDays className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Member since
                  </dt>
                  <dd className="mt-0.5 text-midnight">
                    {formatMemberSince(user.createdAt)}
                  </dd>
                </div>
              </div>
            </dl>

            <div className="mt-6 border-t border-border pt-6">
              <LogoutButton variant="outline" className="w-full" />
            </div>
          </Card>

          <Card padding="lg">
            <h2 className="text-lg font-semibold text-midnight">Edit profile</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Update your name and optional phone number. Your email address cannot be changed
              here.
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              {formError ? <FormAlert type="error">{formError}</FormAlert> : null}
              {successMessage ? <FormAlert type="success">{successMessage}</FormAlert> : null}

              <FormField
                id="profile-full-name"
                name="fullName"
                type="text"
                label="Full name"
                icon={UserRound}
                value={values.fullName}
                onChange={handleChange("fullName")}
                error={fieldErrors.fullName}
                autoComplete="name"
                disabled={isSaving}
              />

              <FormField
                id="profile-phone"
                name="phone"
                type="tel"
                label="Phone number (optional)"
                icon={Phone}
                value={values.phone}
                onChange={handleChange("phone")}
                error={fieldErrors.phone}
                autoComplete="tel"
                disabled={isSaving}
              />

              <FormField
                id="profile-email"
                name="email"
                type="email"
                label="Email"
                icon={Mail}
                value={user.email ?? ""}
                placeholder="Not provided"
                readOnly
                disabled
                hint="Email cannot be changed right now."
              />

              <Button
                type="submit"
                size="lg"
                className="w-full sm:w-auto"
                disabled={isSaving || isUpdatingImage}
              >
                {isSaving ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="size-4" aria-hidden="true" />
                )}
                {isSaving ? "Saving..." : "Save changes"}
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
