import { Navigate, Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import Library from './pages/Library'
import Login from './pages/Login'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/app" element={<Library />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
