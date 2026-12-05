/**
 * 首屏预载：把各页面 chunk、药物/方剂索引和医案全文先拿到浏览器。
 * 首次打开会慢一些，但之后页面切换不再等 chunk 下载和 JSON 解析。
 */
const pageImports: Array<() => Promise<unknown>> = [
  () => import('../pages/HomePage'),
  () => import('../pages/BooksPage'),
  () => import('../pages/HerbListPage'),
  () => import('../pages/HerbDetailPage'),
  () => import('../pages/FormulaListPage'),
  () => import('../pages/FormulaDetailPage'),
  () => import('../pages/TrainPage'),
  () => import('../pages/TrainCasePage'),
  () => import('../pages/TrainStatsPage'),
  () => import('../pages/TrainRecordsPage'),
  () => import('../pages/TrainPairPage'),
  () => import('../pages/CasesPage'),
  () => import('../pages/CaseDetailPage'),
  () => import('../pages/CaseBrowsePage'),
  () => import('../pages/CaseBookPage'),
  () => import('../pages/CaseChapterPage'),
  () => import('../pages/CaseBrowseDetailPage'),
  () => import('../pages/CaseSearchPage'),
  () => import('../pages/ClassicsPage'),
  () => import('../pages/ClassicDirectoryPage'),
  () => import('../pages/ClassicSectionPage'),
  () => import('../pages/ClassicSearchPage'),
  () => import('../pages/ChallengePage'),
  () => import('../pages/LibraryPage'),
  () => import('../pages/ReadPage'),
  () => import('../pages/RecitePage'),
  () => import('../pages/SettingsPage'),
  () => import('../pages/StatsPage'),
  () => import('../pages/MastersPage'),
  () => import('../pages/TutorPage'),
  () => import('../pages/SearchPage'),
  () => import('../pages/DrillPages'),
  () => import('./herbClaims'),
  () => import('./formulaClaims'),
  () => import('./caseData').then((module) => module.loadCaseIndex()),
  () => import('./caseData').then((module) => module.loadFullText()),
]

export async function preloadApp(
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  let done = 0
  onProgress?.(0, pageImports.length)
  await Promise.allSettled(
    pageImports.map(async (load) => {
      try {
        await Promise.race([
          load(),
          new Promise((resolve) => window.setTimeout(resolve, 8000)),
        ])
      } finally {
        done += 1
        onProgress?.(done, pageImports.length)
      }
    }),
  )
}
