import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'

// Lazy load every tool — each only downloads when the user navigates to it
// This keeps the initial bundle tiny (~200KB) regardless of how many tools exist

// PDF tools
const Compress = lazy(() => import('./pages/pdf/Compress'))
const Merge = lazy(() => import('./pages/pdf/Merge'))
const Split = lazy(() => import('./pages/pdf/Split'))
const Rotate = lazy(() => import('./pages/pdf/Rotate'))
const Protect = lazy(() => import('./pages/pdf/Protect'))
const Unlock = lazy(() => import('./pages/pdf/Unlock'))
const Watermark = lazy(() => import('./pages/pdf/Watermark'))
const PageNumbers = lazy(() => import('./pages/pdf/PageNumbers'))
const Sign = lazy(() => import('./pages/pdf/Sign'))
const ToImages = lazy(() => import('./pages/pdf/ToImages'))

// Convert tools
const ImageToPdf = lazy(() => import('./pages/convert/ImageToPdf'))
const DocToPdf = lazy(() => import('./pages/convert/DocToPdf'))

// Image tools
const PassportPhoto = lazy(() => import('./pages/image/PassportPhoto'))
const ImageCompress = lazy(() => import('./pages/image/Compress'))
const ImageConvert = lazy(() => import('./pages/image/Convert'))
const ImageResize = lazy(() => import('./pages/image/Resize'))

// Utility tools
const QrGenerator = lazy(() => import('./pages/utility/QrGenerator'))
const WordCounter = lazy(() => import('./pages/utility/WordCounter'))
const OcrPdf = lazy(() => import('./pages/utility/OcrPdf'))

function ToolLoader() {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      minHeight: '60vh', flexDirection: 'column', gap: 16,
    }}>
      <div style={{
        width: 36, height: 36,
        border: '3px solid #2a2a45',
        borderTop: '3px solid #7c6af7',
        borderRadius: '50%',
        animation: 'spin 0.7s linear infinite',
      }} />
      <p style={{ color: '#7a7a9a', fontSize: 13, margin: 0 }}>Loading tool…</p>
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Suspense fallback={<ToolLoader />}>
          <Routes>
            <Route path="/" element={<Home />} />

            {/* PDF */}
            <Route path="/pdf/compress" element={<Compress />} />
            <Route path="/pdf/merge" element={<Merge />} />
            <Route path="/pdf/split" element={<Split />} />
            <Route path="/pdf/rotate" element={<Rotate />} />
            <Route path="/pdf/protect" element={<Protect />} />
            <Route path="/pdf/unlock" element={<Unlock />} />
            <Route path="/pdf/watermark" element={<Watermark />} />
            <Route path="/pdf/page-numbers" element={<PageNumbers />} />
            <Route path="/pdf/sign" element={<Sign />} />
            <Route path="/pdf/to-images" element={<ToImages />} />

            {/* Convert */}
            <Route path="/convert/image-to-pdf" element={<ImageToPdf />} />
            <Route path="/convert/doc-to-pdf" element={<DocToPdf />} />

            {/* Image */}
            <Route path="/image/passport" element={<PassportPhoto />} />
            <Route path="/image/compress" element={<ImageCompress />} />
            <Route path="/image/convert" element={<ImageConvert />} />
            <Route path="/image/resize" element={<ImageResize />} />

            {/* Utility */}
            <Route path="/utility/qr" element={<QrGenerator />} />
            <Route path="/utility/word-counter" element={<WordCounter />} />
            <Route path="/utility/ocr" element={<OcrPdf />} />

            {/* 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </Layout>
    </BrowserRouter>
  )
}

function NotFound() {
  return (
    <div style={{ textAlign: 'center', padding: '80px 24px' }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
      <h2 style={{ color: '#e0e0f0', margin: '0 0 8px' }}>Page not found</h2>
      <p style={{ color: '#7a7a9a', margin: '0 0 24px' }}>
        That tool doesn't exist — yet.
      </p>
      <a href="/" style={{
        color: '#7c6af7', textDecoration: 'none', fontSize: 14,
        border: '1px solid #7c6af7', padding: '8px 20px', borderRadius: 8,
      }}>
        Back to tools
      </a>
    </div>
  )
}
