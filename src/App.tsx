import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { BooksProvider, useBooks } from './context/BooksContext'
import { StudyProvider } from './context/StudyContext'
import { MottoProvider } from './context/MottoContext'
import { PinyinProvider } from './context/PinyinContext'
import { MottoGate } from './components/MottoDialog'
import { GlobalAiAssistant } from './components/GlobalAiAssistant'
import { BooksPage } from './pages/BooksPage'
import { CaseDetailPage } from './pages/CaseDetailPage'
import { CasesPage } from './pages/CasesPage'
import { CaseBrowsePage } from './pages/CaseBrowsePage'
import { CaseBookPage } from './pages/CaseBookPage'
import { CaseChapterPage } from './pages/CaseChapterPage'
import { CaseBrowseDetailPage } from './pages/CaseBrowseDetailPage'
import { CaseSearchPage } from './pages/CaseSearchPage'
import { ChallengePage } from './pages/ChallengePage'
import { ClassicsPage } from './pages/ClassicsPage'
import { ClassicDirectoryPage } from './pages/ClassicDirectoryPage'
import { ClassicSectionPage } from './pages/ClassicSectionPage'
import { ClassicSearchPage } from './pages/ClassicSearchPage'
import { HomePage } from './pages/HomePage'
import { LibraryPage } from './pages/LibraryPage'
import { ReadPage } from './pages/ReadPage'
import { RecitePage } from './pages/RecitePage'
import { SettingsPage } from './pages/SettingsPage'
import { StatsPage } from './pages/StatsPage'
import { StudyPage } from './pages/StudyPage'
import { HerbListPage } from './pages/HerbListPage'
import { HerbDetailPage } from './pages/HerbDetailPage'
import { MastersPage } from './pages/MastersPage'
import { TutorPage } from './pages/TutorPage'
import { TrainPage } from './pages/TrainPage'
import { TrainCasePage } from './pages/TrainCasePage'
import { TrainStatsPage } from './pages/TrainStatsPage'
import { TrainRecordsPage } from './pages/TrainRecordsPage'
import { SearchPage } from './pages/SearchPage'
import { TrainPairPage } from './pages/TrainPairPage'
import { OnePatternPage, OneSymptomPage } from './pages/DrillPages'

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
            <Route path="/masters" element={<MastersPage />} />
            <Route path="/tutor" element={<TutorPage />} />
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
          <MottoGate />
          <GlobalAiAssistant />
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
