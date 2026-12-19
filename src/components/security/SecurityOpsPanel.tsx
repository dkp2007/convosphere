import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery } from "../../lib/supabaseBackend";
import toast from "react-hot-toast";
import {
  Activity,
  AlertTriangle,
  Bot,
  CalendarClock,
  DatabaseBackup,
  KeyRound,
  Radar,
  ShieldCheck,
} from "lucide-react";
import { api } from "../../lib/supabaseApi";
import { cn } from "../../utils/cn";

type SecuritySeverity = "info" | "low" | "medium" | "high" | "critical";
type DrillType = "secret_rotation" | "backup_restore" | "penetration_test" | "disaster_recovery";
type DrillStatus = "scheduled" | "running" | "passed" | "failed";

type SecurityOverview = {
  riskScore: number;
  criticalCount: number;
  highCount: number;
  recentEvents: number;
  botDetections: number;
  botBlocks: number;
  failedDrills: number;
  hotRateLimitBuckets: number;
};

type SecurityAuditLog = {
  id: string;
  actorUserId: string | null;
  subjectUserId: string | null;
  eventType: string;
  severity: SecuritySeverity;
  ipHash: string | null;
  userAgentHash: string | null;
  botScore: number | null;
  metadata: string;
  createdAt: number;
};

type BotDetection = {
  id: string;
  userId: string | null;
  emailHash: string | null;
  sessionTokenHash: string | null;
  score: number;
  reasons: string[];
  action: "allow" | "challenge" | "block" | "log";
  createdAt: number;
};

type RateLimitBucket = {
  id: string;
  scope: string;
  subject: string;
  count: number;
  limit: number;
  windowStartedAt: number;
  windowMs: number;
  blockedUntil: number | null;
  updatedAt: number;
};

type SecurityDrill = {
  id: string;
  drillType: DrillType;
  status: DrillStatus;
  title: string;
  scope: string;
  summary: string;
  evidenceUrl: string;
  dueAt: number | null;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
};

type Props = {
  sessionToken: string;
  softButtonClass: string;
  insetCardClass: string;
};

const drillTypeOptions: Array<{ value: DrillType; label: string; icon: typeof KeyRound }> = [
  { value: "secret_rotation", label: "Secret rotation", icon: KeyRound },
  { value: "backup_restore", label: "Backup restore", icon: DatabaseBackup },
  { value: "penetration_test", label: "Penetration test", icon: Radar },
  { value: "disaster_recovery", label: "Disaster recovery", icon: CalendarClock },
];
const drillStatusOptions: DrillStatus[] = ["scheduled", "running", "passed", "failed"];
const rateScopes = [
  "auth_sign_in",
  "auth_sign_up",
  "chat_send_message",
  "client_security_event",
];

function formatTime(timestamp: number | null) {
  if (!timestamp) return "Not set";
  return new Date(timestamp).toLocaleString();
}

function formatEventType(value: string) {
  return value.replace(/_/g, " ");
}

function severityClass(severity: SecuritySeverity) {
  if (severity === "critical") return "border-red-400 bg-red-500/10 text-red-600";
  if (severity === "high") return "border-orange-400 bg-orange-500/10 text-orange-600";
  if (severity === "medium") return "border-amber-400 bg-amber-500/10 text-amber-600";
  if (severity === "low") return "border-sky-300 bg-sky-500/10 text-sky-600";
  return "border-emerald-300 bg-emerald-500/10 text-emerald-600";
}

function actionClass(action: BotDetection["action"]) {
  if (action === "block") return "border-red-400 bg-red-500/10 text-red-600";
  if (action === "challenge") return "border-amber-400 bg-amber-500/10 text-amber-600";
  if (action === "log") return "border-sky-300 bg-sky-500/10 text-sky-600";
  return "border-emerald-300 bg-emerald-500/10 text-emerald-600";
}

