import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { FiBell, FiSearch, FiEdit3, FiX } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import NotificationSlider from '../components/shared/NotificationSlider';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

const PrincipalLayout = () => {
  const { currentUser, login, logout } = useAuth();
  const navigate = useNavigate();
  const [isSliderOpen, setIsSliderOpen] = useState(false);
  const searchInputRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');

  // School Name Modal
  const [isSchoolModalOpen, setIsSchoolModalOpen] = useState(false);
  const [newSchoolName, setNewSchoolName] = useState(currentUser?.school_name || '');
  const [isSubmittingName, setIsSubmittingName] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const searchOptions = [
    { keywords: ['teacher', 'staff', 'faculty'], label: 'Manage Teachers', path: '/principal/teachers' },
    { keywords: ['class', 'roster'], label: 'Manage Classes', path: '/principal/classes' },
    { keywords: ['parent', 'guardian'], label: 'Parent Directory', path: '/principal/parents' },
    { keywords: ['student', 'pupil'], label: 'Student Directory', path: '/principal/students' },
    { keywords: ['club', 'activit'], label: 'Extracurricular Clubs', path: '/principal/clubs' },
    { keywords: ['holiday', 'calendar', 'event'], label: 'Academic Calendar', path: '/principal/calendar' },
    { keywords: ['dash', 'home'], label: 'Dashboard Overview', path: '/principal/dashboard' },
  ];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.toLowerCase().trim();
    if (!q) return;

    const match = searchOptions.find(opt => opt.keywords.some(k => k.includes(q)) || opt.label.toLowerCase().includes(q));
    if (match) {
        navigate(match.path);
    }
    
    setSearchQuery('');
    searchInputRef.current?.blur();
  };

  const filteredSearch = searchQuery.trim() 
    ? searchOptions.filter(opt => opt.keywords.some(k => k.includes(searchQuery.toLowerCase().trim())) || opt.label.toLowerCase().includes(searchQuery.toLowerCase().trim()))
    : [];

  const handleSchoolNameUpdate = async (e) => {
    e.preventDefault();
    if (!newSchoolName.trim()) return;
    setIsSubmittingName(true);
    
    const { error } = await supabase
      .from('schools')
      .update({ school_name: newSchoolName })
      .eq('school_id', currentUser.school_id);
      
    if (!error) {
      setIsSchoolModalOpen(false);
      // Update session explicitly before reload
      login({ ...currentUser, school_name: newSchoolName });
      window.location.reload(); 
    }
    setIsSubmittingName(false);
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white flex font-sans">

      {/* 1. Floating Sidebar */}
      <aside className="w-64 bg-[#0a0a0a] border-r border-neutral-800/60 flex flex-col justify-between hidden md:flex z-20">
        <div>
          <div className="h-20 flex items-center px-8 border-b border-neutral-800/60">
            <h2 className="text-xl font-light tracking-tight">Schoolo <span className="font-semibold text-neutral-500">System</span></h2>
          </div>

          {/* UPDATED: Sidebar tabs based on your project plan */}
          <nav className="p-4 space-y-1">
            <NavLink to="/principal/dashboard" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"></path></svg>
              Command Center
            </NavLink>

            <NavLink to="/principal/teachers" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
              Teachers
            </NavLink>

            <NavLink to="/principal/parents" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
              Parents
            </NavLink>

            <NavLink to="/principal/students" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l9-5-9-5-9 5 9 5z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l9-5-9-5-9 5 9 5zm0 0v6"></path></svg>
              Students
            </NavLink>

            <NavLink
              to="/principal/classes" className={({ isActive }) =>`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive? 'bg-neutral-900/50 text-white border border-neutral-800/50': 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}> <svg
                className="w-4 h-4 text-current"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 5h16v10H4V5zm2 14h12M9 15v4m6-4v4"
                />
              </svg>
              Classes
            </NavLink>

            <NavLink
              to="/principal/clubs" className={({ isActive }) =>`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive? 'bg-neutral-900/50 text-white border border-neutral-800/50': 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}> <svg
                className="w-4 h-4 text-current"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
              Clubs
            </NavLink>

            <NavLink
              to="/principal/calendar" className={({ isActive }) =>`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive? 'bg-neutral-900/50 text-white border border-neutral-800/50': 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}> <svg
                className="w-4 h-4 text-current"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              Calendar
            </NavLink>

            <NavLink
              to="/principal/notifications" className={({ isActive }) =>`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive? 'bg-neutral-900/50 text-white border border-neutral-800/50': 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}> 
              <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              Notifications
            </NavLink>
          </nav>
        </div>

        {/* User Card */}
        <div className="p-4 border-t border-neutral-800/60">
          <div className="flex items-center gap-3 px-4 py-3 bg-[#050505] rounded-lg border border-neutral-800/50">
            <div className="w-8 h-8 rounded-full bg-neutral-800 flex items-center justify-center text-xs font-medium uppercase text-emerald-400 border border-neutral-700">
              {currentUser?.username.charAt(0) || 'P'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate text-white">{currentUser?.role}</p>
              <p className="text-[10px] text-neutral-500 truncate">{currentUser?.school_id}</p>
            </div>
            <button onClick={logout} title="End Session" className="text-neutral-500 hover:text-rose-400 transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
            </button>
          </div>
        </div>
      </aside>

      {/* 2. Main Content Area */}
      <main className="flex-1 flex flex-col min-h-screen relative overflow-y-auto">

        <header className="h-20 border-b border-neutral-800/60 flex items-center justify-between px-8 bg-[#0a0a0a]/80 backdrop-blur-md sticky top-0 z-10">
          <div 
            onClick={() => { setNewSchoolName(currentUser?.school_name || ''); setIsSchoolModalOpen(true); }}
            className="cursor-pointer group hover:bg-neutral-900/50 px-3 py-1.5 rounded-lg -ml-3 transition-colors flex items-center gap-3"
          >
            <div>
              <h1 className="text-xl font-medium text-neutral-200 group-hover:text-white transition-colors">{currentUser?.school_name || 'School Portal'}</h1>
              <p className="text-xs text-neutral-500 uppercase tracking-widest mt-0.5">Secure Executive Portal</p>
            </div>
            <FiEdit3 className="text-neutral-600 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>

          <div className="flex items-center gap-6">
            <form onSubmit={handleSearchSubmit} className="relative hidden lg:block">
              <FiSearch className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
              <input 
                ref={searchInputRef}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                type="text" 
                placeholder="Search parameters (Cmd+K)" 
                className="bg-[#050505] border border-neutral-800 rounded-full pl-10 pr-4 py-2 text-xs w-64 focus:outline-none focus:border-indigo-500 text-white placeholder:text-neutral-600 transition-colors" 
              />
              
              <AnimatePresence>
                {searchQuery.trim() && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute top-full mt-2 w-full bg-[#0a0a0a] border border-neutral-800 rounded-xl shadow-2xl overflow-hidden z-50 flex flex-col"
                  >
                    {filteredSearch.length > 0 ? (
                      filteredSearch.map((res, i) => (
                        <div 
                          key={i} 
                          onClick={() => { navigate(res.path); setSearchQuery(''); searchInputRef.current?.blur(); }}
                          className="px-4 py-3 hover:bg-neutral-900/50 cursor-pointer border-b border-neutral-800/50 last:border-0 transition-colors"
                        >
                          <p className="text-sm font-medium text-white">{res.label}</p>
                          <p className="text-[10px] text-neutral-500 font-mono mt-0.5">Route: {res.path}</p>
                        </div>
                      ))
                    ) : (
                      <div className="px-4 py-6 text-center text-xs text-neutral-500 italic">No parameters matched...</div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </form>
            <button onClick={() => setIsSliderOpen(true)} className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-full transition-colors relative">
                <FiBell className="w-5 h-5" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-indigo-500 rounded-full border border-[#0a0a0a]"></span>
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

        {/* NEW: Replaced {children} with <Outlet /> to render nested routes */}
        <div className="p-8">
          <Outlet />
        </div>
      </main>
      <NotificationSlider 
          isOpen={isSliderOpen} 
          onClose={() => setIsSliderOpen(false)} 
      />

      {/* School Name Edit Modal */}
      <AnimatePresence>
        {isSchoolModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/30">
                <h2 className="text-lg font-medium text-white flex items-center gap-2">
                    <FiEdit3 className="text-indigo-500" />
                    Modify School Details
                </h2>
                <button onClick={() => setIsSchoolModalOpen(false)} className="text-neutral-500 hover:text-white bg-neutral-800/50 p-2 rounded-full"><FiX /></button>
              </div>
              <form onSubmit={handleSchoolNameUpdate} className="p-6 space-y-5">
                <div className="space-y-1">
                    <label className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider">Institution Name</label>
                    <input 
                        required 
                        type="text" 
                        value={newSchoolName} 
                        onChange={e => setNewSchoolName(e.target.value)} 
                        placeholder="Enter official school name"
                        className="w-full bg-[#050505] border border-neutral-800 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                </div>
                <button 
                  type="submit" 
                  disabled={isSubmittingName}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-3 rounded-lg text-sm font-medium transition-all shadow-lg shadow-indigo-900/20 disabled:opacity-50"
                >
                  {isSubmittingName ? 'Updating...' : 'Save & Reload'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PrincipalLayout;