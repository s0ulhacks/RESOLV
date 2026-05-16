
export default function TransactionFeed({ feed, selectedId, onSelect }) {
  return (
    <div style={styles.container}>

      {/* ── Panel header ──────────────────────────────────── */}
      <div style={styles.panelHeader}>
        <span style={styles.panelTitle}>Transaction Feed</span>
        {/* Live count badge */}
        <span style={styles.countChip}>{feed.length}</span>
      </div>

      {/* ── Scrollable list ───────────────────────────────── */}
      <div style={styles.list}>
        {feed.map((tx, index) => (
          <FeedItem
            key={tx.id}
            tx={tx}
            isSelected={tx.id === selectedId}
            isNew={index === 0 && tx.isLive} // only the very first live tx gets "NEW"
            onClick={() => onSelect(tx)}
          />
        ))}
      </div>
    </div>
  )
}

const styles = {
  container: {
    display:       'flex',
    flexDirection: 'column',
    height:        '100%',
  },

  panelHeader: {
    display:        'flex',
    justifyContent: 'space-between',
    alignItems:     'center',
    padding:        '14px 16px 10px',
    borderBottom:   '1px solid var(--dash-border)',
    position:       'sticky',
    top:            0,
    background:     'var(--dash-bg)',
    zIndex:         2,
  },

  panelTitle: {
    fontFamily:    'var(--font-body)',
    fontSize:      11,
    fontWeight:    600,
    color:         'var(--dash-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.8px',
  },

  countChip: {
    fontFamily:    'var(--font-mono)',
    fontSize:      10,
    color:         'var(--dash-muted)',
    padding:       '2px 7px',
    border:        '1px solid var(--dash-border)',
    borderRadius:  20,
  },

  list: {
    flex:    1,
    padding: '6px 0',
  },
}


export function FeedItem({ tx, isSelected, isNew, onClick }) {

  // Risk colors pulled from CSS vars via inline styles
  const RISK_COLORS = {
    low:    { fg: 'var(--risk-low-fg)',    bg: 'var(--risk-low-bg)',    label: 'LOW'    },
    medium: { fg: 'var(--risk-medium-fg)', bg: 'var(--risk-medium-bg)', label: 'MED'    },
    high:   { fg: 'var(--risk-high-fg)',   bg: 'var(--risk-high-bg)',   label: 'HIGH'   },
  }
  const rc = RISK_COLORS[tx.riskLevel] || RISK_COLORS.low

  const fmt = (n) => `₦${Number(n).toLocaleString('en-NG')}`

  return (
    <div
      onClick={onClick}
      style={{
        padding:        '11px 16px',
        cursor:         'pointer',
        background:     isSelected ? 'var(--dash-surface2)' : 'transparent',
        borderLeft:     isSelected
          ? `2px solid ${rc.fg}`   // accent left border when selected
          : '2px solid transparent',
        transition:     'background 0.15s',
        // New live items slide in from the left
        animation:      isNew ? 'slideInLeft 0.4s var(--ease-out) both' : 'none',
      }}
    >
      {/* ── Row 1: Amount + Risk badge ───────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
        {/* Amount */}
        <span style={{
          fontFamily: 'var(--font-mono)',
          fontSize:   13,
          fontWeight: 600,
          color:      'var(--dash-text)',
        }}>
          {fmt(tx.amount)}
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          {/* "NEW" badge for live-polled transactions */}
          {isNew && (
            <span style={{
              fontSize:   9,
              fontWeight: 700,
              fontFamily: 'var(--font-mono)',
              color:      'var(--dash-accent)',
              padding:    '1px 5px',
              border:     '1px solid var(--dash-accent)',
              borderRadius: 3,
              letterSpacing: '0.5px',
              animation:  'pulseDot 1.5s ease-in-out 3', // pulses 3 times then stops
            }}>
              NEW
            </span>
          )}

          {/* Risk level badge */}
          <span style={{
            fontFamily:    'var(--font-mono)',
            fontSize:      9,
            fontWeight:    700,
            color:         rc.fg,
            padding:       '2px 6px',
            background:    rc.bg,
            borderRadius:  3,
            letterSpacing: '0.5px',
          }}>
            {rc.label}
          </span>
        </div>
      </div>

      {/* ── Row 2: Category + Location ───────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <span style={{
          fontFamily: 'var(--font-body)',
          fontSize:   12,
          color:      'var(--dash-text)',
          opacity:    0.8,
        }}>
          {tx.merchantCategory}
        </span>
        <span style={{
          fontFamily: 'var(--font-body)',
          fontSize:   11,
          color:      'var(--dash-muted)',
        }}>
          {tx.location?.split(',')[0]}  {/* "Lagos, Nigeria" → "Lagos" */}
        </span>
      </div>

      {/* ── Row 3: Channel + Time ────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{
          fontFamily:    'var(--font-body)',
          fontSize:      10,
          color:         'var(--dash-muted)',
          padding:       '1px 6px',
          border:        '1px solid var(--dash-border)',
          borderRadius:  3,
        }}>
          {tx.channel}
        </span>
        <span style={{
          fontFamily: 'var(--font-mono)',
          fontSize:   10,
          color:      'var(--dash-muted)',
        }}>
          {tx.time}
        </span>
      </div>
    </div>
  )
}