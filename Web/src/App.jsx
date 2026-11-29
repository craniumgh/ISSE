import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { publicRoutes } from './routes/PageRoute';
import useScrollToTop from './hooks/useScrollToTop';
function App() {
  // Scroll to top on route change     
  useScrollToTop();

  return (
    <>
      <Routes>
        {publicRoutes.map((route) => (
          <Route key={route.path} path={route.path} element={route.element} />
        ))}
      </Routes>
    </>
  );
}

export default App;
