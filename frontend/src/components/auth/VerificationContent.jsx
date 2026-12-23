"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  LockKeyhole,
  Mail,
  RotateCw,
  ShieldCheck,
} from "lucide-react";
import AuthCard from "./AuthCard";
import Button from "@/components/ui/Button";
import FormAlert from "@/components/ui/FormAlert";
import FormField from "@/components/ui/FormField";
import {
  getVerificationStatus,
  resendVerificationOtp,
  verifyOtpCode,
} from "@/services/auth.service";
import { validateOtpCode } from "@/utils/auth-validation";
import {
  clearVerificationSession,
  readVerificationSession,
} from "@/utils/verification-storage";

function secondsRemaining(timestamp, now) {
  if (!timestamp) return 0;

  const target = new Date(timestamp).getTime();
  if (Number.isNaN(target)) return 0;

  return Math.max(0, Math.ceil((target - now) / 1000));
}

export default function VerificationContent() {
  const router = useRouter();

  const [isInitializing, setIsInitializing] = useState(true);
  const [token, setToken] = useState("");
  const [status, setStatus] = useState(null);
  const [delivery, setDelivery] = useState(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pageError, setPageError] = useState("");
  const [busyAction, setBusyAction] = useState("");
  const [now, setNow] = useState(0);

  useEffect(() => {
    let isActive = true;
    const session = readVerificationSession();

    setToken(session.token);
    setDelivery(session.delivery);
    if (session.error) setPageError(session.error);

    if (!session.token) {
      setIsInitializing(false);
      return undefined;
    }

    async function loadStatus() {
      try {
        const result = await getVerificationStatus(session.token);
        if (!isActive) return;

        setStatus(result);
      } catch (requestError) {
        if (!isActive) return;
        setPageError(
          requestError?.message ??
            "We could not load your verification status. Please try again.",
        );
      } finally {
        if (isActive) setIsInitializing(false);
      }
    }

    loadStatus();

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    const updateNow = () => setNow(Date.now());
    updateNow();
    const timer = window.setInterval(updateNow, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!status?.complete) return undefined;

    const timer = window.setTimeout(() => {
      clearVerificationSession();
      router.replace("/login?verified=1");
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [router, status?.complete]);

  const refreshStatus = useCallback(async () => {
    const result = await getVerificationStatus(token);
    setStatus(result);
    return result;
  }, [token]);

  const handleResendCode = async () => {
    setBusyAction("resend");
    setError("");
    setNotice("");
    setCodeError("");

    try {
      const result = await resendVerificationOtp(token);

      setStatus((previous) =>
        previous ? { ...previous, resendAfter: result.resendAfter } : previous,
      );
      setCode("");
      setNotice("A new verification code was sent to your email. Previous codes are now invalid.");
      setDelivery({
        delivered: true,
        reason: null,
        message: null,
        failedChannels: [],
      });
    } catch (requestError) {
      setError(
        requestError?.message ??
          "We could not resend a verification code. Please try again.",
      );
      try {
        await refreshStatus();
      } catch {
        // Keep the original delivery error visible to the user.
      }
    } finally {
      setBusyAction("");
    }
  };

  const handleVerifyCode = async (event) => {
    event.preventDefault();

    const nextCodeError = validateOtpCode(code);
    setCodeError(nextCodeError ?? "");
    if (nextCodeError) return;

    setBusyAction("verify");
    setError("");
    setNotice("");

    try {
      const result = await verifyOtpCode({ otp: code.trim() }, token);
      setStatus(result);
      setCode("");
    } catch (requestError) {
      setError(
        requestError?.message ?? "We could not verify that code. Please try again.",
      );
    } finally {
      setBusyAction("");
    }
  };

  if (isInitializing) {
    return (
      <AuthCard
        icon={ShieldCheck}
        title="Checking verification status"
        description="Please wait while we open your verification session."
        footer={<BackToSignupLink />}
      >
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col items-center gap-3 py-6 text-center"
        >
          <Loader2 className="size-7 animate-spin text-blue" aria-hidden="true" />
          <p className="text-sm font-medium text-muted">
            Loading verification details...
          </p>
        </div>
      </AuthCard>
    );
  }

  if (!token || !status) {
    return (
      <AuthCard
        icon={LockKeyhole}
        title="We couldn't open verification"
        description="Your verification session may have expired. Register again with the same details to continue."
        footer={<BackToSignupLink />}
      >
        <div className="space-y-4">
          <FormAlert type="error">
            {pageError ||
              "No active verification session was found in this browser tab."}
          </FormAlert>
          <Button href="/signup" size="lg" className="w-full">
            Return to sign up
          </Button>
        </div>
      </AuthCard>
    );
  }

  if (status.complete) {
    return (
      <AuthCard
        icon={CheckCircle2}
        title="Account verified"
        description="Your email address is verified. Taking you to sign in..."
        footer={<BackToSignupLink />}
      >
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-3 rounded-xl border border-success/20 bg-success-tint px-4 py-3.5 text-success"
        >
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="text-sm leading-6">
            <p className="font-semibold">Your Khelo League account is active.</p>
            <p>Redirecting you to the login page...</p>
          </div>
        </div>
      </AuthCard>
    );
  }

  if (!status.email) {
    return (
      <AuthCard
        icon={LockKeyhole}
        title="Verification email needed"
        description="No email address is attached to this verification session."
        footer={<BackToSignupLink />}
      >
        <div className="space-y-4">
          <FormAlert type="error">
            {pageError ||
              "Register again with an email address to verify your account."}
          </FormAlert>
          <Button href="/signup" size="lg" className="w-full">
            Return to sign up
          </Button>
        </div>
      </AuthCard>
    );
  }

  const resendCountdown =
    now > 0 ? secondsRemaining(status.resendAfter, now) : null;
  const isResendDisabled =
    resendCountdown === null || resendCountdown > 0 || busyAction !== "";
  const isBusy = busyAction !== "";

  return (
    <AuthCard
      icon={LockKeyhole}
      title="Verify your email"
      description="Enter the 6-digit verification code we sent to your email address."
      footer={<BackToSignupLink />}
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl border border-blue/15 bg-blue-tint/60 p-3.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue text-white">
            <Mail className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Email OTP
            </p>
            <p className="mt-0.5 break-words text-sm font-semibold text-midnight">
              {status.email}
            </p>
          </div>
        </div>

        {delivery && !delivery.delivered ? (
          <FormAlert type="error">
            {delivery.message ||
              "We could not deliver the first code. You can try again below."}
          </FormAlert>
        ) : null}

        {notice ? <FormAlert type="success">{notice}</FormAlert> : null}
        {error ? <FormAlert type="error">{error}</FormAlert> : null}

        <form onSubmit={handleVerifyCode} noValidate className="space-y-4">
          <FormField
            id="verification-code"
            name="otp"
            type="text"
            label="Six-digit email code"
            placeholder="Enter 6-digit code"
            icon={LockKeyhole}
            value={code}
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
              setCodeError("");
              setError("");
            }}
            error={codeError}
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            autoComplete="one-time-code"
            inputClassName="font-semibold tracking-[0.35em]"
            disabled={isBusy}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Button
              type="submit"
              size="lg"
              disabled={code.length !== 6 || isBusy}
            >
              {busyAction === "verify" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="size-4" aria-hidden="true" />
              )}
              {busyAction === "verify" ? "Verifying..." : "Verify"}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isResendDisabled}
              onClick={handleResendCode}
            >
              {busyAction === "resend" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCw className="size-4" aria-hidden="true" />
              )}
              {resendCountdown > 0 ? `Resend in ${resendCountdown}s` : "Resend code"}
            </Button>
          </div>
        </form>

        <p className="text-center text-xs leading-5 text-muted">
          Codes expire after {status.expiresInMinutes || 5} minutes. Never share
          your code with anyone.
        </p>
      </div>
    </AuthCard>
  );
}

function BackToSignupLink() {
  return (
    <Link
      href="/signup"
      className="inline-flex items-center gap-1.5 rounded font-semibold text-blue transition-colors duration-200 hover:text-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
    >
      <ArrowLeft className="size-3.5" aria-hidden="true" />
      Back to sign up
    </Link>
  );
}
