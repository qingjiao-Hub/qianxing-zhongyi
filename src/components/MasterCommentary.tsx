import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { citationHref } from '../lib/citationTargets'
import { loadMasters, type Master } from '../lib/masters'
import {
  loadAuthorIndex,
  masterNoMentionText,
  searchByAuthor,
  type MasterSearchHit,
} from '../lib/masterSearch'

const LARGE_INDEX_BYTES = 3 * 1024 * 1024

export function MasterCommentary({ formulaName }: { formulaName: string }) {
  const [masters, setMasters] = useState<Master[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [hits, setHits] = useState<MasterSearchHit[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState<{ loaded: number; total: number } | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    loadMasters()
      .then((items) => active && setMasters(items))
      .catch(() => active && setMasters([]))
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    setSelectedId('')
    setHits(null)
    setProgress(null)
    setError('')
  }, [formulaName])

  const commentators = useMemo(
    () => masters.filter((master) => master.group === '伤寒注家').slice(0, 8),
    [masters],
  )
  const selected = commentators.find((master) => master.id === selectedId) ?? null

  const choose = async (master: Master) => {
    setSelectedId(master.id)
    setHits(null)
    setError('')
    setProgress(null)
    setLoading(true)
    try {
      const index = await loadAuthorIndex(master.id, {
        onProgress: (value) => setProgress({ loaded: value.loaded, total: value.total }),
      })
      if (!index) {
        setError('该家索引暂不可用')
        setHits([])
        return
      }
      setHits(await searchByAuthor(master.id, formulaName, 8))
    } catch {
      setError('该家索引暂不可用')
      setHits([])
    } finally {
      setLoading(false)
    }
  }

  if (commentators.length === 0) return null

  return (
    <section className="border-t border-paper-line/60 px-4 py-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-serif text-[15px] font-semibold text-ink">各家怎么说</h2>
        <span className="text-[9px] text-ink-faint">按需加载单家索引</span>
      </div>
      <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {commentators.map((master) => (
          <button
            key={master.id}
            type="button"
            onClick={() => void choose(master)}
            aria-pressed={selectedId === master.id}
            className={
              selectedId === master.id
                ? 'shrink-0 rounded-full border border-ink bg-ink px-3 py-1.5 text-[10px] font-medium text-paper-light'
                : 'shrink-0 rounded-full border border-paper-line/80 bg-paper px-3 py-1.5 text-[10px] text-ink-soft'
            }
          >
            {master.name}
          </button>
        ))}
      </div>

      {selected ? (
        <div className="mt-2">
          {loading ? (
            <div className="rounded-xl bg-paper px-3 py-2 text-[10px] text-ink-faint">
              <p>正在检索{selected.name}的著作…</p>
              {progress && progress.total > LARGE_INDEX_BYTES ? (
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-paper-deep">
                  <div
                    className="h-full rounded-full bg-cinnabar/70"
                    style={{ width: `${Math.min(100, (progress.loaded / progress.total) * 100)}%` }}
                  />
                </div>
              ) : null}
            </div>
          ) : error ? (
            <p className="text-[10px] text-ink-faint">{error}</p>
          ) : hits && hits.length === 0 ? (
            <p className="rounded-xl bg-paper px-3 py-2 text-[10px] text-ink-faint">
              {masterNoMentionText(selected.name)}
            </p>
          ) : hits ? (
            <div className="space-y-2">
              {hits.map((hit) => {
                const bookId = hit.anchor.split('#')[0]
                const href =
                  citationHref(bookId, { anchor: hit.anchor, ref: hit.ref, text: hit.text }) ??
                  `/classics/${encodeURIComponent(bookId)}?anchor=${encodeURIComponent(hit.anchor)}`
                return (
                  <article key={`${hit.anchor}-${hit.ref}`} className="rounded-xl bg-paper px-3 py-2.5">
                    <p className="text-[9px] text-cinnabar">
                      {hit.bookTitle} · {hit.ref}
                    </p>
                    <p className="mt-1 line-clamp-3 text-[10px] leading-relaxed text-ink-soft">
                      {hit.text.slice(0, 150)}
                      {hit.text.length > 150 ? '…' : ''}
                    </p>
                    {href ? (
                      <Link to={href} className="mt-1 inline-block text-[9px] text-cinnabar">
                        查看全文
                      </Link>
                    ) : null}
                  </article>
                )
              })}
            </div>
          ) : null}
        </div>
      ) : null}
      <p className="mt-2 text-[8px] text-ink-faint">
        {commentators.length} 位伤寒注家 · 论及原文按需加载
      </p>
    </section>
  )
}
