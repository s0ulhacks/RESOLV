
export default function AIExplanation({ explanation, signals, mlInsights }) {
  return (
    <div style={styles.container}>

      {/* ── AI Explanation card ───────────────────────────── */}
      <div style={styles.card}>
        <div style={styles.cardHeader}>
          <span style={styles.aiChip}>◈ CoreTrust AI</span>
        </div>
        <p style={styles.explanationText}>{explanation}</p>
      </div>

      {/* ── Fraud signals ─────────────────────────────────── */}
      <div style={styles.signalsCard}>
        <div style={styles.sectionLabel}>Signals Detected</div>
        <div style={styles.signalList}>
          {signals?.map((signal, i) => (
            <div key={i} style={styles.signalChip}>
              <span style={styles.signalIcon}>▲</span>
              {signal}
            </div>
          ))}
          {(!signals || signals.length === 0) && (
            <div style={styles.noSignals}>No signals detected</div>
          )}
        </div>
      </div>

      {/* ── ML Insights ───────────────────────────────────── */}
      {mlInsights && mlInsights.model_verdict !== "UNAVAILABLE" && (
        <div style={styles.mlCard}>
          <div style={styles.sectionLabel}>ML Model Insights</div>

          {/* Fraud probability bar */}
          <div style={styles.probRow}>
            <span style={styles.probLabel}>Fraud Probability</span>
            <span style={styles.probValue}>
              {(mlInsights.fraud_probability * 100).toFixed(0)}%
            </span>
          </div>
          <div style={styles.probBarTrack}>
            <div
              style={{
                ...styles.probBarFill,
                width: `${mlInsights.fraud_probability * 100}%`,
                background: mlInsights.fraud_probability >= 0.6
                  ? "#EF4444"
                  : mlInsights.fraud_probability >= 0.3
                  ? "#F59E0B"
                  : "#10B981",
              }}
            />
          </div>

          {/* Top features */}
          {mlInsights.top_features?.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div style={{ ...styles.sectionLabel, marginBottom: 8 }}>
                Top Influencing Features
              </div>
              {mlInsights.top_features.slice(0, 3).map((f, i) => (
                <div key={i} style={styles.featureRow}>
                  <span style={styles.featureName}>
                    {f.feature.replace(/_/g, " ")}
                  </span>
                  <div style={styles.featureBarTrack}>
                    <div
                      style={{
                        ...styles.featureBarFill,
                        width: `${f.importance * 100}%`,
                      }}
                    />
                  </div>
                  <span style={styles.featureScore}>
                    {(f.importance * 100).toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

    </div>
  )
}

const styles = {
  container: {
    display:       "flex",
    flexDirection: "column",
    gap:           12,
  },
  card: {
    background:   "rgba(79,142,247,0.06)",
    border:       "1px solid rgba(79,142,247,0.2)",
    borderRadius: "var(--radius-lg)",
    padding:      "16px 18px",
  },
  cardHeader:      { marginBottom: 10 },
  aiChip: {
    fontFamily:    "var(--font-mono)",
    fontSize:      10,
    fontWeight:    600,
    color:         "var(--dash-accent)",
    letterSpacing: "0.5px",
  },
  explanationText: {
    fontFamily: "var(--font-body)",
    fontSize:   13,
    color:      "var(--dash-text)",
    lineHeight: 1.75,
    fontWeight: 300,
    opacity:    0.9,
  },
  signalsCard: {
    background:   "var(--dash-panel)",
    border:       "1px solid var(--dash-border)",
    borderRadius: "var(--radius-lg)",
    padding:      "16px 18px",
  },
  sectionLabel: {
    fontFamily:    "var(--font-body)",
    fontSize:      11,
    fontWeight:    600,
    color:         "var(--dash-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.8px",
    marginBottom:  12,
  },
  signalList:  { display: "flex", flexDirection: "column", gap: 8 },
  signalChip: {
    display:      "flex",
    alignItems:   "center",
    gap:          9,
    padding:      "8px 12px",
    background:   "rgba(245,158,11,0.07)",
    border:       "1px solid rgba(245,158,11,0.2)",
    borderRadius: "var(--radius-sm)",
    fontFamily:   "var(--font-body)",
    fontSize:     12,
    color:        "#D97706",
    lineHeight:   1.3,
  },
  signalIcon:  { fontSize: 9, color: "#F59E0B", flexShrink: 0 },
  noSignals: {
    fontFamily: "var(--font-body)",
    fontSize:   12,
    color:      "var(--dash-muted)",
    fontStyle:  "italic",
  },

  // ── ML card styles ──────────────────────────────────────────────
  mlCard: {
    background:   "rgba(16,185,129,0.05)",
    border:       "1px solid rgba(16,185,129,0.18)",
    borderRadius: "var(--radius-lg)",
    padding:      "16px 18px",
  },
  probRow: {
    display:        "flex",
    justifyContent: "space-between",
    alignItems:     "center",
    marginBottom:   6,
  },
  probLabel: {
    fontFamily: "var(--font-body)",
    fontSize:   12,
    color:      "var(--dash-muted)",
  },
  probValue: {
    fontFamily: "var(--font-mono)",
    fontSize:   13,
    fontWeight: 700,
    color:      "var(--dash-text)",
  },
  probBarTrack: {
    height:       6,
    background:   "rgba(255,255,255,0.08)",
    borderRadius: 99,
    overflow:     "hidden",
  },
  probBarFill: {
    height:       "100%",
    borderRadius: 99,
    transition:   "width 0.4s ease",
  },
  featureRow: {
    display:     "flex",
    alignItems:  "center",
    gap:         10,
    marginBottom: 7,
  },
  featureName: {
    fontFamily: "var(--font-body)",
    fontSize:   11,
    color:      "var(--dash-muted)",
    width:      130,
    flexShrink: 0,
    textTransform: "capitalize",
  },
  featureBarTrack: {
    flex:         1,
    height:       4,
    background:   "rgba(255,255,255,0.08)",
    borderRadius: 99,
    overflow:     "hidden",
  },
  featureBarFill: {
    height:     "100%",
    background: "rgba(16,185,129,0.6)",
    borderRadius: 99,
  },
  featureScore: {
    fontFamily: "var(--font-mono)",
    fontSize:   10,
    color:      "var(--dash-muted)",
    width:      30,
    textAlign:  "right",
  },
}