
import { createContext, useContext, useState } from 'react'

// Step 1: Create the context object.
const TransactionContext = createContext(null)

// Step 2: The Provider component.
export function TransactionProvider({ children }) {

  const [currentTx, setCurrentTx] = useState(null)

  const [isAnalyzing, setIsAnalyzing] = useState(false)

  return (
    <TransactionContext.Provider value={{
      currentTx,       // read the current transaction result
      setCurrentTx,    // store a new transaction result
      isAnalyzing,     // is API call pending?
      setIsAnalyzing,  // update loading state
    }}>
      {children}
    </TransactionContext.Provider>
  )
}

// Step 3: Custom hook — a shortcut so every component doesn't have

// eslint-disable-next-line react-refresh/only-export-components
export function useTransaction() {    // disabled react-refresh. error was here 
  const ctx = useContext(TransactionContext)
  if (!ctx) throw new Error('useTransaction must be used inside <TransactionProvider>')
  return ctx
}