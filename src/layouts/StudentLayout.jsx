import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { FiBell } from 'react-icons/fi';
import NotificationSlider from '../components/shared/NotificationSlider';
import { useAuth } from '../context/AuthContext';
import ProfileSettingsModal from '../components/ProfileSettingsModal.jsx';
import { FiLogOut, FiUser } from 'react-icons/fi';

const StudentLayout = () => {
  const { currentUser, logout } = useAuth();
  const [isSliderOpen, setIsSliderOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  // Helper for dynamic active link styling
  const navLinkClass = ({ isActive }) => 
    `text-sm font-medium transition-all px-4 py-2 rounded-lg ${
      isActive 
        ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 shadow-[0_0_10px_rgba(79,70,229,0.1)]' 
        : 'text-neutral-500 hover:text-white hover:bg-neutral-800/50 border border-transparent'
    }`;

  return (
    <div className="min-h-screen bg-[#050505] text-white flex flex-col font-sans">
      
      {/* Top Navbar */}
      <header className="h-[72px] border-b border-neutral-800/60 flex items-center justify-between px-8 bg-[#0a0a0a]/90 backdrop-blur-md z-40 sticky top-0">
        <div className="flex items-center gap-8">
            <h2 className="text-xl font-medium tracking-tight text-white flex items-center gap-2">
                Schoolo <span className="font-light text-neutral-500">System</span>
            </h2>
            
            <nav className="hidden md:flex items-center gap-2 border-l border-neutral-800 pl-8">
                <NavLink to="/student/dashboard" className={navLinkClass}>My Hub</NavLink>
                <NavLink to="/student/academics" className={navLinkClass}>Academics</NavLink>
                <NavLink to="/student/results" className={navLinkClass}>Results</NavLink>
                <NavLink to="/student/trackers" className={navLinkClass}>Behavior Tracker</NavLink>
                <NavLink to="/student/directory" className={navLinkClass}>My Teachers</NavLink>
                <NavLink to="/student/notifications" className={navLinkClass}>Notifications</NavLink>
            </nav>
        </div>

        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsProfileModalOpen(true)}
            className="flex items-center gap-3 px-3 py-1.5 rounded-full hover:bg-neutral-900 transition-colors border border-transparent hover:border-neutral-800"
          >
              <div className="text-right hidden sm:block">
                <p className="text-xs font-medium text-white">{currentUser?.username || 'Student'}</p>
                <p className="text-[10px] text-neutral-500 font-mono">ID: {currentUser?.school_id}</p>
              </div>
              <div className="w-8 h-8 rounded-full bg-indigo-950 flex items-center justify-center text-indigo-400 border border-indigo-900">
                  <FiUser className="w-4 h-4" />
              </div>
          </button>
          
          <div className="w-px h-6 bg-neutral-800 hidden sm:block"></div>

          <button onClick={() => setIsSliderOpen(true)} className="relative p-2 text-neutral-400 hover:text-white transition-colors">
            <FiBell className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full border border-[#0a0a0a]"></span>
          </button>
          
          <button onClick={logout} className="p-2 text-neutral-500 hover:bg-rose-950/50 hover:text-rose-400 rounded-full transition-colors" title="Sign Out">
              <FiLogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 p-4 md:p-8 overflow-y-auto relative z-10">
        <Outlet />
      </main>

      {/* Global Profile Modal for Password Resets */}
      <ProfileSettingsModal 
        isOpen={isProfileModalOpen} 
        onClose={() => setIsProfileModalOpen(false)} 
      />

      <NotificationSlider isOpen={isSliderOpen} onClose={() => setIsSliderOpen(false)} />
    </div>
  );
};

export default StudentLayout;