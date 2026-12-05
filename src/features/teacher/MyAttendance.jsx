import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

const MyAttendance = () => {
  const { currentUser } = useAuth();
  
  const [currentDate, setCurrentDate] = useState(new Date());
  const [leaves, setLeaves] = useState({});
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (currentUser?.id) {
        fetchTeacherLeaves();
    }
  }, [currentUser, currentDate]);

  const fetchTeacherLeaves = async () => {
    setIsLoading(true);
    
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1; // 1-12
    const daysInMonth = new Date(year, month, 0).getDate();

    // STRICT LOCAL DATE STRINGS: Prevents UTC timezone shifts (e.g., 5.5 hour IST shift)
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;

    const { data, error } = await supabase
      .from('teacher_leaves')
      .select('*')
      .eq('teacher_id', currentUser.id)
      .gte('leave_date', startDate)
      .lte('leave_date', endDate);

    if (error) {
        console.error("Error fetching leaves:", error);
    }

    const leaveMap = {};
    if (data) {
      data.forEach(leave => {
        // Maps exactly to "YYYY-MM-DD"
        leaveMap[leave.leave_date] = leave; 
      });
    }
    setLeaves(leaveMap);
    setIsLoading(false);
  };

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const renderCalendar = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth(); // 0-11 for Date object math
    
    const firstDay = new Date(year, month, 1).getDay(); // 0 = Sun, 1 = Mon...
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    const blanks = Array.from({ length: firstDay }, (_, i) => i);
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    // Generate strict local string for "Today"
    const todayObj = new Date();
    const todayStr = `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2, '0')}-${String(todayObj.getDate()).padStart(2, '0')}`;

    return (
      <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl p-6">
        <div className="grid grid-cols-7 gap-4 mb-4">
          {dayNames.map(day => (
            <div key={day} className="text-center text-xs font-semibold uppercase tracking-widest text-neutral-500">
              {day}
            </div>
          ))}
        </div>
        
        <div className="grid grid-cols-7 gap-4">
          {blanks.map(blank => (
            <div key={`blank-${blank}`} className="h-24 rounded-xl bg-neutral-900/10 border border-transparent"></div>
          ))}
          
          {days.map(day => {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const leaveData = leaves[dateStr];
            
            const isToday = todayStr === dateStr;
            let bgColor = 'bg-neutral-900/30 border-neutral-800/50 hover:bg-neutral-800/50';
            let textColor = 'text-neutral-300';
            let statusText = '';
            let ringColor = isToday ? 'ring-1 ring-blue-500' : '';

            if (leaveData) {
              if (leaveData.leave_type === 'Half Day') {
                bgColor = 'bg-amber-500/10 border-amber-500/30';
                textColor = 'text-amber-400';
                statusText = 'Half Day Leave';
              } else {
                // Defaults to Full Day marking in Red
                bgColor = 'bg-rose-500/10 border-rose-500/30';
                textColor = 'text-rose-400';
                statusText = 'Full Day Leave';
              }
            }

            return (
              <div key={day} className={`h-24 rounded-xl border p-3 flex flex-col justify-between transition-colors relative group ${bgColor} ${ringColor}`}>
                <div className={`text-sm font-medium ${textColor}`}>{day}</div>
                
                {leaveData && (
                  <div className="mt-auto">
                    <div className="text-[10px] font-semibold uppercase tracking-wider mb-1 truncate flex items-center justify-between">
                        {statusText}
                        {/* Display approval status if available */}
                        {leaveData.status && (
                            <span className={`text-[8px] px-1 rounded border ${leaveData.status === 'Approved' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : leaveData.status === 'Rejected' ? 'bg-rose-500/20 text-rose-400 border-rose-500/30' : 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'}`}>
                                {leaveData.status.charAt(0)}
                            </span>
                        )}
                    </div>
                    <div className="text-[9px] text-neutral-500 truncate">{leaveData.reason}</div>
                    
                    {/* Hover Tooltip for Full Reason */}
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 bg-neutral-900 text-neutral-200 text-xs p-2 rounded-lg border border-neutral-700 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-10 shadow-xl">
                      <span className="font-semibold text-white block mb-1">Reason:</span>
                      {leaveData.reason}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      <div className="flex justify-between items-end mb-6">
        <div>
          <h2 className="text-2xl font-light text-white mb-1">My Attendance & Leave Calendar</h2>
          <p className="text-sm text-neutral-500">Track your applied leaves and attendance history.</p>
        </div>
        
        <div className="flex items-center gap-4 bg-neutral-900/50 border border-neutral-800 rounded-lg p-1">
          <button onClick={handlePrevMonth} className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-md transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg>
          </button>
          <span className="w-32 text-center text-sm font-medium text-white">
            {currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </span>
          <button onClick={handleNextMonth} className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-md transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="h-96 flex items-center justify-center text-neutral-500 animate-pulse">Syncing calendar...</div>
      ) : (
        renderCalendar()
      )}
    </div>
  );
};

export default MyAttendance;