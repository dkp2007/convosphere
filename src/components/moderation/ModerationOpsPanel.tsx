import { useMemo, useState } from "react";
import { useMutation, useQuery } from "../../lib/supabaseBackend";
import toast from "react-hot-toast";
import { AlertTriangle, CheckCircle2, Eye, FileWarning, Gavel, History, ShieldAlert, XCircle } from "lucide-react";
import { api } from "../../lib/supabaseApi";
import type {
  AbuseAuditLogRecord,
  ModerationAppealRecord,
  ModerationSignalRecord,
  UserProfile,
} from "../../lib/appTypes";
import { cn } from "../../utils/cn";
import { getDisplayName } from "../../utils/users";
import Avatar from "../Avatar";

type ReportStatus = "open" | "reviewing" | "actioned" | "dismissed" | "all";
type AppealStatus = "open" | "reviewing" | "approved" | "rejected" | "all";

type ModerationReport = {
  id: string;
  reporterId: string;
  reportedUserId: string | null;
  chatId: string | null;
  messageId: string | null;
  storyId: string | null;
  category: string;
  details: string;
  status: Exclude<ReportStatus, "all">;
  priorityScore: number;
  spamScore: number;
  blockEvasionScore: number;
  evidenceSummary: string;
  reviewerNote: string;
  createdAt: number;
  updatedAt: number;
  reporter: UserProfile | null;
  reportedUser: UserProfile | null;
};

type EvidenceMessage = {
  id: string;
  senderId: string;
  content: string;
  messageType: string;
  attachmentUrl: string;
  createdAt: number;
  sender: UserProfile | null;
};

type ReportEvidence = {
  report: ModerationReport;
  chat: { id: string; name: string; isGroup: boolean; lastMessageAt: number | null } | null;
  message: EvidenceMessage | null;
  surroundingMessages: EvidenceMessage[];
  story: { id: string; mediaUrl: string; mediaType: string; caption: string; createdAt: number } | null;
  signals: ModerationSignalRecord[];
  previousReports: ModerationReport[];
  blocksAgainstTarget: Array<{ id: string; blocker: UserProfile | null; reason: string; createdAt: number }>;
  appeals: ModerationAppealRecord[];
  auditLogs: AbuseAuditLogRecord[];
};

type Props = {
  sessionToken: string;
  softButtonClass: string;
  insetCardClass: string;
};

const reportStatuses: ReportStatus[] = ["open", "reviewing", "actioned", "dismissed", "all"];
const appealStatuses: AppealStatus[] = ["open", "reviewing", "approved", "rejected", "all"];

function formatTime(timestamp: number) {
  return new Date(timestamp).toLocaleString();
}

function scoreClass(score: number) {
  if (score >= 75) return "border-danger/45 bg-danger/15 text-danger";
  if (score >= 45) return "border-accent/50 bg-accent text-accent-foreground";
  return "border-primary/40 bg-primary/15 text-primary";
}

