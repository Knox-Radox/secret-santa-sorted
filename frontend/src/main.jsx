import { createRoot } from 'react-dom/client';
import { HashRouter, Routes, Route, Link } from 'react-router-dom';
import Home from './pages/Home.jsx';
import Join from './pages/Join.jsx';
import Me from './pages/Me.jsx';
import Admin from './pages/Admin.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <HashRouter>
    <header><Link to="/">🎁 Secret Santa, Sorted</Link></header>
    <main>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/join/:code" element={<Join />} />
        <Route path="/me/:token" element={<Me />} />
        <Route path="/admin/:token" element={<Admin />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </main>
  </HashRouter>,
);
