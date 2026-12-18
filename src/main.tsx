import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AppLayout } from './components/layouts/AppLayout'
import { LandingPage } from './pages/LandingPage'
import { AuthPage } from './pages/AuthPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/reset" element={<ResetPasswordPage />} />
        <Route
          path="/home"
          element={
            <AppLayout>
              <div className="p-4">Home</div>
            </AppLayout>
          }
        />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
)
