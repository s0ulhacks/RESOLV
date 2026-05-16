
// ── Pool of realistic Nigerian transaction data ──────────────

const AMOUNTS = [
  '3200', '12500', '45000', '78000', '120000',
  '250000', '480000', '680000', '950000', '1200000',
  '8500', '22000', '55000', '185000', '320000',
]

const CHANNELS = ['Card', 'Bank Transfer', 'USSD', 'Mobile Money', 'POS']

const CATEGORIES = [
  'Retail', 'Crypto Exchange', 'Betting / Gaming', 'Luxury Goods',
  'Utilities', 'E-commerce', 'Food & Dining', 'Telecom', 'Healthcare',
]

const LOCATIONS = [
  'Lagos, Nigeria',
  'Abuja, Nigeria',
  'Port Harcourt, Nigeria',
  'Kano, Nigeria',
  'Ibadan, Nigeria',
  'Enugu, Nigeria',
  'Benin City, Nigeria',
  'Kaduna, Nigeria',
  'Jos, Nigeria',
  'Warri, Nigeria',
]

// Pre-defined risk profiles so generated transactions feel realistic
const RISK_PROFILES = [
  // Low risk — common, everyday transactions
  {
    weight:    50, // 50% of generated transactions are low risk
    riskLevel: 'low',
    scoreRange: [5, 30],
    signalPool: [
      'Typical spend amount for category',
      'Known merchant type',
      'Business hours transaction',
      'Consistent channel usage',
      'Location matches account profile',
    ],
    action: 'Approve',
  },
  // Medium risk — worth a look
  {
    weight:    30,
    riskLevel: 'medium',
    scoreRange: [38, 65],
    signalPool: [
      'Amount above average for category',
      'Moderate-risk merchant type',
      'New location detected',
      'Channel mismatch with history',
      'Time slightly outside normal window',
    ],
    action: 'Flag for Review',
  },
  // High risk — flag immediately
  {
    weight:    20,
    riskLevel: 'high',
    scoreRange: [70, 97],
    signalPool: [
      'High-risk merchant category',
      'Amount significantly above threshold',
      'Velocity spike detected',
      'POS terminal ID unverified',
      'Unusual time pattern',
      'Location inconsistency',
    ],
    action: 'Block Transaction',
  },
]

// ── Helper functions ─────────────────────────────────────────

// Pick a random item from an array
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

// Pick a random integer between min and max (inclusive)
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min

// Pick a weighted random risk profile
// Weight 50/30/20 means low risk appears 50% of the time, etc.
function pickProfile() {
  const roll = Math.random() * 100
  let cumulative = 0
  for (const profile of RISK_PROFILES) {
    cumulative += profile.weight
    if (roll < cumulative) return profile
  }
  return RISK_PROFILES[0]
}

// Format current time as "HH:MM AM/PM"
function nowTime() {
  return new Date().toLocaleTimeString('en-NG', {
    hour:   '2-digit',
    minute: '2-digit',
  })
}

// ── Main generator ───────────────────────────────────────────

/**
 * generateFakeTransaction
 * Creates one realistic-looking fake transaction object.
 * @returns {Object} transaction — same shape as real API results
 */
export function generateFakeTransaction() {
  const profile  = pickProfile()
  const score    = randInt(profile.scoreRange[0], profile.scoreRange[1])
  const amount   = pick(AMOUNTS)
  const channel  = pick(CHANNELS)
  const category = pick(CATEGORIES)
  const location = pick(LOCATIONS)

  // Pick 2–3 signals from the pool for this risk level
  const numSignals = randInt(2, 3)
  const signals = []
  const pool = [...profile.signalPool] // copy so we can splice
  for (let i = 0; i < numSignals; i++) {
    if (!pool.length) break
    const idx = Math.floor(Math.random() * pool.length)
    signals.push(pool.splice(idx, 1)[0]) // removes picked item so no duplicates
  }

  // Build a simple explanation based on risk level
  const explanations = {
    low:    `Transaction appears within normal parameters for a ${category} payment in ${location.split(',')[0]}. No anomalous signals detected.`,
    medium: `This ${channel} payment to a ${category} merchant raised moderate signals. Manual review is advisable before approval.`,
    high:   `Multiple risk indicators detected on this ${category} transaction. Immediate action recommended to prevent potential fraud loss.`,
  }

  return {
    id:               `tx-live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    amount,
    channel,
    merchantCategory: category,
    location,
    time:             nowTime(),
    riskScore:        score,
    riskLevel:        profile.riskLevel,
    signals,
    explanation:      explanations[profile.riskLevel],
    suggestedAction:  profile.action,
    isLive:           true, // flag so the feed can show a "LIVE" badge
  }
}

// ── Polling controller ───────────────────────────────────────

/**.
 * @param {Function} onNewTransaction — callback that receives the new tx
 * @param {number}   intervalMs       — milliseconds between polls (default 12000)
 * @returns {Function} stop — call this to cancel the polling
 */
export function startPolling(onNewTransaction, intervalMs = 12000) {
  const timer = setInterval(() => {
    const tx = generateFakeTransaction()
    onNewTransaction(tx)
  }, intervalMs)

  // Return a cleanup function
  return () => clearInterval(timer)
}