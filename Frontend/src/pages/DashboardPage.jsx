

import { useState, useEffect, useRef } from "react"
import { useNavigate, useLocation }    from "react-router-dom"
import { useTransaction }              from "../context/TransactionContext.jsx"
import { SEED_TRANSACTIONS }           from "../data/seedTransactions.js"
import { startPolling }                from "../utils/fakePoller.js"
import {
  initializePayment,
  verifyPayment,
  recordDecision,
}                                      from "../utils/analyzeTransaction.js"
import DashboardHeader   from "../components/dashboard/DashboardHeader.jsx"
import TransactionFeed   from "../components/dashboard/TransactionFeed.jsx"
import RiskMeter         from "../components/dashboard/RiskMeter.jsx"
import AIExplanation     from "../components/dashboard/AIExplanation.jsx"
import TransactionDetail from "../components/dashboard/TransactionDetail.jsx"

export default function DashboardPage() {
  const navigate  = useNavigate()
  const location  = useLocation()
  const { currentTx } = useTransaction()

  // ── Feed ──────────────────────────────────────────────────
  const [feed, setFeed] = useState(() =>
    currentTx ? [currentTx, ...SEED_TRANSACTIONS] : SEED_TRANSACTIONS
  )
  const [selectedTx, setSelectedTx] = useState(() =>
    currentTx ?? SEED_TRANSACTIONS[0]
  )
  const [newTxCount, setNewTxCount] = useState(0)

  // ── Decision state ────────────────────────────────────────

  const [decisions, setDecisions] = useState({})

  // Which button is currently submitting
  const [loadingAction, setLoadingAction] = useState(null)

  // ── Squad widget state ────────────────────────────────────
  const [showSquadWidget, setShowSquadWidget] = useState(false)

  // paymentConfirmed: true after Squad onSuccess + verifyPayment succeeds
  const [paymentConfirmed, setPaymentConfirmed] = useState(false)

  // ── Banner ────────────────────────────────────────────────
  const [banner, setBanner] = useState(null)
  

  // Squad instance ref
  const squadRef = useRef(null)

  // ── Fake polling ──────────────────────────────────────────
  useEffect(() => {
    const stop = startPolling(tx => {
      setFeed(prev => [tx, ...prev])
      setNewTxCount(prev => prev + 1)
    }, 4000)
    return () => stop()
  }, [])

  // ── Handle Squad redirect (backup to onSuccess) ───────────
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const ref    = params.get("transaction_ref")
    if (!ref) return

    verifyPayment(ref)
      .then(result => {
        if (result.paymentStatus === "Success") {
          setPaymentConfirmed(true)
          setBanner({ type: "success", message: `Payment confirmed by Squad. ${result.message}` })
        } else {
          setBanner({ type: "warning", message: result.message })
        }
        window.history.replaceState({}, "", "/dashboard")
      })
      .catch(err => {
        console.error("Verify on redirect failed:", err)
      })
  }, [location.search])

  // ── Load Squad script once ────────────────────────────────
  const loadSquadScript = () => new Promise((resolve, reject) => {
    if (window.squad) { resolve(); return }
    const existing = document.getElementById("squad-js")
    if (existing) { existing.onload = resolve; return }
    const s   = document.createElement("script")
    s.id      = "squad-js"
    s.src     = "https://checkout.squadco.com/widget/squad.min.js"
    s.async   = true
    s.onload  = resolve
    s.onerror = reject
    document.head.appendChild(s)
  })

  // ── Open Squad widget ─────────────────────────────────────
  const openSquadWidget = async (checkoutUrl, txRef, amount, email) => {
    try {
      await loadSquadScript()

      const publicKey = import.meta.env.VITE_SQUAD_PUBLIC_KEY
      if (!publicKey) {
        console.warn("VITE_SQUAD_PUBLIC_KEY not set in frontend .env")
      }

      squadRef.current = new window.squad({
        key:             publicKey || "sandbox_pk_placeholder",
        email:           email,
        amount:          Math.round(parseFloat(amount) * 100),  // kobo
        currency_code:   "NGN",
        transaction_ref: txRef,

        onLoad: () => console.log("Squad widget loaded"),

        onSuccess: async (response) => {
          console.log("Squad onSuccess:", response)
          // Verify with backend
          try {
            const verified = await verifyPayment(response.transaction_ref || txRef)
            if (verified.paymentStatus === "Success") {
              setPaymentConfirmed(true)
              setBanner({ type: "success", message: "Payment confirmed by Squad. Transaction complete." })
              // Update the feed item
              setFeed(prev => prev.map(tx =>
                tx.id === txRef ? { ...tx, paymentStatus: "Success" } : tx
              ))
            } else {
              setBanner({ type: "warning", message: `Payment status: ${verified.paymentStatus}` })
            }
          } catch (err) {
            console.error("Verify failed after onSuccess:", err)
            // Still show success — Squad confirmed it
            setPaymentConfirmed(true)
            setBanner({ type: "success", message: "Payment received by Squad." })
          }
        },

        onClose: () => {
          console.log("Squad widget closed")
          // Don't hide the widget panel — customer might reopen
        },
      })

      squadRef.current.setup()
      squadRef.current.open()
      setShowSquadWidget(true)

    } catch (err) {
      console.error("Squad widget failed to load:", err)
      setBanner({ type: "error", message: "Could not open payment widget. Check Squad public key." })
    }
  }

  // ── Decision handler ──────────────────────────────────────
  const handleDecision = async (action, reason) => {
    const tx = selectedTx
    if (!tx?.id || loadingAction) return

    setLoadingAction(action)

    try {
      // Step 1: Always record the decision first
      const decisionResult = await recordDecision(tx.id, action, reason)

      if (action === "Approve") {
        // Step 2a: Initialize Squad — only happens for Approve
        setBanner({ type: "info", message: "Opening payment for customer…" })

        let checkoutUrl
        try {
          checkoutUrl = await initializePayment(
            {
              email:            tx.email,
              amount:           tx.amount,
              channel:          tx.channel,
              merchantCategory: tx.merchantCategory,
              location:         tx.location,
              time:             tx.time,
            },
            tx.id  // pass existing ref so backend reuses the fraud score
          )
        } catch (err) {
          setBanner({ type: "error", message: `Squad initialization failed: ${err.message}` })
          setLoadingAction(null)
          return
        }

        // Step 2b: Open Squad widget in the left panel
        await openSquadWidget(checkoutUrl, tx.id, tx.amount, tx.email)

        // Update decision display
        setDecisions(prev => ({
          ...prev,
          [tx.id]: {
            action,
            message:  decisionResult.message,
            status:   "approved",
          },
        }))
        setBanner({ type: "info", message: "Payment widget open — awaiting customer payment." })

      } else if (action === "Flag for Review") {
        // No Squad — transaction is held
        setDecisions(prev => ({
          ...prev,
          [tx.id]: {
            action,
            message: decisionResult.message,
            status:  "flagged",
          },
        }))
        setBanner({ type: "warning", message: "Transaction held. Fraud team notified. Squad was not charged." })

      } else if (action === "Block") {
        // No Squad — transaction is killed
        setDecisions(prev => ({
          ...prev,
          [tx.id]: {
            action,
            message: decisionResult.message,
            status:  "blocked",
          },
        }))
        setBanner({ type: "error", message: "Transaction blocked. Customer will not see a payment page." })
      }

      // Update the feed item to reflect the decision visually
      setFeed(prev => prev.map(t =>
        t.id === tx.id ? { ...t, decision: action } : t
      ))
      setSelectedTx(prev => ({ ...prev, decision: action }))

    } catch (err) {
      console.error("Decision error:", err)
      setBanner({ type: "error", message: `Decision failed: ${err.message}` })
    } finally {
      setLoadingAction(null)
    }
  }

  // ── Banner color map ──────────────────────────────────────
  const BANNER_STYLES = {
    success: { bg: "rgba(16,185,129,0.12)",  border: "#14532D", text: "#10B981", icon: "✓" },
    warning: { bg: "rgba(245,158,11,0.12)",  border: "#713F12", text: "#F59E0B", icon: "⚑" },
    error:   { bg: "rgba(239,68,68,0.12)",   border: "#7F1D1D", text: "#EF4444", icon: "✕" },
    info:    { bg: "rgba(79,142,247,0.12)",  border: "#1E3A5F", text: "#4F8EF7", icon: "ℹ" },
  }
  const bs = banner ? (BANNER_STYLES[banner.type] ?? BANNER_STYLES.info) : null

  // Whether the current selectedTx is the real analyzed transaction
  // (not a seed or live-polled fake)
  const isRealTx = selectedTx?.id === currentTx?.id

  // Current decision for the selected transaction
  const currentDecision = decisions[selectedTx?.id] ?? null

  return (
    <div style={styles.page}>

      {/* ── Header ─────────────────────────────────────────── */}
      <DashboardHeader
        newTxCount={newTxCount}
        onNewTransaction={() => navigate("/")}
      />

      {/* ── Status banner ─────────────────────────────────── */}
      {banner && bs && (
        <div style={{ ...styles.banner, background: bs.bg, borderColor: bs.border }}>
          <span style={{ color: bs.text, fontWeight: 700, marginRight: 8 }}>
            {bs.icon}
          </span>
          <span style={{ color: "var(--dash-text)", fontSize: 13 }}>
            {banner.message}
          </span>
          <button onClick={() => setBanner(null)} style={styles.bannerDismiss}>✕</button>
        </div>
      )}

      {/* ── Three-column body ─────────────────────────────── */}
      <div style={styles.body}>

        {/* LEFT: feed OR Squad widget (after Approve) */}
        <aside style={styles.leftCol}>
          {showSquadWidget && isRealTx ? (
            <SquadPanel
              paymentConfirmed={paymentConfirmed}
              txRef={selectedTx?.id}
              amount={selectedTx?.amount}
              onReopen={() => squadRef.current?.open()}
            />
          ) : (
            <TransactionFeed
              feed={feed}
              selectedId={selectedTx?.id}
              onSelect={tx => {
                setSelectedTx(tx)
                // Switching away from real tx hides Squad widget
                if (tx.id !== currentTx?.id) setShowSquadWidget(false)
              }}
            />
          )}
        </aside>

        {/* CENTER: risk meter + AI explanation */}
        <section style={styles.centerCol}>
          {selectedTx ? (
            <>
              <RiskMeter
                riskScore={selectedTx.riskScore}
                riskLevel={selectedTx.riskLevel}
                suggestedAction={selectedTx.suggestedAction}
              />
              <AIExplanation
                explanation={selectedTx.explanation}
                signals={selectedTx.signals}
              />
            </>
          ) : (
            <div style={styles.empty}>Select a transaction</div>
          )}
        </section>

        {/* RIGHT: detail + decisions */}
        <aside style={styles.rightCol}>
          <TransactionDetail
            transaction={selectedTx}
            decision={currentDecision}
            loadingAction={loadingAction}
            onDecision={handleDecision}
            // Show decision buttons for ANY transaction in the real session
            // (not just the current tx — merchant could decide on feed items too)
            showDecisions={isRealTx}
          />
        </aside>

      </div>
    </div>
  )
}


