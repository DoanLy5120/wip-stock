import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';

import StyleDetailPage from '@/pages/StyleDetail/StyleDetailPage';
import WipDashboard from '@/pages/WipDashboard/WipDashboard';

const App = () => (
  <>
    <Routes>
      <Route path="/" element={<WipDashboard />} />
      <Route path="/style/:style" element={<StyleDetailPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    <Toaster position="bottom-right" richColors />
  </>
);

export default App;
