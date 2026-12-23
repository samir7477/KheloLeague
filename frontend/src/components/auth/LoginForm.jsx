"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, LogIn, Mail } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { validateLoginForm } from "@/utils/auth-validation";
import { getSafeRedirectPath } from "@/utils/safe-redirect";
import Button from "@/components/ui/Button";
import FormAlert from "@/components/ui/FormAlert";
import FormField from "@/components/ui/FormField";
import PasswordField from "@/components/ui/PasswordField";
import AuthCard from "./AuthCard";

const INPUT_FIELDS = ["identifier", "password"];

export default function LoginForm() {
  const { user, isAuthLoading, login } = useAuth();
  const router = useRouter();

  const [values, setValues] = useState({ identifier: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [verifiedNotice, setVerifiedNotice] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectPath = () => {
    if (typeof window === "undefined") return "/";
    return getSafeRedirectPath(window.location.search);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    if (params.get("verified") === "1") {
      setVerifiedNotice("Your account is verified. Log in to continue.");
    }
  }, []);

  useEffect(() => {
    if (isAuthLoading || !user) return;

    const timer = window.setTimeout(() => {
      router.replace(redirectPath());
      router.refresh();
    }, 600);

    return () => window.clearTimeout(timer);
  }, [isAuthLoading, user, router]);

  const handleChange = (field) => (event) => {
    const { value } = event.target;
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setFormError("");
    setVerifiedNotice("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || successMessage) return;

    setFormError("");
    setSuccessMessage("");

    const nextErrors = validateLoginForm(values);
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);

    try {
      await login({
        identifier: values.identifier.trim(),
        password: values.password,
      });
      setSuccessMessage("Logged in successfully. Redirecting...");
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
      setFormError(error?.message ?? "Unable to log in. Please try again.");
      setIsSubmitting(false);
    }
  };

  const isBusy = isSubmitting || Boolean(user);

  return (
    <AuthCard
      icon={LogIn}
      title="Welcome back"
      description="Log in to post events and manage your Khelo League profile."
      footer={
        <>
          New to Khelo League?{" "}
          <Link
            href="/signup"
            className="rounded font-semibold text-blue transition-colors duration-200 hover:text-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
          >
            Sign Up
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {verifiedNotice ? <FormAlert type="success">{verifiedNotice}</FormAlert> : null}
        {formError ? <FormAlert type="error">{formError}</FormAlert> : null}
        {successMessage ? <FormAlert type="success">{successMessage}</FormAlert> : null}
        {!successMessage && user && !isAuthLoading ? (
          <FormAlert type="info">You are already logged in. Redirecting...</FormAlert>
        ) : null}

        <FormField
          id="login-identifier"
          name="identifier"
          type="text"
          label="Email or mobile number"
          placeholder="you@example.com or +15551234567"
          icon={Mail}
          value={values.identifier}
          onChange={handleChange("identifier")}
          error={fieldErrors.identifier}
          autoComplete="username"
          disabled={isBusy}
        />

        <PasswordField
          id="login-password"
          name="password"
          label="Password"
          placeholder="Enter your password"
          value={values.password}
          onChange={handleChange("password")}
          error={fieldErrors.password}
          autoComplete="current-password"
          disabled={isBusy}
        />

        <Button type="submit" size="lg" className="w-full" disabled={isBusy}>
          {isSubmitting && !successMessage ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogIn className="size-4" aria-hidden="true" />
          )}
          {successMessage ? "Logged in" : isSubmitting ? "Logging in..." : "Login"}
        </Button>
      </form>
    </AuthCard>
  );
}
