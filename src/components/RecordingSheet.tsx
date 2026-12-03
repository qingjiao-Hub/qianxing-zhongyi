import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react'
import type { Clause, RecordingDoc, RecordingTag } from '../types'
import { getRecording, saveRecording, saveRecordingMeta, deleteRecording } from '../lib/recordings'
import { cn } from '../lib/cn'
import { Modal } from './Modal'
import {
  IconAlert,
  IconCheck,
  IconMic,
  IconPause,
  IconPlay,
  IconRotate,
  IconStop,
  IconTrash,
} from './Icons'

const MAX_SECONDS = 120

const TAG_OPTIONS: Array<{ value: RecordingTag; label: string; className: string }> = [
  { value: 'missed', label: '漏句', className: 'data-[active=true]:bg-cinnabar-soft data-[active=true]:text-cinnabar-deep data-[active=true]:border-cinnabar/30' },
  { value: 'typo', label: '错字', className: 'data-[active=true]:bg-amber-soft data-[active=true]:text-amber data-[active=true]:border-amber/30' },
  { value: 'unfamiliar', label: '不熟', className: 'data-[active=true]:bg-ink/[0.08] data-[active=true]:text-ink data-[active=true]:border-ink/25' },
]

type RecorderStatus = 'idle' | 'requesting' | 'recording' | 'saving'

function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0
  const minute = Math.floor(safe / 60)
  const second = safe % 60
  return `${minute}:${String(second).padStart(2, '0')}`
}

function errorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') return '麦克风权限被拒绝，请在浏览器设置中允许后重试。'
    if (error.name === 'NotFoundError') return '未找到可用的麦克风。'
    if (error.name === 'NotReadableError') return '麦克风可能被其他应用占用，请关闭后重试。'
  }
  return '无法开始录音，请确认浏览器支持麦克风录音。'
}

