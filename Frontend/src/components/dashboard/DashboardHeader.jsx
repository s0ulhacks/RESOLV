
export default function DashboardHeader({ newTxCount, onNewTransaction }) {
  return (
    <header style={styles.header}>

      {/* ── Left: Logo + live indicator ───────────────────── */}
      <div style={styles.left}>
        <span style={styles.logo}>
          CORE<span style={{ color: 'var(--dash-accent)' }}>TRUST</span>
        </span>

        {/* Separator */}
        <div style={styles.sep} />

        {/* "Fraud Intelligence" label */}
        <span style={styles.subtitle}>Fraud Intelligence</span>

        {/* Live pulse indicator */}
        <div style={styles.livePill}>
          <span style={styles.liveDot} />
          <span style={styles.liveLabel}>Live</span>
        </div>

        {/* Counter badge — only shown when live txs have arrived */}
        {newTxCount > 0 && (
          <div style={styles.countBadge}>
            +{newTxCount} new
          </div>
        )}
      </div>

      {/* ── Right: Action button ──────────────────────────── */}
      <button onClick={onNewTransaction} style={styles.btn}>
        + New Transaction
      </button>
    </header>
  )
}

const styles = {
  header: {
    height:          56,
    display:         'flex',
    alignItems:      'center',
    justifyContent:  'space-between',
    padding:         '0 20px',
    background:      'var(--dash-panel)',
    borderBottom:    '1px solid var(--dash-border)',
    flexShrink:      0, // don't let header shrink in flex column
  },

  left: {
    display:    'flex',
    alignItems: 'center',
    gap:        12,
  },

  logo: {
    fontFamily:    'var(--font-display)',
    fontSize:      20,
    color:         'var(--dash-text)',
    letterSpacing: '2px',
  },

  sep: {
    width:      1,
    height:     18,
    background: 'var(--dash-border)',
  },

  subtitle: {
    fontFamily: 'var(--font-body)',
    fontSize:   12,
    color:      'var(--dash-muted)',
    fontWeight: 400,
  },

  livePill: {
    display:      'flex',
    alignItems:   'center',
    gap:          5,
    padding:      '3px 9px',
    background:   'rgba(16,185,129,0.1)',
    border:       '1px solid rgba(16,185,129,0.25)',
    borderRadius: 20,
  },

  liveDot: {
    display:      'inline-block',
    width:        6,
    height:       6,
    borderRadius: '50%',
    background:   'var(--risk-low-fg)',
    animation:    'pulseDot 1.5s ease-in-out infinite',
  },

  liveLabel: {
    fontFamily: 'var(--font-mono)',
    fontSize:   10,
    color:      'var(--risk-low-fg)',
    fontWeight: 600,
    letterSpacing: '0.5px',
  },

  countBadge: {
    padding:      '2px 8px',
    background:   'rgba(79,142,247,0.15)',
    border:       '1px solid rgba(79,142,247,0.3)',
    borderRadius: 20,
    fontFamily:   'var(--font-mono)',
    fontSize:     10,
    color:        'var(--dash-accent)',
    fontWeight:   600,
  },

  btn: {
    padding:      '7px 14px',
    background:   'transparent',
    border:       '1px solid var(--dash-border)',
    borderRadius: 'var(--radius-sm)',
    color:        'var(--dash-text)',
    fontFamily:   'var(--font-body)',
    fontSize:     12,
    fontWeight:   500,
    cursor:       'pointer',
    transition:   'all 0.15s',
  },
}