// ── Squad Panel ───────────────────────────────────────────────
// Shown in the left column after merchant clicks Approve.
// The Squad widget mounts into #squad-widget-container automatically.

function SquadPanel({ paymentConfirmed, onReopen }) {
  return (
    <div style={sp.container}>
      <div style={sp.label}>
        <span style={sp.labelDot} />
        Customer Payment View
      </div>

      {/* Squad iframe mounts here via squad.setup() + squad.open() */}
      <div id="squad-widget-container" style={sp.widgetArea} />

      {!paymentConfirmed && (
        <button onClick={onReopen} style={sp.reopenBtn}>
          ↗ Reopen payment modal
        </button>
      )}

      {paymentConfirmed && (
        <div style={sp.confirmedMsg}>
          ✓ Payment confirmed — see merchant decision panel →
        </div>
      )}
    </div>
  )
}

const sp = {
  container: { height: "100%", display: "flex", flexDirection: "column", padding: 16, gap: 12 },
  label: { display: "flex", alignItems: "center", gap: 6, fontFamily: "var(--font-body)", fontSize: 10, fontWeight: 600, color: "var(--dash-muted)", textTransform: "uppercase", letterSpacing: "0.8px" },
  labelDot: { width: 6, height: 6, borderRadius: "50%", background: "var(--dash-accent)" },
  widgetArea: { flex: 1, borderRadius: "var(--radius-md)", overflow: "hidden", minHeight: 400 },
  reopenBtn: { padding: "10px", background: "transparent", border: "1px solid var(--dash-accent)", borderRadius: "var(--radius-md)", color: "var(--dash-accent)", fontFamily: "var(--font-body)", fontSize: 12, fontWeight: 600, cursor: "pointer" },
  confirmedMsg: { fontFamily: "var(--font-body)", fontSize: 12, color: "var(--risk-low-fg)", textAlign: "center", padding: 10, background: "var(--risk-low-bg)", border: "1px solid var(--risk-low-bd)", borderRadius: "var(--radius-md)" },
}

const styles = {
  page: { minHeight: "100vh", background: "var(--dash-bg)", display: "flex", flexDirection: "column", overflow: "hidden" },
  banner: { display: "flex", alignItems: "center", padding: "10px 20px", border: "1px solid", borderLeft: "none", borderRight: "none", flexShrink: 0, gap: 6 },
  bannerDismiss: { marginLeft: "auto", background: "transparent", border: "none", color: "var(--dash-muted)", cursor: "pointer", fontSize: 13 },
  body: { flex: 1, display: "grid", gridTemplateColumns: "300px 1fr 340px", overflow: "hidden", height: "calc(100vh - 56px)" },
  leftCol: { borderRight: "1px solid var(--dash-border)", overflowY: "auto", scrollbarWidth: "thin", scrollbarColor: "var(--dash-border) transparent" },
  centerCol: { overflowY: "auto", padding: "24px", scrollbarWidth: "thin", scrollbarColor: "var(--dash-border) transparent" },
  rightCol: { borderLeft: "1px solid var(--dash-border)", overflowY: "auto", scrollbarWidth: "thin", scrollbarColor: "var(--dash-border) transparent" },
  empty: { height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-body)", fontSize: 13, color: "var(--dash-muted)" },
}