

const API_BASE = "http://localhost:8000"


// ── Step 1: Score only (no Squad) ────────────────────────────────────────────

/**
 *
 * @param {Object} txData  — form values from CheckoutForm
 * @returns {Promise<Object>} — fraud result normalized for frontend components
 */
export async function scoreTransaction(txData) {
  const hour = parseHour(txData.time)

  const payload = {
    email:         txData.email,
    amount:        parseFloat(txData.amount),
    channel:       txData.channel,
    merchant_type: txData.merchantCategory,
    location:      txData.location,
    hour,
  }

  const response = await fetch(`${API_BASE}/score`, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(payload),
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    throw new Error(err.detail || `Score failed: ${response.status}`)
  }

  const result = await response.json()

  // Normalize to frontend component shape
  return {
    // Original form values — for display in TransactionDetail
    amount:           txData.amount,
    channel:          txData.channel,
    merchantCategory: txData.merchantCategory,
    location:         txData.location,
    time:             txData.time,
    email:            txData.email,

    // From backend — note: NO checkoutUrl here, Squad hasn't been called
    id:              result.transaction_ref,
    riskScore:       result.risk_score,
    riskLevel:       result.risk_level.toLowerCase(),
    signals:         result.signals,
    explanation:     result.ai_explanation,
    suggestedAction: mapAction(result.recommended_action),

    // Status starts as pending — updated when merchant decides
    decisionStatus: "pending",
  }
}


// ── Step 2: Initialize Squad (only after merchant Approves) ──────────────────

/**
 * initializePayment
 * Called ONLY when merchant clicks Approve.
 *
 * @param {Object} txData         — same form values as scoreTransaction
 * @param {string} transactionRef — the CT-... ref from scoreTransaction
 * @returns {Promise<string>}     — checkout_url to pass to Squad widget
 */
export async function initializePayment(txData, transactionRef) {
  const hour = parseHour(txData.time)

  const payload = {
    transaction_ref: transactionRef,   // tells backend to re-use existing score
    email:           txData.email,
    amount:          parseFloat(txData.amount),
    channel:         txData.channel,
    merchant_type:   txData.merchantCategory,
    location:        txData.location,
    hour,
  }

  const response = await fetch(`${API_BASE}/initialize-payment`, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(payload),
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    throw new Error(err.detail || `Payment init failed: ${response.status}`)
  }

  const result = await response.json()
  return result.checkout_url
}


// ── Record decision ───────────────────────────────────────────────────────────

/**
 *
 * @param {string} transactionRef
 * @param {string} action          "Approve" | "Flag for Review" | "Block"
 * @param {string} reason          optional merchant note
 */
export async function recordDecision(transactionRef, action, reason = "") {
  const response = await fetch(`${API_BASE}/decision/${transactionRef}`, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify({ action, reason }),
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    throw new Error(err.detail || `Decision failed: ${response.status}`)
  }

  return response.json()
  // { status: "recorded", decision: {...}, message: "..." }
}


// ── Verify payment (after Squad onSuccess) ────────────────────────────────────

/**
 */
export async function verifyPayment(transactionRef) {
  const response = await fetch(`${API_BASE}/verify-payment/${transactionRef}`)

  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    throw new Error(err.detail || `Verify failed: ${response.status}`)
  }

  const result = await response.json()

  return {
    transactionRef:  result.transaction_ref,
    paymentStatus:   result.payment_status,
    amountPaid:      result.amount_paid,
    riskScore:       result.risk_score,
    riskLevel:       result.risk_level?.toLowerCase(),
    signals:         result.signals,
    explanation:     result.ai_explanation,
    suggestedAction: result.recommended_action ? mapAction(result.recommended_action) : null,
    message:         result.message,
  }
}


// ── Helpers ───────────────────────────────────────────────────────────────────

function parseHour(timeString) {
  if (!timeString) return new Date().getHours()
  const match = timeString.match(/(\d+):(\d+)\s*(AM|PM)?/i)
  if (!match) return new Date().getHours()
  let hour     = parseInt(match[1], 10)
  const period = match[3]?.toUpperCase()
  if (period === "PM" && hour !== 12) hour += 12
  if (period === "AM" && hour === 12) hour = 0
  return hour
}

function mapAction(backendAction) {
  if (!backendAction) return "Flag for Review"
  const a = backendAction.toLowerCase()
  if (a.includes("allow"))                               return "Approve"
  if (a.includes("hold") || a.includes("alert"))        return "Hold and Notify Fraud Team"
  if (a.includes("flag") || a.includes("review"))       return "Flag for Review"
  if (a.includes("block"))                              return "Block Transaction"
  if (a.includes("otp") || a.includes("verification"))  return "Require OTP Verification"
  return "Flag for Review"
}