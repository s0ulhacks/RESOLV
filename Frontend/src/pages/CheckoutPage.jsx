
import { useState }       from "react"
import { useNavigate }    from "react-router-dom"
import { useTransaction } from "../context/TransactionContext.jsx"
import { scoreTransaction }   from "../utils/analyzeTransaction.js"  // CHANGED
import CheckoutForm           from "../components/checkout/CheckoutForm.jsx"
import ProcessingOverlay      from "../components/checkout/ProcessingOverlay.jsx"

// Pre-filled demo scenarios — unchanged
const DEMO_SCENARIOS = [
  {
    label:       "Safe Transaction",
    tag:         "LOW RISK",
    tagColor:    "#10B981",
    description: "₦8,000 · Mobile · Grocery · Lagos · 2pm",
    hour:        14,
    values: {
      email:            "customer@example.com",
      amount:           "8000",
      channel:          "Mobile",
      merchantCategory: "Grocery",
      location:         "Lagos, Nigeria",
    },
  },
  {
    label:       "Suspicious Transaction",
    tag:         "MEDIUM RISK",
    tagColor:    "#F59E0B",
    description: "₦280,000 · ATM · ATM_Withdrawal · Ibadan · 11pm",
    hour:        23,
    values: {
      email:            "customer@example.com",
      amount:           "280000",
      channel:          "ATM",
      merchantCategory: "ATM_Withdrawal",
      location:         "Ibadan, Nigeria",
    },
  },
  {
    label:       "Fraudulent Transaction",
    tag:         "HIGH RISK",
    tagColor:    "#EF4444",
    description: "₦950,000 · Web · Transfer · Unknown · 3am",
    hour:        3,
    values: {
      email:            "customer@example.com",
      amount:           "950000",
      channel:          "Web",
      merchantCategory: "Transfer",
      location:         "Other",
    },
  },
]

