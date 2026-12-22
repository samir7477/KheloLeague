"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Mail, Phone, User, UserPlus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { validateSignupForm } from "@/utils/auth-validation";
import { getSafeRedirectPath } from "@/utils/safe-redirect";
import Button from "@/components/ui/Button";
import FormAlert from "@/components/ui/FormAlert";
import FormField from "@/components/ui/FormField";
import PasswordField from "@/components/ui/PasswordField";
import AuthCard from "./AuthCard";

const EMPTY_VALUES = {
  fullName: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
};

const INPUT_FIELDS = ["fullName", "email", "phone", "password", "confirmPassword"];

export default function SignupForm() {
  const { user, isAuthLoading, register } = useAuth();
  const router = useRouter();

  const [values, setValues] = useState(EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthLoading || !user) return;

    const timer = window.setTimeout(() => {
      const nextPath =
        typeof window === "undefined" ? "/" : getSafeRedirectPath(window.location.search);
      router.replace(nextPath);
      router.refresh();
    }, 600);

    return () => window.clearTimeout(timer);
  }, [isAuthLoading, user, router]);

  const handleChange = (field) => (event) => {
    const { value } = event.target;
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setFormError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || successMessage) return;

    setFormError("");
    setSuccessMessage("");

    const nextErrors = validateSignupForm(values);
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);

    try {
      await register({
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
        password: values.password,
        confirmPassword: values.confirmPassword,
      });
      setSuccessMessage("Account created successfully. Redirecting...");
    } catch (error) {
      if (error?.errors) {
        setFieldErrors((current) => {
          const merged = { ...current };
          for (const field of INPUT_FIELDS) {
            if (error.errors[field]) merged[field] = error.errors[field];
          }
          return merged;
        });
      }
      setFormError(error?.message ?? "Unable to create your account. Please try again.");
      setIsSubmitting(false);
    }
  };

  const isBusy = isSubmitting || Boolean(user);

  return (
    <AuthCard
      icon={UserPlus}
      title="Create your account"
      description="Join Khelo League to post events and keep track of what is happening around you."
      footer={
        <>
          Already have an account?{" "}
          <Link
            href="/login"
            className="rounded font-semibold text-blue transition-colors duration-200 hover:text-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
          >
            Login
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError ? <FormAlert type="error">{formError}</FormAlert> : null}
        {successMessage ? <FormAlert type="success">{successMessage}</FormAlert> : null}
        {!successMessage && user && !isAuthLoading ? (
          <FormAlert type="info">You are already logged in. Redirecting...</FormAlert>
        ) : null}

        <FormField
          id="signup-full-name"
          name="fullName"
          type="text"
          label="Full name"
          placeholder="Your full name"
          icon={User}
          value={values.fullName}
          onChange={handleChange("fullName")}
          error={fieldErrors.fullName}
          autoComplete="name"
          disabled={isBusy}
        />

        <FormField
          id="signup-email"
          name="email"
          type="email"
          label="Email"
          placeholder="you@example.com"
          icon={Mail}
          value={values.email}
          onChange={handleChange("email")}
          error={fieldErrors.email}
          autoComplete="email"
          disabled={isBusy}
        />

        <FormField
          id="signup-phone"
          name="phone"
          type="tel"
          label="Phone number"
          placeholder="98765 43210"
          icon={Phone}
          value={values.phone}
          onChange={handleChange("phone")}
          error={fieldErrors.phone}
          autoComplete="tel"
          disabled={isBusy}
        />

        <PasswordField
          id="signup-password"
          name="password"
          label="Password"
          placeholder="Create a password"
          value={values.password}
          onChange={handleChange("password")}
          error={fieldErrors.password}
          hint="At least 8 characters with one letter and one number."
          autoComplete="new-password"
          disabled={isBusy}
        />

        <PasswordField
          id="signup-confirm-password"
          name="confirmPassword"
          label="Confirm password"
          placeholder="Re-enter your password"
          value={values.confirmPassword}
          onChange={handleChange("confirmPassword")}
          error={fieldErrors.confirmPassword}
          autoComplete="new-password"
          disabled={isBusy}
        />

        <Button type="submit" size="lg" className="w-full" disabled={isBusy}>
          {isSubmitting && !successMessage ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <UserPlus className="size-4" aria-hidden="true" />
          )}
          {successMessage
            ? "Account created"
            : isSubmitting
              ? "Creating account..."
              : "Sign Up"}
        </Button>
      </form>
    </AuthCard>
  );
}
