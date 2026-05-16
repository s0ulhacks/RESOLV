
export default function CheckoutForm({ values, onChange, onSubmit, loading }) {

  const CHANNELS   = ["Card", "Bank Transfer", "USSD", "Mobile Money", "POS"]
  const CATEGORIES = [
    "Retail", "Crypto Exchange", "Betting / Gaming", "Luxury Goods",
    "Utilities", "E-commerce", "Food & Dining", "Telecom", "Healthcare",
  ]

  const inputStyle = {
    width:        "100%",
    padding:      "11px 14px",
    background:   "rgba(255,255,255,0.05)",
    border:       "1px solid var(--checkout-border)",
    borderRadius: "var(--radius-md)",
    color:        "var(--checkout-text)",
    fontFamily:   "var(--font-body)",
    fontSize:     14,
    outline:      "none",
    transition:   "border-color 0.2s, background 0.2s",
  }

  const labelStyle = {
    display:       "block",
    fontSize:      11,
    fontWeight:    600,
    color:         "var(--checkout-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.8px",
    marginBottom:  7,
    fontFamily:    "var(--font-body)",
  }

  // Focus/blur handlers for input highlight effect
  const onFocus = (e) => {
    e.target.style.borderColor = "var(--checkout-accent)"
    e.target.style.background  = "rgba(200,255,0,0.04)"
  }
  const onBlur = (e) => {
    e.target.style.borderColor = "var(--checkout-border)"
    e.target.style.background  = "rgba(255,255,255,0.05)"
  }

  return (
    <div style={styles.card}>

      {/* ── Card header ──────────────────────────────────── */}
      <div style={styles.cardHeader}>
        <div style={styles.cardLabel}>Transaction Details</div>
        <div style={styles.securedBadge}>
          <span style={{ fontSize: 10 }}>🔒</span>
          Secured by Squad
        </div>
      </div>
      <div style={styles.divider} />

      {/* ── ADDED: Email field ───────────────────────────────
          Squad requires the customer's email to display on
          their checkout modal and for their transaction records.
      ───────────────────────────────────────────────────── */}
      <div style={styles.field}>
        <label style={labelStyle}>Email Address</label>
        <input
          type="email"
          placeholder="customer@email.com"
          value={values.email}
          onChange={e => onChange("email", e.target.value)}
          style={inputStyle}
          onFocus={onFocus}
          onBlur={onBlur}
        />
      </div>

      {/* ── Amount field ─────────────────────────────────── */}
      <div style={styles.field}>
        <label style={labelStyle}>Amount (NGN)</label>
        <div style={{ position: "relative" }}>
          <span style={styles.currencyPrefix}>₦</span>
          <input
            type="number"
            placeholder="0.00"
            value={values.amount}
            onChange={e => onChange("amount", e.target.value)}
            style={{ ...inputStyle, paddingLeft: 30, fontFamily: "var(--font-mono)", fontSize: 15 }}
            onFocus={onFocus}
            onBlur={onBlur}
          />
        </div>
      </div>

      {/* ── Channel + Category ────────────────────────────── */}
      <div style={styles.row}>
        <div style={styles.field}>
          <label style={labelStyle}>Channel</label>
          <select
            value={values.channel}
            onChange={e => onChange("channel", e.target.value)}
            style={{ ...inputStyle, appearance: "none", cursor: "pointer" }}
          >
            {CHANNELS.map(c => <option key={c} style={{ background: "#111118" }}>{c}</option>)}
          </select>
        </div>

        <div style={styles.field}>
          <label style={labelStyle}>Category</label>
          <select
            value={values.merchantCategory}
            onChange={e => onChange("merchantCategory", e.target.value)}
            style={{ ...inputStyle, appearance: "none", cursor: "pointer" }}
          >
            {CATEGORIES.map(c => <option key={c} style={{ background: "#111118" }}>{c}</option>)}
          </select>
        </div>
      </div>

      {/* ── Location ─────────────────────────────────────── */}
      <div style={styles.field}>
        <label style={labelStyle}>Location</label>
        <input
          type="text"
          placeholder="e.g. Lagos, Nigeria"
          value={values.location}
          onChange={e => onChange("location", e.target.value)}
          style={inputStyle}
          onFocus={onFocus}
          onBlur={onBlur}
        />
      </div>

      <div style={styles.divider} />

      {/* ── Submit button ─────────────────────────────────── */}
      <button
        onClick={onSubmit}
        disabled={loading}
        style={{
          ...styles.btn,
          opacity: loading ? 0.6 : 1,
          cursor:  loading ? "not-allowed" : "pointer",
        }}
      >
        {loading ? "Analyzing & Initializing…" : "Analyze & Pay →"}
      </button>

      {/* MODIFIED: Updated footnote to mention Squad */}
      <p style={styles.footnote}>
        Fraud-scored by CoreTrust · Payment processed by Squad
      </p>
    </div>
  )
}

const styles = {
  card: {
    flex:         "1 1 360px",
    maxWidth:     420,
    background:   "var(--checkout-surface)",
    border:       "1px solid var(--checkout-border)",
    borderRadius: "var(--radius-xl)",
    padding:      28,
    boxShadow:    "inset 1px 1px 0px rgba(200,255,0,0.08)",
  },
  cardHeader: {
    display:        "flex",
    justifyContent: "space-between",
    alignItems:     "center",
    marginBottom:   16,
  },
  cardLabel: {
    fontFamily:    "var(--font-display)",
    fontSize:      20,
    color:         "var(--checkout-text)",
    letterSpacing: "1.5px",
  },
  securedBadge: {
    display:      "flex",
    alignItems:   "center",
    gap:          5,
    fontSize:     11,
    fontWeight:   600,
    color:        "var(--checkout-accent)",
    padding:      "3px 10px",
    border:       "1px solid rgba(200,255,0,0.25)",
    borderRadius: 20,
    fontFamily:   "var(--font-body)",
  },
  divider: {
    height:     1,
    background: "var(--checkout-border)",
    margin:     "16px 0",
  },
  field: {
    marginBottom: 16,
  },
  row: {
    display:             "grid",
    gridTemplateColumns: "1fr 1fr",
    gap:                 12,
  },
  currencyPrefix: {
    position:      "absolute",
    left:          11,
    top:           "50%",
    transform:     "translateY(-50%)",
    fontFamily:    "var(--font-mono)",
    fontSize:      14,
    color:         "var(--checkout-muted)",
    pointerEvents: "none",
  },
  btn: {
    width:         "100%",
    padding:       "13px",
    background:    "var(--checkout-accent)",
    color:         "#0A0A0F",
    border:        "none",
    borderRadius:  "var(--radius-md)",
    fontFamily:    "var(--font-display)",
    fontSize:      18,
    letterSpacing: "1px",
    transition:    "opacity 0.2s",
    marginBottom:  12,
  },
  footnote: {
    fontFamily: "var(--font-body)",
    fontSize:   11,
    color:      "var(--checkout-muted)",
    textAlign:  "center",
    lineHeight: 1.5,
  },
}