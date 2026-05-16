
import { useState } from "react"

const RISK_CONFIG = {
  low:    { label: "Low Risk",  fg: "var(--risk-low-fg)",    bg: "var(--risk-low-bg)",    bd: "var(--risk-low-bd)"    },
  medium: { label: "Review",    fg: "var(--risk-medium-fg)", bg: "var(--risk-medium-bg)", bd: "var(--risk-medium-bd)" },
  high:   { label: "High Risk", fg: "var(--risk-high-fg)",   bg: "var(--risk-high-bg)",   bd: "var(--risk-high-bd)"   },
}

const ACTION_CONFIG = {
  "Approve":                    { color: "#10B981", icon: "✓" },
  "Flag for Review":            { color: "#F59E0B", icon: "⚑" },
  "Require OTP Verification":   { color: "#4F8EF7", icon: "⚿" },
  "Hold and Notify Fraud Team": { color: "#F97316", icon: "⏸" },
  "Block Transaction":          { color: "#EF4444", icon: "✕" },
}

// The three decision buttons — always shown when showDecisions=true
const DECISION_BUTTONS = [
  {
    action:  "Approve",
    label:   "Approve",
    icon:    "✓",
    color:   "#10B981",
    bg:      "rgba(16,185,129,0.1)",
    border:  "#14532D",
    tooltip: "Authorize — Squad checkout opens for customer",
  },
  {
    action:  "Flag for Review",
    label:   "Flag",
    icon:    "⚑",
    color:   "#F59E0B",
    bg:      "rgba(245,158,11,0.1)",
    border:  "#713F12",
    tooltip: "Hold transaction — Squad never opens",
  },
  {
    action:  "Block",
    label:   "Block",
    icon:    "✕",
    color:   "#EF4444",
    bg:      "rgba(239,68,68,0.1)",
    border:  "#7F1D1D",
    tooltip: "Kill transaction — Squad never opens",
  },
]

// Outcome display config for decided transactions
const DECISION_OUTCOMES = {
  "Approve": {
    color: "#10B981", bg: "rgba(16,185,129,0.1)", border: "#14532D",
    icon: "✓", statusLabel: "Approved — payment sent to customer",
  },
  "Flag for Review": {
    color: "#F59E0B", bg: "rgba(245,158,11,0.1)", border: "#713F12",
    icon: "⚑", statusLabel: "Held — fraud team notified",
  },
  "Block": {
    color: "#EF4444", bg: "rgba(239,68,68,0.1)", border: "#7F1D1D",
    icon: "✕", statusLabel: "Blocked — customer sees no checkout",
  },
}

const fmt = (n) => `₦${Number(n).toLocaleString("en-NG")}`

function DetailRow({ label, value, mono = false }) {
  return (
    <div style={S.detailRow}>
      <span style={S.detailLabel}>{label}</span>
      <span style={{ ...S.detailValue, fontFamily: mono ? "var(--font-mono)" : "var(--font-body)" }}>
        {value}
      </span>
    </div>
  )
}

