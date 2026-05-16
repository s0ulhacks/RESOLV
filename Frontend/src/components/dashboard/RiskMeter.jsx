

import { useEffect, useState } from 'react'

// Risk-level display config
const RISK_CONFIG = {
  low:    { label: 'Low Risk',   fg: '#10B981', bg: 'rgba(16,185,129,0.08)'  },
  medium: { label: 'Review',     fg: '#F59E0B', bg: 'rgba(245,158,11,0.08)'  },
  high:   { label: 'High Risk',  fg: '#EF4444', bg: 'rgba(239,68,68,0.08)'   },
}

// Suggested action color mapping
const ACTION_COLORS = {
  'Approve':                    '#10B981',
  'Flag for Review':            '#F59E0B',
  'Require OTP Verification':   '#4F8EF7',
  'Hold and Notify Fraud Team': '#F97316',
  'Block Transaction':          '#EF4444',
}

export default function RiskMeter({ riskScore, riskLevel, suggestedAction }) {
  const rc = RISK_CONFIG[riskLevel] || RISK_CONFIG.low

  // ── SVG arc math ──────────────────────────────────────────
  const size           = 220         // SVG viewport size
  const cx             = size / 2    // center x
  const cy             = size / 2    // center y
  const radius         = 88          // arc radius
  const circumference  = 2 * Math.PI * radius  // ≈ 552.9


  const arcLength  = circumference * 0.75
  const arcGap     = circumference * 0.25

  // How much of the arc to fill based on score
  const fillLength = arcLength * (riskScore / 100)
  // eslint-disable-next-line no-unused-vars
  const emptyLength = arcLength - fillLength


  // ── Animated score count-up ───────────────────────────────
  // The displayed number counts up from 0 to riskScore over 1 second.
  const [displayScore, setDisplayScore] = useState(0)

  useEffect(() => {
    // Reset to 0 whenever riskScore changes (new transaction selected)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDisplayScore(0) // error was here. was set to riskScore, causing it to jump immediately to the final score without animating. changed to 0 to fix. Disabled react-hooks/set-state-in-effect for this line

    let frame
    const start     = performance.now()
    const duration  = 900 // ms

    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1)
      // Ease out: progress^0.5 makes it decelerate
      const eased = Math.pow(progress, 0.5)
      setDisplayScore(Math.round(eased * riskScore))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame) // cleanup
  }, [riskScore])

  const actionColor = ACTION_COLORS[suggestedAction] || '#4F8EF7'

  return (
    <div style={styles.card}>

      {/* ── Section label ─────────────────────────────────── */}
      <div style={styles.sectionLabel}>Risk Score</div>

      {/* ── SVG Arc Gauge ─────────────────────────────────── */}
      <div style={styles.gaugeWrap}>
        <svg
          width={size}
          height={size * 0.72}   // crop the bottom gap out of view
          viewBox={`0 0 ${size} ${size}`}
          style={{ overflow: 'visible', transform: 'rotate(-135deg)' }}
        >
          {/* Background track (gray arc) */}
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth={10}
            strokeDasharray={`${arcLength} ${arcGap}`}
            strokeLinecap="round"
          />

          {/*
            Foreground fill arc.
            We animate using CSS (animation defined in index.css).
            key={riskScore} remounts the element on score change
            so the animation re-runs from the beginning.
          */}
          <circle
            key={`arc-${riskScore}-${riskLevel}`}
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={rc.fg}
            strokeWidth={10}
            strokeLinecap="round"
            /*
              dasharray: [fillLength, rest]
              rest = enough to cover the remainder of the circle
            */
            strokeDasharray={`${fillLength} ${circumference - fillLength}`}
            style={{
              animation: `arcFill 0.9s var(--ease-out) both`,
              filter:    `drop-shadow(0 0 6px ${rc.fg}66)`, // soft glow
            }}
          />
        </svg>

        {/* ── Center text (overlaid on the gauge) ────────── */}
        <div style={styles.centerText}>
          {/* Count-up number */}
          <div style={{ ...styles.scoreNum, color: rc.fg }}>
            {displayScore}
          </div>
          <div style={styles.scoreLabel}>out of 100</div>

          {/* Risk level badge */}
          <div style={{
            ...styles.levelBadge,
            color:      rc.fg,
            background: rc.bg,
            border:     `1px solid ${rc.fg}33`,
          }}>
            {rc.label}
          </div>
        </div>
      </div>

      {/* ── Suggested action ──────────────────────────────── */}
      <div style={{
        ...styles.actionBox,
        borderColor: `${actionColor}33`,
        background:  `${actionColor}0D`,
      }}>
        <span style={styles.actionLabel}>Recommended Action</span>
        <span style={{ ...styles.actionValue, color: actionColor }}>
          {suggestedAction}
        </span>
      </div>
    </div>
  )
}

const styles = {
  card: {
    background:   'var(--dash-panel)',
    border:       '1px solid var(--dash-border)',
    borderRadius: 'var(--radius-lg)',
    padding:      '20px 20px 16px',
    marginBottom: 14,
  },

  sectionLabel: {
    fontFamily:    'var(--font-body)',
    fontSize:      11,
    fontWeight:    600,
    color:         'var(--dash-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.8px',
    marginBottom:  8,
  },

  gaugeWrap: {
    position:       'relative',
    display:        'flex',
    justifyContent: 'center',
    marginBottom:   8,
  },

  centerText: {
    position:       'absolute',
    bottom:         12,            // aligns with where the arc opens
    left:           '50%',
    transform:      'translateX(-50%)',
    display:        'flex',
    flexDirection:  'column',
    alignItems:     'center',
    gap:            4,
  },

  scoreNum: {
    fontFamily: 'var(--font-mono)',
    fontSize:   52,
    fontWeight: 700,
    lineHeight: 1,
  },

  scoreLabel: {
    fontFamily: 'var(--font-body)',
    fontSize:   11,
    color:      'var(--dash-muted)',
  },

  levelBadge: {
    fontFamily:    'var(--font-mono)',
    fontSize:      10,
    fontWeight:    700,
    padding:       '3px 10px',
    borderRadius:  20,
    letterSpacing: '0.5px',
    marginTop:     4,
  },

  actionBox: {
    display:        'flex',
    justifyContent: 'space-between',
    alignItems:     'center',
    padding:        '10px 14px',
    border:         '1px solid',
    borderRadius:   'var(--radius-md)',
    marginTop:      4,
  },

  actionLabel: {
    fontFamily: 'var(--font-body)',
    fontSize:   11,
    color:      'var(--dash-muted)',
  },

  actionValue: {
    fontFamily: 'var(--font-body)',
    fontSize:   12,
    fontWeight: 600,
  },
}