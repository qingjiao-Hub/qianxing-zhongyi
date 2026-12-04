import { useCallback, useEffect, useState } from 'react'
import { loadTrainingData, resetTrainingDataCache, type TrainingData } from '../lib/training'
import { loadTrainingRecords, type TrainingRecord } from '../lib/trainingRecords'

export function useTrainingData() {
  const [data, setData] = useState<TrainingData | null>(null)
  const [error, setError] = useState('')
  const [records, setRecords] = useState<TrainingRecord[]>(() => loadTrainingRecords())
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    loadTrainingData(undefined, { noStore: attempt > 0 })
      .then((next) => {
        if (active) setData(next)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setError(reason instanceof Error ? reason.message : '训练题库加载失败')
      })
    return () => {
      active = false
    }
  }, [attempt])

  const reloadRecords = useCallback(() => {
    setRecords(loadTrainingRecords())
  }, [])

  const retry = useCallback(() => {
    resetTrainingDataCache()
    setData(null)
    setError('')
    setAttempt((value) => value + 1)
  }, [])

  return { data, error, records, reloadRecords, retry }
}
