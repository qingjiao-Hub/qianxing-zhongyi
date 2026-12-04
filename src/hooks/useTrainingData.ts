import { useCallback, useEffect, useState } from 'react'
import { loadTrainingData, type TrainingData } from '../lib/training'
import { loadTrainingRecords, type TrainingRecord } from '../lib/trainingRecords'

export function useTrainingData() {
  const [data, setData] = useState<TrainingData | null>(null)
  const [error, setError] = useState('')
  const [records, setRecords] = useState<TrainingRecord[]>(() => loadTrainingRecords())

  useEffect(() => {
    let active = true
    loadTrainingData()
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
  }, [])

  const reloadRecords = useCallback(() => {
    setRecords(loadTrainingRecords())
  }, [])

  return { data, error, records, reloadRecords }
}
