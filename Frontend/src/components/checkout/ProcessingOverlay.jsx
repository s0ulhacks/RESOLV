
import { useState, useEffect } from 'react'

// The messages cycle through in sequence while we wait for the API
const STATUS_MESSAGES = [
  'Connecting to CoreTrust...',
  'Extracting transaction signals...',
  'Running fraud pattern analysis...',
  'Scoring behavioral indicators...',
  'Generating risk profile...',
  'Preparing decision layer...',
]

export default function ProcessingOverlay() {

  // Which message index we're currently showing (0 → last)
  const [messageIndex, setMessageIndex] = useState(0)

  // Cycle through status messages every 1.2 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex(prev =>
        prev < STATUS_MESSAGES.length - 1 ? prev + 1 : prev
        // Once we reach the last message, stay there
      )
    }, 1200)

    // Cleanup: stop interval when overlay unmounts
    return () => clearInterval(interval)
  }, [])

  return (
    <div style={styles.overlay}>

      {/* ── Spinner ──────────────────────────────────────── */}
      <div style={styles.spinnerWrap}>
        {/* Outer static ring */}
        <div style={styles.ringOuter} />
        {/* Inner spinning ring — accent color */}
        <div style={styles.ringInner} />
        {/* Center dot */}
        <div style={styles.centerDot} />
      </div>

      {/* ── Status text ──────────────────────────────────── */}
      <div style={styles.status}>
        {/*
          key={messageIndex} forces React to re-mount this span
          each time the message changes, which re-triggers the
          fadeIn animation (the text fades in fresh each update).
        */}
        <span key={messageIndex} style={styles.message}>
          {STATUS_MESSAGES[messageIndex]}
        </span>
      </div>

      {/* ── Bottom label ─────────────────────────────────── */}
      <div style={styles.bottomLabel}>
        <span style={styles.liveDot} />
        CoreTrust AI · Real-time analysis
      </div>
    </div>
  )
}

const styles = {
  overlay: {
    position:       'fixed',
    inset:          0,         // shorthand for top/right/bottom/left: 0
    zIndex:         1000,
    background:     'rgba(5, 5, 10, 0.96)',
    backdropFilter: 'blur(8px)',
    display:        'flex',
    flexDirection:  'column',
    alignItems:     'center',
    justifyContent: 'center',
    gap:            28,
    animation:      'fadeIn 0.25s ease both',
  },

  // Wrapper positions the two rings on top of each other
  spinnerWrap: {
    position: 'relative',
    width:    80,
    height:   80,
  },

  // Static background ring
  ringOuter: {
    position:     'absolute',
    inset:        0,
    borderRadius: '50%',
    border:       '2px solid rgba(200,255,0,0.12)',
  },

  // Spinning foreground ring — only top border colored
  ringInner: {
    position:     'absolute',
    inset:        0,
    borderRadius: '50%',
    border:       '2px solid transparent',
    borderTopColor: 'var(--checkout-accent)',
    animation:    'spin 0.8s linear infinite',
  },

  // Small dot in the center
  centerDot: {
    position:     'absolute',
    top:          '50%',
    left:         '50%',
    transform:    'translate(-50%, -50%)',
    width:        10,
    height:       10,
    borderRadius: '50%',
    background:   'var(--checkout-accent)',
    boxShadow:    '0 0 12px var(--checkout-accent)',
  },

  status: {
    minHeight: 24, // prevents layout shift as messages change
    textAlign: 'center',
  },

  message: {
    display:    'inline-block',
    fontFamily: 'var(--font-mono)',
    fontSize:   13,
    color:      'var(--checkout-text)',
    animation:  'fadeIn 0.3s ease both',
    letterSpacing: '0.3px',
  },

  bottomLabel: {
    position:   'absolute',
    bottom:     32,
    fontFamily: 'var(--font-body)',
    fontSize:   11,
    color:      'var(--checkout-muted)',
    display:    'flex',
    alignItems: 'center',
    gap:        7,
    letterSpacing: '0.4px',
  },

  liveDot: {
    display:      'inline-block',
    width:        6,
    height:       6,
    borderRadius: '50%',
    background:   'var(--checkout-accent)',
    animation:    'pulseDot 1.5s ease-in-out infinite',
  },
}