export default function TransactionDetail({
  transaction: tx,
  decision       = null,
  loadingAction  = null,
  onDecision     = () => {},
  showDecisions  = false,
}) {
  const [reason, setReason] = useState("")

  if (!tx) {
    return (
      <div style={S.empty}>
        <div style={{ fontSize: 28, opacity: 0.2, color: "var(--dash-muted)" }}>◎</div>
        <p style={S.emptyText}>Select a transaction to view details</p>
      </div>
    )
  }

  const rc = RISK_CONFIG[tx.riskLevel]  ?? RISK_CONFIG.low
  const ac = ACTION_CONFIG[tx.suggestedAction] ?? ACTION_CONFIG["Flag for Review"]
  const outcome = decision ? DECISION_OUTCOMES[decision.action] : null

  return (
    <div style={S.container}>

      {/* ── Panel header ─────────────────────────────────── */}
      <div style={S.header}>
        <span style={S.headerTitle}>Transaction Detail</span>
        {showDecisions && (
          <span style={S.merchantBadge}>Merchant View</span>
        )}
      </div>

      {/* ── ID + time ─────────────────────────────────────── */}
      <div style={S.idRow}>
        <span style={S.txId}>{tx.id?.slice(-12).toUpperCase() ?? "TX———"}</span>
        <span style={S.txTime}>{tx.time}</span>
      </div>

      {/* ── Risk score block ──────────────────────────────── */}
      <div style={{ ...S.riskBlock, background: rc.bg, borderColor: rc.bd }}>
        <span style={{ ...S.bigScore, color: rc.fg }}>{tx.riskScore}</span>
        <div>
          <div style={{ ...S.riskLabel, color: rc.fg }}>{rc.label}</div>
          <div style={S.riskSub}>Trust Score</div>
        </div>
      </div>

      {/* ── Payment info ──────────────────────────────────── */}
      <div style={S.section}>
        <div style={S.sectionLabel}>Payment Info</div>
        <DetailRow label="Amount"   value={fmt(tx.amount)} mono />
        <DetailRow label="Channel"  value={tx.channel} />
        <DetailRow label="Category" value={tx.merchantCategory} />
        <DetailRow label="Location" value={tx.location} />
        <DetailRow label="Time"     value={tx.time} mono />
      </div>

      {/* ── Recommendation ───────────────────────────────── */}
      <div style={S.section}>
        <div style={S.sectionLabel}>CoreTrust Recommendation</div>
        <div style={{
          display: "flex", alignItems: "center", gap: 10,
          padding: "10px 12px",
          background: `${ac.color}12`,
          border: `1px solid ${ac.color}33`,
          borderRadius: "var(--radius-md)",
        }}>
          <div style={{
            width: 28, height: 28, borderRadius: "var(--radius-sm)",
            background: ac.color, color: "#fff",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 12, fontWeight: 700, flexShrink: 0,
          }}>
            {ac.icon}
          </div>
          <span style={{ fontFamily: "var(--font-body)", fontSize: 13, fontWeight: 600, color: ac.color }}>
            {tx.suggestedAction}
          </span>
        </div>
      </div>

      {/* ── Signals ──────────────────────────────────────── */}
      <div style={S.section}>
        <div style={S.sectionLabel}>Signals ({tx.signals?.length ?? 0})</div>
        {tx.signals?.map((sig, i) => (
          <div key={i} style={S.signalRow}>
            <span style={S.signalDot} />
            <span style={S.signalText}>{sig}</span>
          </div>
        ))}
      </div>

      {/* ── MERCHANT DECISION PANEL ───────────────────────────
          Only rendered for real analyzed transactions.
          Always active — no payment gate.
      ────────────────────────────────────────────────── */}
      {showDecisions && (
        <div style={S.decisionSection}>
          <div style={S.sectionLabel}>Merchant Decision</div>

          {outcome ? (
            // ── DECIDED: show outcome card ──────────────────
            <div style={{
              ...S.outcomeCard,
              background:  outcome.bg,
              borderColor: outcome.border,
            }}>
              <div style={{ ...S.outcomeIcon, background: outcome.color }}>
                {outcome.icon}
              </div>
              <div>
                <div style={{ ...S.outcomeAction, color: outcome.color }}>
                  {decision.action}
                </div>
                <div style={S.outcomeStatus}>{outcome.statusLabel}</div>
                {decision.message && (
                  <div style={S.outcomeMsg}>{decision.message}</div>
                )}
              </div>
            </div>
          ) : (
            // ── UNDECIDED: show three decision buttons ──────
            <>
              {/* Optional reason input */}
              <input
                type="text"
                placeholder="Optional: add a reason for your decision"
                value={reason}
                onChange={e => setReason(e.target.value)}
                style={S.reasonInput}
              />

              <div style={S.btnGrid}>
                {DECISION_BUTTONS.map(btn => {
                  const isLoading = loadingAction === btn.action
                  const isDisabled = loadingAction !== null  // any action in flight

                  return (
                    <button
                      key={btn.action}
                      onClick={() => !isDisabled && onDecision(btn.action, reason)}
                      disabled={isDisabled}
                      title={btn.tooltip}
                      style={{
                        ...S.decisionBtn,
                        color:       btn.color,
                        background:  btn.bg,
                        borderColor: btn.border,
                        opacity:     isDisabled && !isLoading ? 0.5 : 1,
                        cursor:      isDisabled ? "not-allowed" : "pointer",
                      }}
                    >
                      {isLoading
                        ? <span style={S.spinner} />
                        : <span style={{ fontSize: 16 }}>{btn.icon}</span>
                      }
                      <span style={S.btnLabel}>{btn.label}</span>
                    </button>
                  )
                })}
              </div>

              {/* Explain what each button does — helpful for the demo */}
              <div style={S.btnHint}>
                Approve opens Squad checkout · Flag holds · Block kills
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Source tag ───────────────────────────────────── */}
      <div style={S.sourceTag}>
        {tx.isLive
          ? "⚡ Live synthetic"
          : tx.id?.startsWith("tx-seed")
            ? "📂 Historical seed"
            : "🤖 CoreTrust · Squad Sandbox"}
      </div>
    </div>
  )
}

// ── Styles ────────────────────────────────────────────────────
const S = {
  container: { paddingBottom: 24, animation: "fadeUp 0.3s var(--ease-out) both" },
  empty: {
    height: "100%", display: "flex", flexDirection: "column",
    alignItems: "center", justifyContent: "center",
    gap: 10, padding: 24, textAlign: "center",
  },
  emptyText: { fontFamily: "var(--font-body)", fontSize: 12, color: "var(--dash-muted)", maxWidth: 200 },

  header: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "14px 16px 10px",
    borderBottom: "1px solid var(--dash-border)",
    position: "sticky", top: 0, background: "var(--dash-bg)", zIndex: 2,
  },
  headerTitle: {
    fontFamily: "var(--font-body)", fontSize: 11, fontWeight: 600,
    color: "var(--dash-muted)", textTransform: "uppercase", letterSpacing: "0.8px",
  },
  merchantBadge: {
    fontFamily: "var(--font-mono)", fontSize: 9, fontWeight: 700,
    color: "var(--dash-accent)", padding: "2px 8px",
    border: "1px solid rgba(79,142,247,0.3)", borderRadius: 20, letterSpacing: "0.5px",
  },

  idRow: {
    display: "flex", justifyContent: "space-between",
    alignItems: "center", padding: "12px 16px",
  },
  txId: { fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--dash-muted)", letterSpacing: "1px" },
  txTime: { fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--dash-muted)" },

  riskBlock: {
    margin: "0 16px 12px", padding: "14px 16px",
    borderRadius: "var(--radius-md)", border: "1px solid",
    display: "flex", alignItems: "center", gap: 14,
  },
  bigScore: { fontFamily: "var(--font-mono)", fontSize: 44, fontWeight: 700, lineHeight: 1 },
  riskLabel: { fontFamily: "var(--font-body)", fontSize: 14, fontWeight: 700 },
  riskSub: { fontFamily: "var(--font-body)", fontSize: 11, color: "var(--dash-muted)" },

  section: { padding: "12px 16px" },
  sectionLabel: {
    fontFamily: "var(--font-body)", fontSize: 10, fontWeight: 600,
    color: "var(--dash-muted)", textTransform: "uppercase",
    letterSpacing: "0.8px", marginBottom: 10,
  },
  detailRow: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "6px 0", borderBottom: "1px solid var(--dash-border)",
  },
  detailLabel: { fontFamily: "var(--font-body)", fontSize: 12, color: "var(--dash-muted)" },
  detailValue: { fontSize: 12, color: "var(--dash-text)", textAlign: "right", maxWidth: "60%" },

  signalRow: { display: "flex", alignItems: "flex-start", gap: 8, padding: "5px 0" },
  signalDot: { display: "inline-block", width: 5, height: 5, borderRadius: "50%", background: "#F59E0B", marginTop: 4, flexShrink: 0 },
  signalText: { fontFamily: "var(--font-body)", fontSize: 12, color: "var(--dash-text)", lineHeight: 1.5, opacity: 0.85 },

  // Decision panel
  decisionSection: { padding: "12px 16px", borderTop: "1px solid var(--dash-border)", marginTop: 4 },

  reasonInput: {
    width: "100%", padding: "8px 10px", marginBottom: 10,
    background: "rgba(255,255,255,0.04)", border: "1px solid var(--dash-border)",
    borderRadius: "var(--radius-sm)", color: "var(--dash-text)",
    fontFamily: "var(--font-body)", fontSize: 12, outline: "none", boxSizing: "border-box",
  },
  btnGrid: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 },
  decisionBtn: {
    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
    gap: 6, padding: "12px 8px", border: "1px solid", borderRadius: "var(--radius-md)",
    transition: "opacity 0.15s",
  },
  btnLabel: { fontFamily: "var(--font-body)", fontSize: 11, fontWeight: 700, letterSpacing: "0.3px" },
  spinner: {
    display: "inline-block", width: 12, height: 12,
    border: "2px solid rgba(255,255,255,0.2)", borderTopColor: "currentColor",
    borderRadius: "50%", animation: "spin 0.7s linear infinite",
  },
  btnHint: {
    fontFamily: "var(--font-mono)", fontSize: 9, color: "var(--dash-muted)",
    textAlign: "center", marginTop: 8, letterSpacing: "0.2px",
  },

  // Outcome card (after decision)
  outcomeCard: {
    display: "flex", alignItems: "flex-start", gap: 12, padding: 14,
    border: "1px solid", borderRadius: "var(--radius-md)",
  },
  outcomeIcon: {
    width: 36, height: 36, borderRadius: "var(--radius-sm)",
    color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: 16, fontWeight: 700, flexShrink: 0,
  },
  outcomeAction: { fontFamily: "var(--font-body)", fontSize: 14, fontWeight: 700, marginBottom: 2 },
  outcomeStatus: { fontFamily: "var(--font-body)", fontSize: 11, color: "var(--dash-muted)", marginBottom: 4 },
  outcomeMsg:    { fontFamily: "var(--font-body)", fontSize: 11, color: "var(--dash-muted)", fontStyle: "italic" },

  sourceTag: {
    margin: "8px 16px 0", fontFamily: "var(--font-mono)", fontSize: 10,
    color: "var(--dash-muted)", padding: "8px 12px",
    background: "var(--dash-surface2)", borderRadius: "var(--radius-sm)", letterSpacing: "0.2px",
  },
}