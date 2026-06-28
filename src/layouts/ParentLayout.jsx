import React, { useState, useEffect } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { FiHome, FiTrendingUp, FiActivity, FiMessageSquare, FiLogOut, FiUser, FiCalendar, FiBell, FiAward } from 'react-icons/fi';
import NotificationSlider from '../components/shared/NotificationSlider';

const ParentLayout = () => {
  const { currentUser, logout } = useAuth();
  
  const [childrenList, setChildrenList] = useState([]);
  const [selectedChild, setSelectedChild] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSliderOpen, setIsSliderOpen] = useState(false);

  useEffect(() => {
    if (currentUser) fetchFamilyTree();
  }, [currentUser]);

  const fetchFamilyTree = async () => {
    setIsLoading(true);
    
    try {
      // 1. Get the exact database record for the logged-in parent
      const { data: parentRecord } = await supabase
        .from('parents')
        .select('username')
        .eq('id', currentUser.id)
        .single();

      if (parentRecord?.username) {
        // 2. Fetch all parent rows that share this exact login username (the siblings)
        const { data: familyData, error } = await supabase
          .from('parents')
          .select('student_id, students(*, classes(class_name, teachers(full_name)))')
          .eq('username', parentRecord.username);

        if (!error && familyData) {
          // Extract the nested student objects safely
          let kids = familyData.map(record => record.students).filter(Boolean);
          // Flatten in case Supabase returns arrays for one-to-many structures
          if (Array.isArray(kids[0])) kids = kids.flat(); 
          
          setChildrenList(kids);
          if (kids.length > 0) setSelectedChild(kids[0]);
        }
      }
    } catch (error) {
      console.error("Error fetching family tree:", error);
    }
    
    setIsLoading(false);
  };

  // Dynamic Link Styling
  const navLinkClass = ({ isActive }) => 
    `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
      isActive 
        ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 shadow-[0_0_10px_rgba(79,70,229,0.1)]' 
        : 'text-neutral-500 hover:text-white hover:bg-neutral-800/50 border border-transparent'
    }`;

  if (isLoading) return <div className="min-h-screen bg-[#050505] flex items-center justify-center text-neutral-500 animate-pulse font-sans">Initializing Family Hub...</div>;

  return (
    <div className="min-h-screen bg-[#050505] text-white flex font-sans overflow-hidden">
      
      {/* SIDEBAR */}
      <aside className="w-72 bg-[#0a0a0a] border-r border-neutral-800/60 flex flex-col justify-between hidden md:flex z-20">
        <div>
          <div className="h-[72px] flex items-center px-8 border-b border-neutral-800/60">
            <h2 className="text-xl font-medium tracking-tight flex items-center gap-2">
                Schoolo <span className="font-light text-neutral-500">System</span>
            </h2>
          </div>
          
          <nav className="p-5 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-600 mb-4 px-2">Family Hub</div>
            <NavLink to="/parent/dashboard" className={navLinkClass}>
              <FiHome className="w-4 h-4" /> Command Center
            </NavLink>
            <NavLink to="/parent/academics" className={navLinkClass}>
              <FiTrendingUp className="w-4 h-4" /> Academic Records
            </NavLink>
            <NavLink to="/parent/results" className={navLinkClass}>
              <FiAward className="w-4 h-4" /> Published Results
            </NavLink>
            <NavLink to="/parent/behavior" className={navLinkClass}>
              <FiActivity className="w-4 h-4" /> Behavior & Timeline
            </NavLink>
            <NavLink to="/parent/communications" className={navLinkClass}>
              <FiMessageSquare className="w-4 h-4" /> Faculty Broadcasts
            </NavLink>
            <NavLink to="/parent/calendar" className={navLinkClass}>
              <FiCalendar className="w-4 h-4" /> Calendar
            </NavLink>
          </nav>
        </div>

        <div className="p-5 border-t border-neutral-800/60">
          <div className="flex items-center gap-3 px-4 py-3 bg-[#050505] rounded-xl border border-neutral-800/80 shadow-inner group">
            <div className="w-9 h-9 rounded-full bg-indigo-950 flex items-center justify-center text-sm font-medium text-indigo-400 border border-indigo-900 group-hover:bg-indigo-900 transition-colors shrink-0">
                <FiUser />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate text-white">{currentUser?.username.split('@')[0]}</p>
              <p className="text-[10px] text-neutral-500 uppercase tracking-wider mt-0.5">Guardian Access</p>
            </div>
            <button onClick={logout} className="p-2 text-neutral-500 hover:text-rose-400 hover:bg-rose-950/30 rounded-lg transition-colors shrink-0" title="Disconnect">
                <FiLogOut />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col min-h-screen relative overflow-y-auto">
        
        {/* TOP HEADER */}
        <header className="h-[72px] border-b border-neutral-800/60 flex items-center justify-between px-8 bg-[#0a0a0a]/90 backdrop-blur-md sticky top-0 z-30">
          <div>
            <h1 className="text-lg font-medium text-neutral-200">{currentUser?.school_name}</h1>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-[#050505] border border-neutral-800 py-1.5 px-2 rounded-xl shadow-inner mr-2">
              <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest pl-3 hidden sm:block">Active Profile:</span>
              
              <select 
                className="bg-neutral-900 border border-neutral-700 text-indigo-300 font-medium text-sm rounded-lg px-4 py-1.5 focus:outline-none focus:border-indigo-500 cursor-pointer transition-colors"
                value={selectedChild?.id || ''}
                onChange={(e) => setSelectedChild(childrenList.find(c => c.id === e.target.value))}
              >
                  {childrenList.map((child, index) => (
                      <option key={child.id} value={child.id}>
                          {child.full_name} {childrenList.length > 1 ? `(Child ${index + 1})` : ''}
                      </option>
                  ))}
              </select>
            </div>
            
            <button onClick={() => setIsSliderOpen(true)} className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-full transition-colors relative">
                <FiBell className="w-5 h-5" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-indigo-500 rounded-full border border-[#0a0a0a]"></span>
            </button>
          </div>
        </header>

        {/* OUTLET RENDERING */}
        <div className="p-4 md:p-8">
            {selectedChild ? (
                // Passing the selected child globally to all sub-tabs!
                <Outlet context={{ selectedChild, childrenList }} />
            ) : (
                <div className="text-center text-neutral-500 mt-20">No active student profiles linked to this account.</div>
            )}
        </div>
      </main>

      <NotificationSlider 
          isOpen={isSliderOpen} 
          onClose={() => setIsSliderOpen(false)} 
          contextClassId={selectedChild?.class_id}
          contextStudentId={selectedChild?.id}
      />
    </div>
  );
};

export default ParentLayout;