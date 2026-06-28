import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { FiBell } from 'react-icons/fi';
import NotificationSlider from '../components/shared/NotificationSlider';
import { useAuth } from '../context/AuthContext';

const HMLayout = () => {
  const { currentUser, logout } = useAuth();
  const [isSliderOpen, setIsSliderOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#050505] text-white flex font-sans">

      {/* Floating Sidebar */}
      <aside className="w-64 bg-[#0a0a0a] border-r border-neutral-800/60 flex flex-col justify-between hidden md:flex z-20">
        <div>
          <div className="h-20 flex items-center px-8 border-b border-neutral-800/60">
            <h2 className="text-xl font-light tracking-tight">Schoolo <span className="font-semibold text-neutral-500">System</span></h2>
          </div>

          <nav className="p-4 space-y-1">
            <NavLink to="/hm/dashboard" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"></path></svg>
              Operations Hub
            </NavLink>

            <NavLink to="/hm/teachers" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
              Faculty Provisioning
            </NavLink>

            <NavLink to="/hm/calender" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
              Academic Calender
            </NavLink>

            <NavLink to="/hm/classes" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>
              Class & Subject Engine
            </NavLink>

            <NavLink to="/hm/term" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
              <svg
                className="w-4 h-4 text-current"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              Term
            </NavLink>
          </nav>
        </div>

        {/* User Card */}
        <div className="p-4 border-t border-neutral-800/60">
          <div className="flex items-center gap-3 px-4 py-3 bg-[#050505] rounded-lg border border-neutral-800/50">
            <div className="w-8 h-8 rounded-full bg-neutral-800 flex items-center justify-center text-xs font-medium uppercase text-emerald-400 border border-neutral-700">
              {currentUser?.username.charAt(0) || 'H'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate text-white">{currentUser?.username}</p>
              <p className="text-[10px] text-neutral-500 truncate">{currentUser?.role}</p>
            </div>
            <button onClick={logout} title="End Session" className="text-neutral-500 hover:text-rose-400 transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-h-screen relative overflow-y-auto">
        <header className="h-20 border-b border-neutral-800/60 flex items-center justify-between px-8 bg-[#0a0a0a]/80 backdrop-blur-md sticky top-0 z-10">
          <div>
            <h1 className="text-xl font-medium text-neutral-200">{currentUser?.school_name || 'School Portal'}</h1>
            <p className="text-xs text-emerald-500 uppercase tracking-widest mt-0.5">Operations Command Center</p>
          </div>

          <div className="flex items-center gap-6">
            <button onClick={() => setIsSliderOpen(true)} className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-full transition-colors relative">
                <FiBell className="w-5 h-5" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-500 rounded-full border border-[#0a0a0a]"></span>
            </button>
            <div className="text-right border-l border-neutral-800 pl-6">
              <div className="text-sm font-medium text-neutral-300">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
              </div>
              <div className="text-xs text-neutral-500 font-mono">
                {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>
        </header>

        <div className="p-8">
          <Outlet />
        </div>
      </main>

      <NotificationSlider 
          isOpen={isSliderOpen} 
          onClose={() => setIsSliderOpen(false)} 
      />
    </div>
  );
};

export default HMLayout;