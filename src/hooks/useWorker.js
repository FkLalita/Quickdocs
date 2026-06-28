import { useRef, useCallback } from 'react'

export function useWorker(workerUrl, options = { type: 'module' }) {
  const workerRef  = useRef(null)
  const pendingRef = useRef({})
  const counterRef = useRef(0)

  const getWorker = useCallback(() => {
    if (!workerRef.current) {
      // Accept either a URL string or a factory function
      workerRef.current = typeof workerUrl === 'function'
        ? workerUrl()
        : new Worker(workerUrl, options)

      workerRef.current.onmessage = ({ data }) => {
        const { id, ok, result, error } = data
        const pending = pendingRef.current[id]
        if (!pending) return
        delete pendingRef.current[id]
        if (ok) pending.resolve(result)
        else pending.reject(new Error(error))
      }

      workerRef.current.onerror = (e) => {
        Object.values(pendingRef.current).forEach(({ reject }) =>
          reject(new Error(e.message || 'Worker error'))
        )
        pendingRef.current  = {}
        workerRef.current   = null
      }
    }
    return workerRef.current
  }, []) // no deps — stable forever

  const call = useCallback((op, payload = {}) => {
    return new Promise((resolve, reject) => {
      const id = ++counterRef.current
      pendingRef.current[id] = { resolve, reject }
      getWorker().postMessage({ id, op, payload })
    })
  }, [getWorker])

  const terminate = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate()
      workerRef.current = null
    }
    Object.values(pendingRef.current).forEach(({ reject }) =>
      reject(new Error('Worker terminated'))
    )
    pendingRef.current = {}
  }, [])

  return { call, terminate }
}
