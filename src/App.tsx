import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useOCRConfig } from './hooks/useOCRConfig';
import { useScannedPages } from './hooks/useScannedPages';
import { Dashboard } from './components/Dashboard';
import { DigitizeModal } from './components/DigitizeModal';
import { LibraryPage } from './components/LibraryPage';
import { SettingsPage } from './components/SettingsPage';
import { ChangelogPage } from './components/ChangelogPage';
import type { OCRExtraction } from './types';
import { ROUTE_HOME, ROUTE_LIBRARY, ROUTE_SETTINGS, ROUTE_CHANGELOG } from './constants';
import './App.css';

function App() {
  const ocrConfig = useOCRConfig();
  const scannedPages = useScannedPages();
  const [showDigitizeModal, setShowDigitizeModal] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleSaveScan = (extraction: OCRExtraction, title: string, tags: string[]) => {
    scannedPages.addPage(extraction, title, tags);
    setShowDigitizeModal(false);
    navigate(ROUTE_LIBRARY);
  };

  return (
    <div className="app">
      {pathname === ROUTE_LIBRARY ? (
        <LibraryPage
          pages={scannedPages.pages}
          onBackHome={() => navigate(ROUTE_HOME)}
          onDigitizeClick={() => setShowDigitizeModal(true)}
          onSettingsClick={() => navigate(ROUTE_SETTINGS)}
          onChangelogClick={() => navigate(ROUTE_CHANGELOG)}
          onUpdatePage={scannedPages.updatePage}
          onDeletePage={scannedPages.deletePage}
        />
      ) : pathname === ROUTE_SETTINGS ? (
        <SettingsPage
          config={ocrConfig.config}
          onSave={ocrConfig.setConfig}
        />
      ) : pathname === ROUTE_CHANGELOG ? (
        <ChangelogPage />
      ) : (
        <Dashboard
          onDigitizeClick={() => setShowDigitizeModal(true)}
          onLibraryClick={() => navigate(ROUTE_LIBRARY)}
          onSettingsClick={() => navigate(ROUTE_SETTINGS)}
          onChangelogClick={() => navigate(ROUTE_CHANGELOG)}
        />
      )}

      <DigitizeModal
        isOpen={showDigitizeModal}
        ocrConfig={ocrConfig.config}
        onSaveScan={handleSaveScan}
        onClose={() => setShowDigitizeModal(false)}
      />
    </div>
  );
}

export default App;
