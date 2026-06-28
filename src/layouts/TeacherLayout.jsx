import React, { useState, useEffect } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { FiBell } from 'react-icons/fi';
import NotificationSlider from '../components/shared/NotificationSlider';
import TeacherProfileModal from '../components/shared/TeacherProfileModal';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

const TeacherLayout = () => {
    const { currentUser, logout } = useAuth();
    const [assignedClass, setAssignedClass] = useState(null);
    const [isSliderOpen, setIsSliderOpen] = useState(false);
    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
    const [isClubIncharge, setIsClubIncharge] = useState(false);

    // Dynamic Check: Is this teacher a Class Teacher?
    useEffect(() => {
        const checkClassTeacherStatus = async () => {
            const { data: classData } = await supabase
                .from('classes')
                .select('class_name')
                .eq('class_teacher_id', currentUser.id)
                .maybeSingle();

            if (classData) setAssignedClass(classData.class_name);

            // Check if teacher is in-charge of any club
            const { data: clubData } = await supabase
                .from('clubs')
                .select('id')
                .eq('incharge_teacher_id', currentUser.id)
                .limit(1);
            
            if (clubData && clubData.length > 0) setIsClubIncharge(true);
        };
        if (currentUser?.id) checkClassTeacherStatus();
    }, [currentUser]);

    return (
        <div className="min-h-screen bg-[#050505] text-white flex font-sans">
            <aside className="w-64 bg-[#0a0a0a] border-r border-neutral-800/60 flex flex-col justify-between hidden md:flex z-20">
                <div>
                    <div className="h-20 flex items-center px-8 border-b border-neutral-800/60">
                        <h2 className="text-xl font-light tracking-tight">Schoolo <span className="font-semibold text-neutral-500">System</span></h2>
                    </div>

                    <nav className="p-4 space-y-1">
                        <NavLink to="/teacher/dashboard" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
                            <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"></path></svg>
                            My Workspace
                        </NavLink>
                        <NavLink to="/teacher/classes" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
                            <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
                            Classes Directory
                        </NavLink>

                        <NavLink to="/teacher/my-attendance" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
                            <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                            My Attendance
                        </NavLink>
                        <NavLink to="/teacher/lesson-planner" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
                            <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                            Lesson Planner
                        </NavLink>

                        {/* DYNAMIC TAB: Only shows if they are a Club In-charge */}
                        {isClubIncharge && (
                            <NavLink to="/teacher/clubs" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-amber-950/30 text-amber-400 border border-amber-900/50' : 'text-amber-500/70 hover:text-amber-400 hover:bg-neutral-900/30'}`}>
                                <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
                                Clubs
                            </NavLink>
                        )}

                        {/* DYNAMIC TAB: Only shows if they are a Class Teacher */}
                        {assignedClass && (
                            <>
                                <NavLink to="/teacher/registry" className={({ isActive }) => `flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-emerald-950/30 text-emerald-400 border border-emerald-900/50' : 'text-emerald-500/70 hover:text-emerald-400 hover:bg-neutral-900/30'}`}>
                                    <div className="flex items-center gap-3">
                                        <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
                                        Class {assignedClass} Registry
                                    </div>
                                </NavLink>

                                <NavLink to="/teacher/timetable" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-emerald-950/30 text-emerald-400 border border-emerald-900/50' : 'text-emerald-500/70 hover:text-emerald-400 hover:bg-neutral-900/30'}`}>
                                    <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                                    Class {assignedClass} Timetable
                                </NavLink>

                                {/* NEW: Class Attendance Engine */}
                                <NavLink to="/teacher/attendance" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-emerald-950/30 text-emerald-400 border border-emerald-900/50' : 'text-emerald-500/70 hover:text-emerald-400 hover:bg-neutral-900/30'}`}>
                                    <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                                    Daily Attendance
                                </NavLink>
                                <NavLink to="/teacher/leaves" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-emerald-950/30 text-emerald-400 border border-emerald-900/50' : 'text-emerald-500/70 hover:text-emerald-400 hover:bg-neutral-900/30'}`}>
                                    <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                                    Leave Approvals
                                </NavLink>
                            </>
                        )}

                        <NavLink to="/teacher/tests" className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-neutral-900/50 text-white border border-neutral-800/50' : 'text-neutral-400 hover:text-white hover:bg-neutral-900/30'}`}>
                            <svg className="w-4 h-4 text-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                            AI Test Engine
                        </NavLink>
                    </nav>
                </div>

                <div className="p-4 border-t border-neutral-800/60">
                    <div className="flex items-center gap-3 px-4 py-3 bg-[#050505] rounded-lg border border-neutral-800/50">
                        <div className="w-8 h-8 rounded-full bg-neutral-800 flex items-center justify-center text-xs font-medium uppercase text-blue-400 border border-neutral-700 shrink-0">
                            {currentUser?.username.charAt(0)}
                        </div>
                        <div 
                            className="flex-1 min-w-0 cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => setIsProfileModalOpen(true)}
                        >
                            <p className="text-xs font-medium truncate text-white">{currentUser?.username}</p>
                            <p className="text-[10px] text-neutral-500 truncate">Faculty Member</p>
                        </div>
                        <button onClick={logout} className="text-neutral-500 hover:text-rose-400 shrink-0"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg></button>
                    </div>
                </div>
            </aside>

            <main className="flex-1 flex flex-col min-h-screen overflow-y-auto">
                <header className="h-20 border-b border-neutral-800/60 flex items-center justify-between px-8 bg-[#0a0a0a]/80 backdrop-blur-md sticky top-0 z-10">
                    <div>
                        <h1 className="text-xl font-medium text-neutral-200">{currentUser?.school_name}</h1>
                        <p className="text-xs text-blue-400 uppercase tracking-widest mt-0.5">Educator Portal</p>
                    </div>
                    <div className="flex items-center gap-4">
                        <button onClick={() => setIsSliderOpen(true)} className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-full transition-colors relative">
                            <FiBell className="w-5 h-5" />
                            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-indigo-500 rounded-full border border-[#0a0a0a]"></span>
                        </button>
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

            <TeacherProfileModal
                isOpen={isProfileModalOpen}
                onClose={() => setIsProfileModalOpen(false)}
            />
        </div>
    );
};

export default TeacherLayout;