export default function SecurityOpsPanel({ sessionToken, softButtonClass, insetCardClass }: Props) {
  const [rateScope, setRateScope] = useState("auth_sign_in");
  const [drillStatusFilter, setDrillStatusFilter] = useState<DrillStatus>("scheduled");
  const [drillType, setDrillType] = useState<DrillType>("secret_rotation");
  const [drillStatus, setDrillStatus] = useState<DrillStatus>("scheduled");
  const [title, setTitle] = useState("");
  const [scope, setScope] = useState("");
  const [summary, setSummary] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [dueAt, setDueAt] = useState("");

  const overview = useQuery(api.security.getOverview, { sessionToken }) as SecurityOverview | undefined;
  const auditLogQuery = useQuery(api.security.listAuditLogs, { sessionToken, limit: 80 });
  const botDetectionQuery = useQuery(api.security.listBotDetections, { sessionToken });
  const rateLimitBuckets = (useQuery(api.security.listRateLimitBuckets, {
    sessionToken,
    scope: rateScope,
  }) ?? []) as RateLimitBucket[];
  const drills = (useQuery(api.security.listDrills, {
    sessionToken,
    status: drillStatusFilter,
  }) ?? []) as SecurityDrill[];
  const recordDrill = useMutation(api.security.recordDrill);

  const auditLogs = useMemo(() => (auditLogQuery ?? []) as SecurityAuditLog[], [auditLogQuery]);
  const botDetections = useMemo(() => (botDetectionQuery ?? []) as BotDetection[], [botDetectionQuery]);
  const topAuditLogs = useMemo(() => auditLogs.slice(0, 10), [auditLogs]);
  const topBotDetections = useMemo(() => botDetections.slice(0, 8), [botDetections]);

  const handleRecordDrill = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await recordDrill({
        sessionToken,
        drillType,
        status: drillStatus,
        title,
        scope,
        summary,
        evidenceUrl: evidenceUrl.trim() || undefined,
        dueAt: dueAt ? new Date(dueAt).getTime() : undefined,
        completedAt: drillStatus === "passed" || drillStatus === "failed" ? Date.now() : undefined,
      });
      setTitle("");
      setScope("");
      setSummary("");
      setEvidenceUrl("");
      setDueAt("");
      toast.success("Security drill recorded.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not record security drill.");
    }
  };

  return (
    <div className="flex flex-col gap-5 p-5">
      <section className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-[var(--app-accent)]">
              Security operations
            </p>
            <h2 className="mt-2 text-xl font-semibold text-app">Observability and controls</h2>
          </div>
          <div className="rounded-full border border-app bg-[var(--app-panel)] px-4 py-2 text-sm text-app-muted">
            Risk score <span className="font-semibold text-app">{overview?.riskScore ?? 0}</span>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Critical", value: overview?.criticalCount ?? 0, icon: AlertTriangle },
            { label: "High", value: overview?.highCount ?? 0, icon: Activity },
            { label: "Bot blocks", value: overview?.botBlocks ?? 0, icon: Bot },
            { label: "Hot buckets", value: overview?.hotRateLimitBuckets ?? 0, icon: ShieldCheck },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className={insetCardClass}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-app-muted">{label}</span>
                <Icon className="h-4 w-4 text-[var(--app-accent)]" />
              </div>
              <p className="mt-3 text-2xl font-semibold text-app">{value}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold text-app">Audit log</h3>
            <span className="text-sm text-app-muted">{overview?.recentEvents ?? auditLogs.length} recent events</span>
          </div>
          <div className="mt-4 space-y-3">
            {topAuditLogs.length === 0 ? (
              <div className={insetCardClass}>No security audit events yet.</div>
            ) : (
              topAuditLogs.map((log) => (
                <div key={log.id} className={cn(insetCardClass, "space-y-2")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium capitalize text-app">{formatEventType(log.eventType)}</span>
                    <span className={cn("rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]", severityClass(log.severity))}>
                      {log.severity}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs text-app-muted">
                    <span>{formatTime(log.createdAt)}</span>
                    {typeof log.botScore === "number" && <span>Bot {log.botScore}</span>}
                    {log.userAgentHash && <span>UA {log.userAgentHash}</span>}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
          <h3 className="text-lg font-semibold text-app">Bot detection</h3>
          <div className="mt-4 space-y-3">
            {topBotDetections.length === 0 ? (
              <div className={insetCardClass}>No bot signals recorded.</div>
            ) : (
              topBotDetections.map((bot) => (
                <div key={bot.id} className={cn(insetCardClass, "space-y-2")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-app">Score {bot.score}</span>
                    <span className={cn("rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]", actionClass(bot.action))}>
                      {bot.action}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-xs leading-5 text-app-muted">{bot.reasons.join(", ")}</p>
                  <p className="text-xs text-app-muted">{formatTime(bot.createdAt)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-app">Rate limits</h3>
          <select
            value={rateScope}
            onChange={(event) => setRateScope(event.target.value)}
            className="rounded-full border border-app bg-[var(--app-panel)] px-4 py-2 text-sm text-app outline-none"
          >
            {rateScopes.map((scopeOption) => (
              <option key={scopeOption} value={scopeOption}>
                {scopeOption.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {rateLimitBuckets.length === 0 ? (
            <div className={insetCardClass}>No rate-limit buckets for this scope.</div>
          ) : (
            rateLimitBuckets.slice(0, 8).map((bucket) => (
              <div key={bucket.id} className={insetCardClass}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-app-muted">{bucket.subject}</span>
                  <span className="text-sm font-semibold text-app">
                    {bucket.count}/{bucket.limit}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--app-panel-strong)]">
                  <div
                    className="h-full bg-[var(--app-accent)]"
                    style={{ width: `${Math.min(100, (bucket.count / bucket.limit) * 100)}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-app-muted">
                  {bucket.blockedUntil && bucket.blockedUntil > Date.now()
                    ? `Blocked until ${formatTime(bucket.blockedUntil)}`
                    : `Updated ${formatTime(bucket.updatedAt)}`}
                </p>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <form onSubmit={handleRecordDrill} className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
          <h3 className="text-lg font-semibold text-app">Record drill</h3>
          <div className="mt-4 grid gap-3">
            <select
              value={drillType}
              onChange={(event) => setDrillType(event.target.value as DrillType)}
              className="rounded-[1rem] border border-app bg-[var(--app-panel)] px-4 py-3 text-sm text-app outline-none"
            >
              {drillTypeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              value={drillStatus}
              onChange={(event) => setDrillStatus(event.target.value as DrillStatus)}
              className="rounded-[1rem] border border-app bg-[var(--app-panel)] px-4 py-3 text-sm text-app outline-none"
            >
              {drillStatusOptions.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Drill title"
              required
              className="rounded-[1rem] border border-app bg-[var(--app-panel)] px-4 py-3 text-sm text-app outline-none"
            />
            <input
              value={scope}
              onChange={(event) => setScope(event.target.value)}
              placeholder="Scope"
              required
              className="rounded-[1rem] border border-app bg-[var(--app-panel)] px-4 py-3 text-sm text-app outline-none"
            />
            <textarea
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              placeholder="Result summary"
              required
              rows={4}
              className="rounded-[1rem] border border-app bg-[var(--app-panel)] px-4 py-3 text-sm text-app outline-none"
            />
            <input
              value={evidenceUrl}
              onChange={(event) => setEvidenceUrl(event.target.value)}
              placeholder="Evidence URL"
              className="rounded-[1rem] border border-app bg-[var(--app-panel)] px-4 py-3 text-sm text-app outline-none"
            />
            <input
              type="datetime-local"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
              className="rounded-[1rem] border border-app bg-[var(--app-panel)] px-4 py-3 text-sm text-app outline-none"
            />
            <button type="submit" className={softButtonClass}>
              Save drill
            </button>
          </div>
        </form>

        <div className="rounded-[1.5rem] border border-app bg-panel-soft p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold text-app">Drills</h3>
            <select
              value={drillStatusFilter}
              onChange={(event) => setDrillStatusFilter(event.target.value as DrillStatus)}
              className="rounded-full border border-app bg-[var(--app-panel)] px-4 py-2 text-sm text-app outline-none"
            >
              {drillStatusOptions.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-4 space-y-3">
            {drills.length === 0 ? (
              <div className={insetCardClass}>No drills in this status.</div>
            ) : (
              drills.slice(0, 8).map((drill) => {
                const drillOption = drillTypeOptions.find((option) => option.value === drill.drillType);
                const DrillIcon = drillOption?.icon ?? ShieldCheck;
                return (
                  <div key={drill.id} className={cn(insetCardClass, "space-y-2")}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <DrillIcon className="h-4 w-4 text-[var(--app-accent)]" />
                        <span className="text-sm font-medium text-app">{drill.title}</span>
                      </div>
                      <span className="rounded-full border border-app bg-[var(--app-panel)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-app-muted">
                        {drill.status}
                      </span>
                    </div>
                    <p className="text-xs leading-5 text-app-muted">{drill.scope}</p>
                    <p className="line-clamp-2 text-sm leading-6 text-app">{drill.summary}</p>
                    <div className="flex flex-wrap gap-3 text-xs text-app-muted">
                      <span>Due {formatTime(drill.dueAt)}</span>
                      {drill.completedAt && <span>Completed {formatTime(drill.completedAt)}</span>}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