export default function CheckoutPage() {
  const navigate = useNavigate()
  const { setCurrentTx, isAnalyzing, setIsAnalyzing } = useTransaction()

  const [formValues, setFormValues]   = useState({
    email: "", amount: "", channel: "Card", merchantCategory: "Retail", location: "",
  })
  const [scenarioHour, setScenarioHour] = useState(null)

  const applyScenario = (scenario) => {
    setFormValues(scenario.values)
    setScenarioHour(scenario.hour)
  }

  const handleChange = (field, value) => {
    setFormValues(prev => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async () => {
    if (!formValues.email || !formValues.amount || !formValues.location.trim()) {
      alert("Please enter email, amount, and location — or click a demo scenario.")
      return
    }

    const hour = scenarioHour ?? new Date().getHours()
    const time = `${String(hour).padStart(2, "0")}:00`
    const txData = { ...formValues, time }

    setIsAnalyzing(true)
    try {
      // CHANGED: scoreTransaction only — no Squad yet
      // Returns fraud result + transaction_ref, no checkout_url
      const result = await scoreTransaction(txData)

      // Store in context so DashboardPage can read it
      setCurrentTx(result)

      // Go to dashboard — merchant decides here before Squad opens
      navigate("/dashboard")
    } catch (err) {
      console.error("Scoring failed:", err)
      alert(`Failed: ${err.message}`)
    } finally {
      setIsAnalyzing(false)
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.bgText} aria-hidden="true">CORE<br />TRUST</div>

      <div style={styles.topBar}>
        <span style={styles.logo}>CORE<span style={{ color: "var(--checkout-accent)" }}>TRUST</span></span>
        <span style={styles.logoSub}>Fraud Intelligence Layer</span>
      </div>

      <div style={styles.metaStrip}>
        <span style={styles.metaItem}><span style={styles.liveDot} />System Active</span>
        <span style={styles.metaSep}>·</span>
        <span style={styles.metaItem}>Squad Sandbox</span>
        <span style={styles.metaSep}>·</span>
        <span style={styles.metaItem}>NGN Payment Rail</span>
      </div>

      <main style={styles.main}>
        {/* Left: heading + scenario cards */}
        <div style={styles.leftBlock}>
          <h1 style={styles.heading}>
            New<br />
            <span style={{ color: "var(--checkout-accent)" }}>Payment</span>
          </h1>
          <p style={styles.headingSub}>
            CoreTrust scores the risk before<br />
            your payment reaches Squad.
          </p>

          <div style={styles.scenarioSection}>
            <div style={styles.scenarioLabel}>Demo Scenarios</div>
            <div style={styles.scenarioCards}>
              {DEMO_SCENARIOS.map((s, i) => (
                <button key={i} onClick={() => applyScenario(s)} style={styles.scenarioCard}>
                  <span style={{
                    ...styles.scenarioTag,
                    color: s.tagColor,
                    borderColor: `${s.tagColor}44`,
                    background: `${s.tagColor}12`,
                  }}>
                    {s.tag}
                  </span>
                  <div style={styles.scenarioTitle}>{s.label}</div>
                  <div style={styles.scenarioDesc}>{s.description}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: form */}
        <CheckoutForm
          values={formValues}
          onChange={handleChange}
          onSubmit={handleSubmit}
          loading={isAnalyzing}
        />
      </main>

      {isAnalyzing && <ProcessingOverlay />}
    </div>
  )
}

const styles = {
  page: {
    position: "relative", minHeight: "100vh", background: "var(--checkout-bg)",
    overflow: "hidden", display: "flex", alignItems: "center",
    justifyContent: "center", padding: "80px 40px",
  },
  bgText: {
    position: "absolute", top: "50%", left: "50%",
    transform: "translate(-50%, -50%)",
    fontFamily: "var(--font-display)", fontSize: "clamp(120px, 20vw, 280px)",
    lineHeight: 0.9, color: "transparent",
    WebkitTextStroke: "1px rgba(200,255,0,0.06)",
    userSelect: "none", whiteSpace: "nowrap", letterSpacing: "-4px", zIndex: 0,
  },
  topBar: { position: "fixed", top: 28, left: 32, display: "flex", alignItems: "baseline", gap: 12, zIndex: 10 },
  logo: { fontFamily: "var(--font-display)", fontSize: 22, color: "var(--checkout-text)", letterSpacing: "2px" },
  logoSub: { fontFamily: "var(--font-body)", fontSize: 11, color: "var(--checkout-muted)", fontWeight: 400 },
  metaStrip: { position: "fixed", bottom: 28, left: 32, display: "flex", alignItems: "center", gap: 10, zIndex: 10 },
  metaItem: { fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--checkout-muted)", display: "flex", alignItems: "center", gap: 6 },
  liveDot: { display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: "var(--checkout-accent)", animation: "pulseDot 2s ease-in-out infinite" },
  metaSep: { color: "var(--checkout-border)", fontSize: 14 },
  main: {
    position: "relative", zIndex: 1, display: "flex", alignItems: "flex-start",
    gap: "clamp(40px, 5vw, 80px)", width: "100%", maxWidth: 1080,
    animation: "fadeUp 0.6s var(--ease-out) both",
  },
  leftBlock: { flex: "0 0 auto", width: 340, paddingTop: 8 },
  heading: {
    fontFamily: "var(--font-display)", fontSize: "clamp(52px, 7vw, 88px)",
    lineHeight: 0.92, color: "var(--checkout-text)", letterSpacing: "-1px", marginBottom: 16,
  },
  headingSub: { fontFamily: "var(--font-body)", fontSize: 13, color: "var(--checkout-muted)", lineHeight: 1.7, fontWeight: 300, marginBottom: 28 },
  scenarioSection: { marginTop: 4 },
  scenarioLabel: { fontFamily: "var(--font-body)", fontSize: 10, fontWeight: 600, color: "var(--checkout-muted)", textTransform: "uppercase", letterSpacing: "0.9px", marginBottom: 10 },
  scenarioCards: { display: "flex", flexDirection: "column", gap: 8 },
  scenarioCard: { background: "rgba(255,255,255,0.03)", border: "1px solid var(--checkout-border)", borderRadius: "var(--radius-md)", padding: "12px 14px", textAlign: "left", cursor: "pointer" },
  scenarioTag: { display: "inline-block", fontFamily: "var(--font-mono)", fontSize: 9, fontWeight: 700, letterSpacing: "0.7px", padding: "2px 7px", borderRadius: 3, border: "1px solid", marginBottom: 6 },
  scenarioTitle: { fontFamily: "var(--font-body)", fontSize: 13, fontWeight: 600, color: "var(--checkout-text)", marginBottom: 2 },
  scenarioDesc: { fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--checkout-muted)", letterSpacing: "0.2px" },
}