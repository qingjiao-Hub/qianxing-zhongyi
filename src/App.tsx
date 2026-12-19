import { lazy, Suspense, useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { BooksProvider, useBooks } from './context/BooksContext'
import { StudyProvider } from './context/StudyContext'
import { MottoProvider } from './context/MottoContext'
import { PinyinProvider } from './context/PinyinContext'
import { MottoGate } from './components/MottoDialog'
import { GlobalAiAssistant } from './components/GlobalAiAssistant'
import { HomePage } from './pages/HomePage'
import { StudyPage } from './pages/StudyPage'
import { REVIEW_MODE, AI_ENABLED } from './lib/compliance'

const BooksPage = lazy(() => import('./pages/BooksPage').then((m) => ({ default: m.BooksPage })))
const HerbListPage = lazy(() => import('./pages/HerbListPage').then((m) => ({ default: m.HerbListPage })))
const HerbDetailPage = lazy(() => import('./pages/HerbDetailPage').then((m) => ({ default: m.HerbDetailPage })))
const FormulaListPage = lazy(() => import('./pages/FormulaListPage').then((m) => ({ default: m.FormulaListPage })))
const FormulaDetailPage = lazy(() => import('./pages/FormulaDetailPage').then((m) => ({ default: m.FormulaDetailPage })))
const PrescriptionListPage = lazy(() => import('./pages/PrescriptionListPage').then((m) => ({ default: m.PrescriptionListPage })))
const PrescriptionEditorPage = lazy(() => import('./pages/PrescriptionEditorPage').then((m) => ({ default: m.PrescriptionEditorPage })))
const PrescriptionDetailPage = lazy(() => import('./pages/PrescriptionDetailPage').then((m) => ({ default: m.PrescriptionDetailPage })))
const TrainPage = lazy(() => import('./pages/TrainPage').then((m) => ({ default: m.TrainPage })))
const TrainCasePage = lazy(() => import('./pages/TrainCasePage').then((m) => ({ default: m.TrainCasePage })))
const TrainStatsPage = lazy(() => import('./pages/TrainStatsPage').then((m) => ({ default: m.TrainStatsPage })))
const TrainRecordsPage = lazy(() => import('./pages/TrainRecordsPage').then((m) => ({ default: m.TrainRecordsPage })))
const TrainPairPage = lazy(() => import('./pages/TrainPairPage').then((m) => ({ default: m.TrainPairPage })))
const CasesPage = lazy(() => import('./pages/CasesPage').then((m) => ({ default: m.CasesPage })))
const CaseDetailPage = lazy(() => import('./pages/CaseDetailPage').then((m) => ({ default: m.CaseDetailPage })))
const CaseBrowsePage = lazy(() => import('./pages/CaseBrowsePage').then((m) => ({ default: m.CaseBrowsePage })))
const CaseBookPage = lazy(() => import('./pages/CaseBookPage').then((m) => ({ default: m.CaseBookPage })))
const CaseChapterPage = lazy(() => import('./pages/CaseChapterPage').then((m) => ({ default: m.CaseChapterPage })))
const CaseBrowseDetailPage = lazy(() => import('./pages/CaseBrowseDetailPage').then((m) => ({ default: m.CaseBrowseDetailPage })))
const CaseSearchPage = lazy(() => import('./pages/CaseSearchPage').then((m) => ({ default: m.CaseSearchPage })))
const ClassicsPage = lazy(() => import('./pages/ClassicsPage').then((m) => ({ default: m.ClassicsPage })))
const ClassicDirectoryPage = lazy(() => import('./pages/ClassicDirectoryPage').then((m) => ({ default: m.ClassicDirectoryPage })))
const ClassicSectionPage = lazy(() => import('./pages/ClassicSectionPage').then((m) => ({ default: m.ClassicSectionPage })))
const ClassicSearchPage = lazy(() => import('./pages/ClassicSearchPage').then((m) => ({ default: m.ClassicSearchPage })))
const ChallengePage = lazy(() => import('./pages/ChallengePage').then((m) => ({ default: m.ChallengePage })))
const LibraryPage = lazy(() => import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage })))
const ReadPage = lazy(() => import('./pages/ReadPage').then((m) => ({ default: m.ReadPage })))
const RecitePage = lazy(() => import('./pages/RecitePage').then((m) => ({ default: m.RecitePage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const StatsPage = lazy(() => import('./pages/StatsPage').then((m) => ({ default: m.StatsPage })))
const MastersPage = lazy(() => import('./pages/MastersPage').then((m) => ({ default: m.MastersPage })))
const TutorPage = lazy(() => import('./pages/TutorPage').then((m) => ({ default: m.TutorPage })))
const SearchPage = lazy(() => import('./pages/SearchPage').then((m) => ({ default: m.SearchPage })))
const OneSymptomPage = lazy(() => import('./pages/DrillPages').then((m) => ({ default: m.OneSymptomPage })))
const OnePatternPage = lazy(() => import('./pages/DrillPages').then((m) => ({ default: m.OnePatternPage })))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname])
  return null
}

function ReciteRoute() {
  const location = useLocation()
  return <RecitePage key={location.search} />
}

function BookScopedApp() {
  const { currentBook } = useBooks()

  return (
    <StudyProvider key={currentBook.id} bookId={currentBook.id}>
      <MottoProvider>
        <PinyinProvider>
          <ScrollToTop />
          <Suspense fallback={<div className="flex flex-1 items-center justify-center py-20 text-[11px] text-ink-faint">正在载入…</div>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/books" element={<BooksPage />} />
            <Route path="/classics" element={<ClassicsPage />} />
            <Route path="/classics/search" element={<ClassicSearchPage />} />
            <Route path="/classics/:sourceId/:sectionId" element={<ClassicSectionPage />} />
            <Route path="/classics/:sourceId" element={<ClassicDirectoryPage />} />
            <Route path="/recite" element={<ReciteRoute />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/read" element={<ReadPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/study" element={<StudyPage />} />
            <Route path="/study/herbs" element={<HerbListPage />} />
            <Route path="/study/herbs/:herbName" element={<HerbDetailPage />} />
            <Route path="/study/formulas" element={<FormulaListPage />} />
            <Route path="/study/formulas/:formulaName" element={<FormulaDetailPage />} />
            <Route
              path="/study/prescriptions"
              element={REVIEW_MODE ? <Navigate to="/study" replace /> : <PrescriptionListPage />}
            />
            <Route
              path="/study/prescriptions/new"
              element={REVIEW_MODE ? <Navigate to="/study" replace /> : <PrescriptionEditorPage />}
            />
            <Route
              path="/study/prescriptions/:id"
              element={REVIEW_MODE ? <Navigate to="/study" replace /> : <PrescriptionDetailPage />}
            />
            <Route
              path="/study/prescriptions/:id/edit"
              element={REVIEW_MODE ? <Navigate to="/study" replace /> : <PrescriptionEditorPage />}
            />
            <Route path="/masters" element={<MastersPage />} />
            <Route
              path="/tutor"
              element={AI_ENABLED ? <TutorPage /> : <Navigate to="/study" replace />}
            />
            <Route path="/challenge" element={<ChallengePage />} />
            <Route path="/cases/browse" element={<CaseBrowsePage />} />
            <Route path="/cases/browse/case/:caseId" element={<CaseBrowseDetailPage />} />
            <Route path="/cases/browse/:book/:chapter" element={<CaseChapterPage />} />
            <Route path="/cases/browse/:book" element={<CaseBookPage />} />
            <Route path="/cases/search" element={<CaseSearchPage />} />
            <Route path="/cases" element={<CasesPage />} />
            <Route path="/cases/:caseId" element={<CaseDetailPage />} />
            <Route path="/train" element={<TrainPage />} />
            <Route path="/train/stats" element={<TrainStatsPage />} />
            <Route path="/train/records" element={<TrainRecordsPage />} />
            <Route path="/train/case/:caseId" element={<TrainCasePage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/train/pair" element={<TrainPairPage />} />
            <Route path="/train/one-symptom" element={<OneSymptomPage />} />
            <Route path="/train/one-pattern" element={<OnePatternPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
          <MottoGate />
          {AI_ENABLED ? <GlobalAiAssistant /> : null}
        </PinyinProvider>
      </MottoProvider>
    </StudyProvider>
  )
}

export default function App() {
  return (
    <BooksProvider>
      <HashRouter>
        <BookScopedApp />
      </HashRouter>
    </BooksProvider>
  )
}