export function RecordingSheet({
  open,
  onClose,
  clause,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  clause: Clause
  onSaved?: () => void
}) {
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState<RecorderStatus>('idle')
  const [recording, setRecording] = useState<RecordingDoc | undefined>()
  const [audioUrl, setAudioUrl] = useState<string | undefined>()
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const [tags, setTags] = useState<RecordingTag[]>([])
  const [note, setNote] = useState('')
  const [metaDirty, setMetaDirty] = useState(false)
  const [metaStatus, setMetaStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [audioDuration, setAudioDuration] = useState(0)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)
  const startedAtRef = useRef(0)
  const elapsedRef = useRef(0)
  const tagsRef = useRef<RecordingTag[]>([])
  const noteRef = useRef('')
  const recordingRef = useRef<RecordingDoc | undefined>(undefined)
  const urlRef = useRef<string | null>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    tagsRef.current = tags
  }, [tags])

  useEffect(() => {
    noteRef.current = note
  }, [note])

  useEffect(() => {
    recordingRef.current = recording
  }, [recording])

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const attachAudio = useCallback((blob?: Blob, duration = 0) => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
    if (blob) {
      const nextUrl = URL.createObjectURL(blob)
      urlRef.current = nextUrl
      setAudioUrl(nextUrl)
    } else {
      setAudioUrl(undefined)
    }
    setCurrentTime(0)
    setAudioDuration(duration)
    setIsPlaying(false)
  }, [])

  const stopRecording = useCallback(() => {
    clearTimer()
    const recorder = mediaRecorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      setStatus('saving')
      recorder.stop()
    } else {
      stopStream()
      setStatus('idle')
    }
  }, [clearTimer, stopStream])

  const finalizeRecording = useCallback(
    async (mimeType: string) => {
      const chunks = chunksRef.current
      chunksRef.current = []
      const type = mimeType || chunks[0]?.type || 'audio/webm'
      const blob = new Blob(chunks, { type })
      const duration = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))

      if (blob.size === 0) {
        if (mountedRef.current) {
          setError('没有录到声音，请检查麦克风后重试。')
          setStatus('idle')
        }
        return
      }

      const doc: RecordingDoc = {
        itemId: clause.id,
        blob,
        mimeType: type,
        duration,
        tags: tagsRef.current,
        note: noteRef.current,
        updatedAt: new Date().toISOString(),
      }

      attachAudio(blob, duration)
      setRecording(doc)
      setStatus('idle')
      setMetaDirty(false)
      setMetaStatus('saved')
      setError('')

      try {
        await saveRecording(doc)
        onSaved?.()
      } catch {
        if (mountedRef.current) {
          setError('录音可以回放，但写入本机存储失败。请检查浏览器是否允许本地存储。')
        }
      }
    },
    [attachAudio, clause.id, onSaved],
  )

  const startRecording = useCallback(async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('当前浏览器不支持录音。建议使用最新版 Chrome、Edge 或 Safari。')
      return
    }

    setStatus('requesting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      streamRef.current = stream

      const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
      const mimeType = candidates.find((type) =>
        typeof MediaRecorder.isTypeSupported === 'function'
          ? MediaRecorder.isTypeSupported(type)
          : false,
      )
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream)

      chunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        stopStream()
        void finalizeRecording(recorder.mimeType || mimeType || '')
      }
      recorder.onerror = () => {
        clearTimer()
        stopStream()
        setError('录音过程中出现错误，请重试。')
        setStatus('idle')
      }

      mediaRecorderRef.current = recorder
      startedAtRef.current = Date.now()
      elapsedRef.current = 0
      setElapsed(0)
      recorder.start()
      setStatus('recording')

      clearTimer()
      timerRef.current = window.setInterval(() => {
        const next = Math.floor((Date.now() - startedAtRef.current) / 1000)
        elapsedRef.current = next
        if (mountedRef.current) setElapsed(next)
        if (next >= MAX_SECONDS) stopRecording()
      }, 250)
    } catch (err) {
      stopStream()
      setStatus('idle')
      setError(errorMessage(err))
    }
  }, [clearTimer, finalizeRecording, stopRecording, stopStream])

  useEffect(() => {
    if (!open) return

    let cancelled = false
    setLoading(true)
    setError('')
    setMetaDirty(false)
    setMetaStatus('idle')
    setStatus('idle')
    attachAudio(undefined)
    setRecording(undefined)
    setTags([])
    setNote('')

    getRecording(clause.id)
      .then((doc) => {
        if (cancelled) return
        setRecording(doc)
        setTags(doc?.tags ?? [])
        setNote(doc?.note ?? '')
        if (doc?.blob) attachAudio(doc.blob, doc.duration)
        setLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setLoading(false)
        setError('读取本机录音失败，可能是浏览器禁用了 IndexedDB。')
      })

    return () => {
      cancelled = true
    }
  }, [attachAudio, clause.id, open])

  useEffect(() => {
    if (open) return
    audioRef.current?.pause()
    attachAudio(undefined)
    clearTimer()
    const recorder = mediaRecorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null
      recorder.stop()
    }
    stopStream()
    setStatus('idle')
    setElapsed(0)
  }, [attachAudio, clearTimer, open, stopStream])

  useEffect(() => {
    return () => {
      clearTimer()
      const recorder = mediaRecorderRef.current
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null
        recorder.stop()
      }
      stopStream()
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current)
        urlRef.current = null
      }
    }
  }, [clearTimer, stopStream])

  const persistMeta = useCallback(async () => {
    const hasContent =
      Boolean(recordingRef.current?.blob) ||
      tagsRef.current.length > 0 ||
      noteRef.current.trim().length > 0

    if (!hasContent) {
      setMetaDirty(false)
      return
    }

    setMetaStatus('saving')
    try {
      await saveRecordingMeta(clause.id, tagsRef.current, noteRef.current)
      if (mountedRef.current) {
        setMetaStatus('saved')
        setMetaDirty(false)
        onSaved?.()
      }
    } catch {
      if (mountedRef.current) {
        setMetaStatus('idle')
        setError('标记保存失败，请检查浏览器是否允许本地存储。')
      }
    }
  }, [clause.id, onSaved])

  useEffect(() => {
    if (!open || loading || !metaDirty) return
    const timer = window.setTimeout(() => {
      void persistMeta()
    }, 900)
    return () => window.clearTimeout(timer)
  }, [loading, metaDirty, note, open, persistMeta, tags])

  const handleClose = () => {
    if (status === 'recording') {
      setError('请先停止录音，再关闭。')
      return
    }
    if (status === 'requesting') {
      setError('正在请求麦克风，请稍候再关闭。')
      return
    }
    if (metaDirty) void persistMeta()
    onClose()
  }

  const toggleTag = (tag: RecordingTag) => {
    setTags((previous) =>
      previous.includes(tag) ? previous.filter((item) => item !== tag) : [...previous, tag],
    )
    setMetaDirty(true)
  }

  const handleNoteChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setNote(event.target.value.slice(0, 200))
    setMetaDirty(true)
  }

  const confirmDelete = async () => {
    if (!window.confirm('删除这条录音和手动标记？删除后无法恢复。')) return
    try {
      await deleteRecording(clause.id)
      setRecording(undefined)
      setTags([])
      setNote('')
      setMetaDirty(false)
      setMetaStatus('idle')
      attachAudio(undefined)
      setError('')
      onSaved?.()
    } catch {
      setError('删除失败，请稍后再试。')
    }
  }

  const togglePlay = async () => {
    const audio = audioRef.current
    if (!audio || !audioUrl) return
    if (audio.paused) {
      try {
        await audio.play()
      } catch {
        setError('无法开始回放，请再点一次播放按钮。')
      }
    } else {
      audio.pause()
    }
  }

  const seek = (event: ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current
    if (!audio) return
    const value = Number(event.target.value)
    audio.currentTime = value
    setCurrentTime(value)
  }

  const duration = audioDuration || recording?.duration || 0
  const hasAudio = Boolean(recording?.blob && audioUrl)
  const hasSavedMeta =
    Boolean(recording) && (recording?.tags.length || recording?.note || recording?.blob)

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={`第 ${clause.number} 条 · 录音对照`}
      subtitle="录音只保存在本机浏览器"
      widthClass="sm:max-w-4xl"
    >
      <div className="px-5 py-5 sm:px-6">
        <div className="grid gap-5 lg:grid-cols-[1.08fr_0.92fr] lg:gap-6">
          <div className="contents">
            <div className="relative order-1 overflow-hidden rounded-2xl border border-paper-line/80 bg-paper-light p-5 lg:col-start-1 lg:row-start-1">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] tracking-[0.18em] text-ink-faint">原文对照</span>
                <span className="max-w-[58%] truncate rounded-full bg-ink/[0.055] px-2 py-0.5 text-[10px] text-ink-faint" title={clause.note}>
                  {clause.note}
                </span>
              </div>
              <p className="mt-4 font-serif text-[17px] leading-[2] tracking-[0.04em] text-ink sm:text-[19px]">
                {clause.original}
              </p>
              <p className="mt-4 border-t border-paper-line/60 pt-3 text-[11px] text-ink-faint">
                回放时逐句对照，听起来含混的地方可以暂停后标记。
              </p>
            </div>

            <div className="order-3 mt-4 rounded-2xl border border-paper-line/80 bg-paper-light p-4 lg:col-start-1 lg:row-start-2 lg:mt-0">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-ink">手动标记</h3>
                <span className="text-[10px] text-ink-faint">
                  {metaStatus === 'saving'
                    ? '保存中…'
                    : metaStatus === 'saved'
                      ? '已保存'
                      : hasSavedMeta
                        ? '自动保存'
                        : '可选'}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {TAG_OPTIONS.map((option) => {
                  const active = tags.includes(option.value)
                  return (
                    <button
                      key={option.value}
                      type="button"
                      data-active={active}
                      onClick={() => toggleTag(option.value)}
                      aria-pressed={active}
                      className={cn(
                        'inline-flex min-h-9 items-center gap-1.5 rounded-full border border-paper-line/80 px-3 text-xs text-ink-soft transition active:scale-[0.98]',
                        option.className,
                      )}
                    >
                      {active ? <IconCheck className="h-3.5 w-3.5" /> : null}
                      {option.label}
                    </button>
                  )
                })}
              </div>
              <textarea
                value={note}
                onChange={handleNoteChange}
                rows={3}
                maxLength={200}
                placeholder="例如：漏了「脉缓」，或把「恶寒」背成了「恶风」……"
                className="mt-3 w-full resize-none rounded-xl border border-paper-line/80 bg-paper px-3 py-2.5 text-[13px] leading-relaxed text-ink outline-none transition placeholder:text-ink-faint/70 focus:border-cinnabar/40 focus:ring-2 focus:ring-cinnabar/10"
              />
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="text-[10px] text-ink-faint">{note.length}/200</span>
                <button
                  type="button"
                  onClick={() => void persistMeta()}
                  disabled={!metaDirty}
                  className="rounded-full border border-paper-line bg-paper px-3 py-1.5 text-[11px] text-ink-soft transition enabled:hover:border-cinnabar/35 enabled:hover:text-cinnabar disabled:opacity-40"
                >
                  保存标记
                </button>
              </div>
            </div>
          </div>

          <div className="order-2 min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <div className="rounded-2xl border border-paper-line/80 bg-paper-light p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cinnabar-soft text-cinnabar">
                    <IconMic className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-ink">背诵录音</h3>
                    <p className="text-[10px] text-ink-faint">
                      {hasAudio ? '仅保留最近一次' : '最长 2 分钟'}
                    </p>
                  </div>
                </div>
                {hasAudio ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-jade-soft px-2 py-1 text-[10px] font-medium text-jade">
                    <span className="h-1.5 w-1.5 rounded-full bg-jade" />
                    已有录音
                  </span>
                ) : null}
              </div>

              {loading ? (
                <div className="flex h-44 items-center justify-center">
                  <span className="h-6 w-6 animate-spin rounded-full border-2 border-paper-line border-t-cinnabar" />
                </div>
              ) : status === 'requesting' ? (
                <div className="flex h-44 flex-col items-center justify-center gap-3 text-center">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-paper-line border-t-cinnabar" />
                  <p className="text-xs text-ink-faint">正在请求麦克风权限…</p>
                </div>
              ) : status === 'recording' ? (
                <div className="flex h-44 flex-col items-center justify-center">
                  <div className="flex h-12 items-end gap-1" aria-hidden="true">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((index) => (
                      <span
                        key={index}
                        className="w-1.5 animate-soft-pulse rounded-full bg-cinnabar"
                        style={{
                          height: `${16 + ((index * 7) % 26)}px`,
                          animationDelay: `${index * 90}ms`,
                        }}
                      />
                    ))}
                  </div>
                  <p className="mt-4 font-serif text-3xl tabular-nums text-ink">
                    {formatTime(elapsed)}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-faint">正在录音 · 点击下方停止并保存</p>
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-paper-light transition active:scale-[0.99]"
                  >
                    <IconStop className="h-4 w-4" />
                    停止并保存
                  </button>
                </div>
              ) : status === 'saving' ? (
                <div className="flex h-44 flex-col items-center justify-center gap-3 text-center">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-paper-line border-t-cinnabar" />
                  <p className="text-xs text-ink-faint">正在保存录音…</p>
                </div>
              ) : hasAudio ? (
                <div className="pt-1">
                  <audio
                    ref={audioRef}
                    src={audioUrl}
                    preload="metadata"
                    onLoadedMetadata={(event) => {
                      const value = event.currentTarget.duration
                      if (Number.isFinite(value)) setAudioDuration(value)
                    }}
                    onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onEnded={() => {
                      setIsPlaying(false)
                      setCurrentTime(0)
                    }}
                  />
                  <div className="flex items-center gap-3 pt-3">
                    <button
                      type="button"
                      onClick={() => void togglePlay()}
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-cinnabar text-paper-light shadow-seal transition active:scale-[0.97]"
                      aria-label={isPlaying ? '暂停回放' : '播放录音'}
                    >
                      {isPlaying ? (
                        <IconPause className="h-5 w-5" />
                      ) : (
                        <IconPlay className="h-5 w-5" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <input
                        type="range"
                        min={0}
                        max={Math.max(duration, 1)}
                        step={0.1}
                        value={Math.min(currentTime, duration || 0)}
                        onChange={seek}
                        className="recording-range w-full"
                        aria-label="回放进度"
                      />
                      <div className="mt-1 flex justify-between text-[10px] tabular-nums text-ink-faint">
                        <span>{formatTime(currentTime)}</span>
                        <span>{formatTime(duration)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void startRecording()}
                      className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-paper-line bg-paper text-xs text-ink-soft transition active:scale-[0.99]"
                    >
                      <IconRotate className="h-3.5 w-3.5" />
                      重新录音
                    </button>
                    <button
                      type="button"
                      onClick={() => void confirmDelete()}
                      className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-paper-line bg-paper px-3 text-xs text-ink-faint transition hover:text-cinnabar active:scale-[0.99]"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                      删除
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex h-44 flex-col items-center justify-center text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full border border-cinnabar/20 bg-cinnabar-soft text-cinnabar">
                    <IconMic className="h-6 w-6" />
                  </span>
                  <p className="mt-3 text-sm font-medium text-ink">录下这一条的背诵</p>
                  <p className="mt-1 max-w-[220px] text-[11px] leading-relaxed text-ink-faint">
                    回放时对照原文，手动标记漏句或错字。
                  </p>
                  <button
                    type="button"
                    onClick={() => void startRecording()}
                    className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-cinnabar px-6 text-sm font-medium text-paper-light shadow-seal transition active:scale-[0.99]"
                  >
                    <IconMic className="h-4 w-4" />
                    开始录音
                  </button>
                </div>
              )}

              {error ? (
                <div className="mt-3 flex items-start gap-2 rounded-xl bg-cinnabar-soft/70 px-3 py-2 text-[11px] leading-relaxed text-cinnabar-deep">
                  <IconAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              <p className="mt-3 border-t border-paper-line/60 pt-3 text-[10px] leading-relaxed text-ink-faint">
                录音保存在本机 IndexedDB，不会上传。更换浏览器或清除站点数据后会丢失。
              </p>
            </div>

            <div className="mt-3 rounded-2xl border border-dashed border-paper-line bg-transparent px-4 py-3 text-[11px] leading-relaxed text-ink-faint">
              第一版不做自动语音识别。请用自己的耳朵对照原文，标记后再复习。
            </div>
          </div>
        </div>
      </div>
    </Modal>
  )
}
