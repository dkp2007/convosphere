import { useCallback, useEffect } from "react";
import { useMutation } from "../lib/supabaseBackend";
import { api } from "../lib/supabaseApi";
import { useAuthContext } from "../contexts/AuthContext";
import {
  captureAppException,
  captureSecurityPolicyViolation,
  getUserFacingErrorMessage,
} from "../lib/errorMonitoring";
import { getClientSecurityContext } from "../utils/securityTelemetry";

function getReasonMessage(reason: unknown) {
  return getUserFacingErrorMessage(reason, "Unhandled rejection");
}

export default function SecurityTelemetryBridge() {
  const { sessionToken } = useAuthContext();
  const reportClientEvent = useMutation(api.security.reportClientEvent);

  const report = useCallback(
    async (event: {
      eventType:
        | "client_error"
        | "unhandled_rejection"
        | "security_policy_violation"
        | "observability_test";
      severity: "info" | "low" | "medium" | "high" | "critical";
      message: string;
      stack?: string;
      url?: string;
    }) => {
      try {
        await reportClientEvent({
          sessionToken: sessionToken ?? undefined,
          eventType: event.eventType,
          severity: event.severity,
          message: event.message.slice(0, 800),
          stack: event.stack?.slice(0, 1200),
          url: event.url ?? window.location.href,
          release: import.meta.env.VITE_APP_VERSION || "1.0.0",
          clientContext: getClientSecurityContext(),
        });
      } catch {
        // Telemetry must never create a user-visible failure loop.
      }
    },
    [reportClientEvent, sessionToken]
  );

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      captureAppException(event.error ?? event.message, {
        source: "window_error",
        filename: event.filename,
      });
      void report({
        eventType: "client_error",
        severity: "high",
        message: getUserFacingErrorMessage(event.error ?? event.message, "Client error"),
        stack: event.error instanceof Error ? event.error.stack : undefined,
        url: event.filename || window.location.href,
      });
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      captureAppException(event.reason, { source: "unhandled_rejection" });
      void report({
        eventType: "unhandled_rejection",
        severity: "medium",
        message: getReasonMessage(event.reason),
        stack: event.reason instanceof Error ? event.reason.stack : undefined,
      });
    };
    const handlePolicyViolation = (event: SecurityPolicyViolationEvent) => {
      captureSecurityPolicyViolation(event);
      void report({
        eventType: "security_policy_violation",
        severity: "medium",
        message: `${event.effectiveDirective || event.violatedDirective} blocked ${event.blockedURI || "resource"}`,
        url: event.sourceFile || window.location.href,
      });
    };

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    document.addEventListener("securitypolicyviolation", handlePolicyViolation);
    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
      document.removeEventListener("securitypolicyviolation", handlePolicyViolation);
    };
  }, [report]);

  return null;
}