export default function ModerationOpsPanel({ sessionToken, softButtonClass, insetCardClass }: Props) {
  const [reportStatus, setReportStatus] = useState<ReportStatus>("open");
  const [appealStatus, setAppealStatus] = useState<AppealStatus>("open");
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [restriction, setRestriction] = useState<"clear" | "limited" | "suspended">("limited");
  const [restrictHours, setRestrictHours] = useState(24);

  const reportQuery = useQuery(api.moderation.listReportQueue, {
    sessionToken,
    status: reportStatus,
    limit: 60,
  });
  const reports = useMemo(() => (reportQuery ?? []) as ModerationReport[], [reportQuery]);
  const evidence = useQuery(
    api.moderation.getReportEvidence,
    selectedReportId ? { sessionToken, reportId: selectedReportId as never } : "skip"
  ) as ReportEvidence | undefined;
  const appeals = (useQuery(api.moderation.listAppeals, {
    sessionToken,
    status: appealStatus,
  }) ?? []) as ModerationAppealRecord[];
  const auditLogs = (useQuery(
    api.moderation.listAuditLogs,
    selectedReportId
      ? { sessionToken, reportId: selectedReportId as never }
      : { sessionToken }
  ) ?? []) as AbuseAuditLogRecord[];
  const reviewReport = useMutation(api.moderation.reviewReport);
  const reviewAppeal = useMutation(api.moderation.reviewAppeal);

  const selectedReport = evidence?.report ?? reports.find((report) => report.id === selectedReportId) ?? reports[0] ?? null;
  const sortedReports = useMemo(
    () => [...reports].sort((a, b) => b.priorityScore - a.priorityScore || b.createdAt - a.createdAt),
    [reports]
  );

  const submitReportReview = async (decision: "reviewing" | "dismiss" | "action") => {
    if (!selectedReport) return;
    try {
      await reviewReport({
        sessionToken,
        reportId: selectedReport.id as never,
        decision,
        note: reviewNote,
        targetModerationStatus: decision === "action" ? restriction : undefined,
        restrictForHours: decision === "action" && restriction !== "clear" ? restrictHours : undefined,
      } as never);
      toast.success("Moderation decision saved.");
      setReviewNote("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save moderation decision.");
    }
  };

  const submitAppealReview = async (
    appealId: string,
    decision: "reviewing" | "approve" | "reject"
  ) => {
    try {
      await reviewAppeal({
        sessionToken,
        appealId: appealId as never,
        decision,
        note: reviewNote,
        clearRestriction: decision === "approve",
      } as never);
      toast.success("Appeal updated.");
      setReviewNote("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update appeal.");
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] uppercase tracking-[0.2em] text-[var(--app-accent)]">Moderation Ops</p>
          <h2 className="mt-1 text-2xl font-semibold text-app">Reports, evidence, appeals</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-app-muted">
            Review abuse reports with spam scores, block-evasion signals, evidence snapshots, appeals, and immutable audit logs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {reportStatuses.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setReportStatus(status)}
              className={cn(
                "rounded-full border px-3 py-2 text-xs uppercase tracking-[0.16em] transition",
                reportStatus === status
                  ? "border-[var(--app-accent)]/30 bg-[var(--app-accent)]/10 text-[var(--app-accent)]"
                  : "border-app bg-panel-soft text-app-muted hover:text-app"
              )}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div className="grid min-h-[620px] gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        <section className="min-h-0 overflow-hidden border border-app bg-panel-strong">
          <div className="flex items-center gap-2 border-b border-app px-4 py-3 text-app">
            <FileWarning className="h-4 w-4 text-[var(--app-accent)]" />
            <h3 className="font-medium">Admin report queue</h3>
          </div>
          <div className="max-h-[620px] overflow-y-auto">
            {sortedReports.length === 0 ? (
              <div className="p-4 text-sm text-app-muted">No reports in this queue.</div>
            ) : (
              sortedReports.map((report) => (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => setSelectedReportId(report.id)}
                  className={cn(
                    "flex w-full flex-col gap-3 border-b border-app px-4 py-3 text-left transition hover:bg-panel-soft",
                    selectedReport?.id === report.id && "bg-panel-soft"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-app">
                        {getDisplayName(report.reportedUser, "Unknown target")}
                      </p>
                      <p className="mt-1 text-xs uppercase tracking-[0.16em] text-app-muted">
                        {report.category} - {report.status}
                      </p>
                    </div>
                    <span className={cn("rounded-full border px-2.5 py-1 text-xs font-semibold", scoreClass(report.priorityScore))}>
                      {report.priorityScore}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-sm leading-5 text-app-muted">
                    {report.evidenceSummary || report.details || "No details supplied."}
                  </p>
                  <div className="flex flex-wrap gap-2 text-[11px] text-app-muted">
                    <span>Spam {report.spamScore}</span>
                    <span>Evasion {report.blockEvasionScore}</span>
                    <span>{formatTime(report.createdAt)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </section>

        <section className="min-h-0 overflow-hidden border border-app bg-panel-strong">
          {!selectedReport ? (
            <div className="flex h-full items-center justify-center p-8 text-center text-sm text-app-muted">
              Select a report to view evidence.
            </div>
          ) : (
            <div className="flex h-full min-h-0 flex-col">
              <div className="border-b border-app p-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Avatar user={selectedReport.reportedUser ?? undefined} fallback={getDisplayName(selectedReport.reportedUser, "Target")} />
                    <div>
                      <h3 className="text-xl font-semibold text-app">{getDisplayName(selectedReport.reportedUser, "Reported account")}</h3>
                      <p className="text-sm text-app-muted">
                        Reporter: {getDisplayName(selectedReport.reporter, "Unknown")} - {selectedReport.category}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button className={softButtonClass} type="button" onClick={() => void submitReportReview("reviewing")}>
                      <Eye className="mr-2 inline h-4 w-4" />
                      Review
                    </button>
                    <button className={softButtonClass} type="button" onClick={() => void submitReportReview("dismiss")}>
                      <XCircle className="mr-2 inline h-4 w-4" />
                      Dismiss
                    </button>
                    <button className={softButtonClass} type="button" onClick={() => void submitReportReview("action")}>
                      <Gavel className="mr-2 inline h-4 w-4" />
                      Action
                    </button>
                  </div>
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  <div className={insetCardClass}>
                    <p className="text-xs uppercase tracking-[0.16em] text-app-muted">Priority</p>
                    <p className="mt-1 text-2xl font-semibold text-app">{selectedReport.priorityScore}</p>
                  </div>
                  <div className={insetCardClass}>
                    <p className="text-xs uppercase tracking-[0.16em] text-app-muted">Spam score</p>
                    <p className="mt-1 text-2xl font-semibold text-app">{selectedReport.spamScore}</p>
                  </div>
                  <div className={insetCardClass}>
                    <p className="text-xs uppercase tracking-[0.16em] text-app-muted">Block evasion</p>
                    <p className="mt-1 text-2xl font-semibold text-app">{selectedReport.blockEvasionScore}</p>
                  </div>
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-[1fr_180px_140px]">
                  <textarea
                    value={reviewNote}
                    onChange={(event) => setReviewNote(event.target.value)}
                    rows={3}
                    placeholder="Moderator note"
                    className="rounded-2xl border border-app bg-panel-soft px-4 py-3 text-sm text-app outline-none"
                  />
                  <select
                    value={restriction}
                    onChange={(event) => setRestriction(event.target.value as typeof restriction)}
                    className="rounded-2xl border border-app bg-panel-soft px-4 py-3 text-sm text-app outline-none"
                  >
                    <option value="clear">Clear</option>
                    <option value="limited">Limit</option>
                    <option value="suspended">Suspend</option>
                  </select>
                  <input
                    type="number"
                    value={restrictHours}
                    min={1}
                    max={720}
                    onChange={(event) => setRestrictHours(Number(event.target.value))}
                    className="rounded-2xl border border-app bg-panel-soft px-4 py-3 text-sm text-app outline-none"
                    aria-label="Restriction hours"
                  />
                </div>
              </div>

              <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 xl:grid-cols-2">
                <div className="space-y-4">
                  <div className={insetCardClass}>
                    <div className="mb-3 flex items-center gap-2 text-app">
                      <AlertTriangle className="h-4 w-4 text-[var(--app-accent)]" />
                      <h4 className="font-medium">Evidence viewer</h4>
                    </div>
                    {evidence?.message ? (
                      <div className="rounded-2xl border border-app bg-panel-soft p-4">
                        <p className="text-xs uppercase tracking-[0.16em] text-app-muted">
                          {evidence.message.messageType} - {formatTime(evidence.message.createdAt)}
                        </p>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-app">
                          {evidence.message.content || evidence.message.attachmentUrl || "Attachment or non-text message"}
                        </p>
                      </div>
                    ) : evidence?.story ? (
                      <div className="rounded-2xl border border-app bg-panel-soft p-4">
                        <p className="text-sm text-app">{evidence.story.caption || "Story report"}</p>
                        <p className="mt-2 text-xs text-app-muted">{evidence.story.mediaType} - {evidence.story.mediaUrl}</p>
                      </div>
                    ) : (
                      <p className="text-sm text-app-muted">{selectedReport.details || "Account-level report without a specific content item."}</p>
                    )}
                  </div>

                  <div className={insetCardClass}>
                    <div className="mb-3 flex items-center gap-2 text-app">
                      <ShieldAlert className="h-4 w-4 text-[var(--app-accent)]" />
                      <h4 className="font-medium">Signals</h4>
                    </div>
                    <div className="space-y-2">
                      {(evidence?.signals ?? []).length === 0 ? (
                        <p className="text-sm text-app-muted">No linked signals.</p>
                      ) : (
                        evidence?.signals.map((signal) => (
                          <div key={signal.id} className="rounded-2xl border border-app bg-panel-soft p-3">
                            <div className="flex items-center justify-between gap-3">
                              <p className="text-sm font-medium text-app">{signal.signalType}</p>
                              <span className={cn("rounded-full border px-2 py-1 text-xs", scoreClass(signal.score))}>
                                {signal.score} - {signal.severity}
                              </span>
                            </div>
                            <p className="mt-2 text-xs leading-5 text-app-muted">{signal.reasons.join("; ")}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className={insetCardClass}>
                    <div className="mb-3 flex items-center gap-2 text-app">
                      <History className="h-4 w-4 text-[var(--app-accent)]" />
                      <h4 className="font-medium">Context messages</h4>
                    </div>
                    <div className="max-h-72 space-y-2 overflow-y-auto">
                      {(evidence?.surroundingMessages ?? []).slice(-12).map((message) => (
                        <div key={message.id} className="rounded-2xl border border-app bg-panel-soft p-3">
                          <p className="text-xs text-app-muted">
                            {getDisplayName(message.sender, "Unknown")} - {formatTime(message.createdAt)}
                          </p>
                          <p className="mt-1 line-clamp-3 text-sm text-app">{message.content || message.messageType}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className={insetCardClass}>
                    <div className="mb-3 flex items-center gap-2 text-app">
                      <CheckCircle2 className="h-4 w-4 text-[var(--app-accent)]" />
                      <h4 className="font-medium">Appeals</h4>
                    </div>
                    <div className="mb-3 flex flex-wrap gap-2">
                      {appealStatuses.map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setAppealStatus(status)}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.16em]",
                            appealStatus === status
                              ? "border-[var(--app-accent)]/30 bg-[var(--app-accent)]/10 text-[var(--app-accent)]"
                              : "border-app bg-panel-soft text-app-muted"
                          )}
                        >
                          {status}
                        </button>
                      ))}
                    </div>
                    <div className="space-y-2">
                      {appeals.slice(0, 5).map((appeal) => (
                        <div key={appeal.id} className="rounded-2xl border border-app bg-panel-soft p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-medium text-app">{getDisplayName(appeal.user, "Appealing user")}</p>
                              <p className="mt-1 line-clamp-2 text-xs text-app-muted">{appeal.reason}</p>
                            </div>
                            <span className="rounded-full border border-app px-2 py-1 text-xs text-app-muted">{appeal.status}</span>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button className={softButtonClass} type="button" onClick={() => void submitAppealReview(appeal.id, "reviewing")}>Review</button>
                            <button className={softButtonClass} type="button" onClick={() => void submitAppealReview(appeal.id, "approve")}>Approve</button>
                            <button className={softButtonClass} type="button" onClick={() => void submitAppealReview(appeal.id, "reject")}>Reject</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className={insetCardClass}>
                    <div className="mb-3 flex items-center gap-2 text-app">
                      <History className="h-4 w-4 text-[var(--app-accent)]" />
                      <h4 className="font-medium">Abuse audit logs</h4>
                    </div>
                    <div className="max-h-60 space-y-2 overflow-y-auto">
                      {(selectedReportId ? evidence?.auditLogs ?? [] : auditLogs).map((log) => (
                        <div key={log.id} className="rounded-2xl border border-app bg-panel-soft p-3">
                          <p className="text-sm font-medium text-app">{log.action}</p>
                          <p className="mt-1 text-xs text-app-muted">{formatTime(log.createdAt)}</p>
                          {log.metadata ? <p className="mt-1 line-clamp-2 text-xs text-app-muted">{log.metadata}</p> : null}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
