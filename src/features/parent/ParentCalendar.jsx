import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { 
    FiCalendar, FiClock, FiCheckCircle, FiXCircle, 
    FiMinusCircle, FiChevronLeft, FiChevronRight, FiInfo, FiSlash, FiSend
} from 'react-icons/fi';

const ALL_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getLocalDateStr = (d = new Date()) => {
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().split('T')[0];
};

const ParentCalendar = () => {
  const { currentUser } = useAuth();
  const { selectedChild } = useOutletContext();
  const [isLoading, setIsLoading] = useState(true);

  // States
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [allAttendance, setAllAttendance] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [availableMonths, setAvailableMonths] = useState([]);

  // Time States
  const [viewYear, setViewYear] = useState(new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(new Date().getMonth() + 1); 
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  // Leave Form State
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [isSubmittingLeave, setIsSubmittingLeave] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ start_date: '', end_date: '', reason: '' });

  useEffect(() => {
    if (selectedChild) {
        fetchCalendarData();
    }
  }, [selectedChild]);

  // Re-fetch calendar events when changing months to ensure we have the correct data
  useEffect(() => {
    if (selectedChild) fetchMonthEvents();
  }, [viewYear, viewMonth]);

  const fetchMonthEvents = async () => {
      const startOfMonth = new Date(viewYear, viewMonth - 1, 1).toISOString().split('T')[0];
      const endOfMonth = new Date(viewYear, viewMonth, 0).toISOString().split('T')[0];
      
      const { data: events } = await supabase
          .from('academic_calendar')
          .select('*')
          .eq('school_id', currentUser.school_id)
          .gte('event_date', startOfMonth)
          .lte('event_date', endOfMonth)
          .order('event_date', { ascending: true });
      
      if (events) setCalendarEvents(events);
  }

  const fetchCalendarData = async () => {
    setIsLoading(true);

    // Fetch Attendance
    const { data: attendanceData } = await supabase.from('daily_attendance').select('*').eq('student_id', selectedChild.id);
    const records = attendanceData || [];
    setAllAttendance(records);

    // Extract Months with Data
    const monthsSet = new Set(records.map(r => r.date.substring(0, 7)));
    const d = new Date();
    monthsSet.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    setAvailableMonths(Array.from(monthsSet).sort());
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth() + 1);

    // Fetch Past Leave Requests
    const { data: leaves } = await supabase.from('leave_requests').select('*').eq('student_id', selectedChild.id).order('created_at', { ascending: false });
    if (leaves) setLeaveRequests(leaves);

    setIsLoading(false);
  };

  const submitLeaveRequest = async (e) => {
      e.preventDefault();
      if (!selectedChild) return;
      
      if (new Date(leaveForm.end_date) < new Date(leaveForm.start_date)) {
          alert("End date cannot be before start date.");
          return;
      }

      setIsSubmittingLeave(true);

      // FIX: Pull school_id and class_id safely from the active child profile
      const targetSchoolId = selectedChild.school_id || currentUser.school_id;
      const targetClassId = selectedChild.class_id;

      if (!targetClassId) {
          alert("Error: Could not resolve the child's class parameters. Please try again.");
          setIsSubmittingLeave(false);
          return;
      }

      const { data, error } = await supabase.from('leave_requests').insert([{
          school_id: targetSchoolId,
          class_id: targetClassId, // Included to satisfy the NOT NULL constraint
          student_id: selectedChild.id,
          parent_id: currentUser.id,
          start_date: leaveForm.start_date,
          end_date: leaveForm.end_date,
          reason: leaveForm.reason,
          status: 'Pending'
      }]).select();

      if (error) {
          alert("Failed to submit leave request: " + error.message);
      } else {
          setLeaveRequests([data[0], ...leaveRequests]);
          setIsLeaveModalOpen(false);
          setLeaveForm({ start_date: '', end_date: '', reason: '' });
      }
      setIsSubmittingLeave(false);
  };

  const changeMonth = (direction) => {
      const currentViewStr = `${viewYear}-${String(viewMonth).padStart(2, '0')}`;
      const currentIndex = availableMonths.indexOf(currentViewStr);
      if (direction === -1 && currentIndex > 0) {
          const [y, m] = availableMonths[currentIndex - 1].split('-');
          setViewYear(parseInt(y)); setViewMonth(parseInt(m));
      } else if (direction === 1 && currentIndex < availableMonths.length - 1) {
          const [y, m] = availableMonths[currentIndex + 1].split('-');
          setViewYear(parseInt(y)); setViewMonth(parseInt(m));
      }
  };

  const getStatusInfo = (dateStr) => {
    const record = allAttendance.find(r => r.date === dateStr);
    const dateObj = new Date(dateStr);
    const today = new Date();
    today.setHours(0,0,0,0); dateObj.setHours(0,0,0,0);
    
    if (record) {
        if (record.status === 'Absent') return { label: 'Absent', dot: 'bg-rose-500', cardBg: 'bg-rose-950/20', border: 'border-rose-900/50', text: 'text-rose-400', icon: FiXCircle, hasData: true };
        if (record.status === 'Leave') return { label: 'On Leave', dot: 'bg-amber-500', cardBg: 'bg-amber-950/20', border: 'border-amber-900/50', text: 'text-amber-400', icon: FiMinusCircle, hasData: true };
        return { label: 'Present', dot: 'bg-emerald-500', cardBg: 'bg-emerald-950/20', border: 'border-emerald-900/50', text: 'text-emerald-400', icon: FiCheckCircle, hasData: true };
    }
    if (dateObj.getDay() === 0) return { label: 'Weekend Off', dot: 'bg-indigo-900/50', cardBg: 'bg-indigo-950/20', border: 'border-indigo-900/30', text: 'text-indigo-400', icon: FiMinusCircle, hasData: false };
    if (dateObj > today) return { label: 'Upcoming', dot: 'bg-neutral-800', cardBg: 'bg-[#050505]', border: 'border-neutral-800', text: 'text-neutral-600', icon: FiClock, hasData: false };
    return { label: 'No Record', dot: 'bg-neutral-800', cardBg: 'bg-[#050505]', border: 'border-neutral-800/50', text: 'text-neutral-600', icon: FiSlash, hasData: false };
  };

  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
  const firstDay = new Date(viewYear, viewMonth - 1, 1).getDay();
  const blanks = Array(firstDay).fill(null);
  const calendarDays = Array.from({length: daysInMonth}, (_, i) => `${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`);
  const selectedStatus = getStatusInfo(selectedDate);
  const selectedDateObj = new Date(selectedDate);
  
  const currentViewStr = `${viewYear}-${String(viewMonth).padStart(2, '0')}`;
  const currentIndex = availableMonths.indexOf(currentViewStr);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex !== -1 && currentIndex < availableMonths.length - 1;

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Mapping chronologies...</div>;

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      
      {/* 1. HEADER WITH LEAVE ACTION */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 border-b border-neutral-800/60 pb-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
              <span className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                  {selectedChild.full_name}'s Profile
              </span>
          </div>
          <h2 className="text-3xl font-light text-white mb-1">Calendar & Leave Hub</h2>
          <p className="text-sm text-neutral-400">Track attendance, view school events, and manage leave applications.</p>
        </div>
        <button 
          onClick={() => setIsLeaveModalOpen(true)}
          className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-xl text-sm font-medium transition-all shadow-[0_0_15px_rgba(79,70,229,0.3)] flex items-center gap-2"
        >
          <FiSend /> Apply For Leave
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* INTERACTIVE ATTENDANCE TRACKER (Left, Span 2) */}
        <div className="lg:col-span-2 space-y-4">
            <h3 className="text-xs uppercase tracking-widest text-neutral-500 font-semibold flex items-center gap-2">
                <FiCheckCircle className="text-indigo-500" /> Historical Attendance Matrix
            </h3>
            
            <div className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-6 shadow-xl relative overflow-hidden">
                <div className="flex items-center justify-between mb-6 bg-neutral-900/50 border border-neutral-800 rounded-xl p-3">
                    <button onClick={() => changeMonth(-1)} disabled={!hasPrev} className={`p-2 rounded-lg transition-colors ${hasPrev ? 'hover:bg-neutral-800 text-neutral-400' : 'text-neutral-700 cursor-not-allowed'}`}>
                        <FiChevronLeft className="w-5 h-5" />
                    </button>
                    <h3 className="text-base font-medium text-white tracking-wide">
                        {new Date(viewYear, viewMonth - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </h3>
                    <button onClick={() => changeMonth(1)} disabled={!hasNext} className={`p-2 rounded-lg transition-colors ${hasNext ? 'hover:bg-neutral-800 text-neutral-400' : 'text-neutral-700 cursor-not-allowed'}`}>
                        <FiChevronRight className="w-5 h-5" />
                    </button>
                </div>

                <div className="grid grid-cols-7 mb-2 text-center text-[10px] uppercase tracking-widest text-neutral-500 font-semibold">
                    {ALL_DAYS.map(d => <div key={d}>{d}</div>)}
                </div>

                <div className="grid grid-cols-7 gap-2">
                    {blanks.map((_, i) => <div key={`blank-${i}`} className="p-2"></div>)}
                    {calendarDays.map(dateStr => {
                        const info = getStatusInfo(dateStr);
                        const isSelected = selectedDate === dateStr;
                        const dayNum = parseInt(dateStr.split('-')[2]);

                        return (
                            <button key={dateStr} onClick={() => setSelectedDate(dateStr)} className={`relative flex flex-col items-center justify-center p-3 rounded-xl border transition-all ${isSelected ? 'bg-neutral-800 border-neutral-500 scale-105 shadow-lg shadow-black/50 z-10' : 'bg-[#050505] border-neutral-800/80 hover:border-neutral-600'} ${!info.hasData && !isSelected ? 'opacity-40 grayscale' : ''}`}>
                                <span className={`text-sm font-medium ${isSelected ? 'text-white' : 'text-neutral-400'}`}>{dayNum}</span>
                                <div className={`w-1.5 h-1.5 rounded-full mt-1.5 ${info.dot}`}></div>
                            </button>
                        );
                    })}
                </div>
            </div>
            
            {/* Selected Date Details */}
            <div className={`border rounded-3xl p-6 shadow-xl flex items-center justify-between transition-colors duration-300 ${selectedStatus.cardBg} ${selectedStatus.border}`}>
                <div className="flex items-center gap-6">
                    <div className="text-center border-r border-neutral-800/50 pr-6">
                        <div className="text-4xl font-light text-white mb-1">{selectedDateObj.getDate()}</div>
                        <div className="text-[10px] text-neutral-400 uppercase tracking-widest">{selectedDateObj.toLocaleDateString('en-US', { month: 'short', weekday: 'short' })}</div>
                    </div>
                    <div>
                        <h3 className={`text-xl font-medium tracking-tight mb-1 ${selectedStatus.text}`}>{selectedStatus.label}</h3>
                        {!selectedStatus.hasData && selectedStatus.label === 'No Record' && <p className="text-xs text-neutral-500">Attendance was not logged on this date.</p>}
                    </div>
                </div>
                <div className={`w-14 h-14 rounded-full flex shrink-0 items-center justify-center shadow-inner border bg-[#050505] ${selectedStatus.border}`}>
                    <selectedStatus.icon className={`w-6 h-6 ${selectedStatus.text}`} />
                </div>
            </div>
        </div>

        {/* RIGHT COLUMN: EVENTS & LEAVES */}
        <div className="space-y-6">
            
            {/* ACADEMIC CALENDAR EVENTS */}
            <div>
                <h3 className="text-xs uppercase tracking-widest text-neutral-500 font-semibold flex items-center gap-2 mb-4">
                    <FiCalendar className="text-emerald-500" /> Current Month Events
                </h3>
                <div className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-5 shadow-xl max-h-[350px] overflow-y-auto">
                    {calendarEvents.length === 0 ? (
                        <div className="py-12 flex flex-col items-center justify-center text-center opacity-60">
                            <FiCalendar className="w-8 h-8 text-neutral-600 mb-3" />
                            <h4 className="text-sm text-white font-medium">No Special Events</h4>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {calendarEvents.map(event => {
                                const eventDate = new Date(event.event_date);
                                const isHoliday = event.event_type === 'Holiday';
                                return (
                                    <div key={event.id} className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3 flex items-center gap-4">
                                        <div className={`w-12 shrink-0 rounded-lg flex flex-col items-center justify-center border py-1.5 ${isHoliday ? 'bg-rose-950/30 border-rose-900/50 text-rose-400' : 'bg-blue-950/30 border-blue-900/50 text-blue-400'}`}>
                                            <span className="text-[9px] uppercase font-semibold">{eventDate.toLocaleDateString('en-US', { month: 'short' })}</span>
                                            <span className="text-lg font-light leading-none">{eventDate.getDate()}</span>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className="text-sm font-medium text-white truncate">{event.title}</h4>
                                            <span className="text-[9px] text-neutral-500 uppercase tracking-widest">{event.event_type}</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* LEAVE HISTORY */}
            <div>
                <h3 className="text-xs uppercase tracking-widest text-neutral-500 font-semibold flex items-center gap-2 mb-4">
                    <FiClock className="text-amber-500" /> Leave Application History
                </h3>
                <div className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-5 shadow-xl">
                    {leaveRequests.length === 0 ? (
                        <div className="py-8 text-center opacity-60">
                            <p className="text-xs text-neutral-400">No leave requests filed.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {leaveRequests.map(leave => {
                                let statusColor = 'text-amber-400 bg-amber-500/10 border-amber-900/50';
                                if (leave.status === 'Approved') statusColor = 'text-emerald-400 bg-emerald-500/10 border-emerald-900/50';
                                if (leave.status === 'Rejected') statusColor = 'text-rose-400 bg-rose-500/10 border-rose-900/50';

                                return (
                                    <div key={leave.id} className="bg-[#050505] border border-neutral-800/80 rounded-xl p-4">
                                        <div className="flex justify-between items-start mb-2">
                                            <div className="text-[10px] text-neutral-400 font-mono">
                                                {new Date(leave.start_date).toLocaleDateString()} - {new Date(leave.end_date).toLocaleDateString()}
                                            </div>
                                            <span className={`text-[9px] uppercase tracking-widest font-bold px-2 py-0.5 rounded border ${statusColor}`}>
                                                {leave.status}
                                            </span>
                                        </div>
                                        <p className="text-xs text-white leading-relaxed line-clamp-2">"{leave.reason}"</p>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

        </div>
      </div>

      {/* --- LEAVE MODAL --- */}
      <AnimatePresence>
        {isLeaveModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
              <div className="px-6 py-5 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/30">
                <h2 className="text-lg font-medium text-white flex items-center gap-2">Official Leave Application</h2>
              </div>
              <form onSubmit={submitLeaveRequest} className="p-6 space-y-5">
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <label className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider">Start Date</label>
                        <input required type="date" min={getLocalDateStr()} value={leaveForm.start_date} onChange={e => setLeaveForm({...leaveForm, start_date: e.target.value})} className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 [color-scheme:dark]" />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider">End Date</label>
                        <input required type="date" min={leaveForm.start_date || getLocalDateStr()} value={leaveForm.end_date} onChange={e => setLeaveForm({...leaveForm, end_date: e.target.value})} className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 [color-scheme:dark]" />
                    </div>
                </div>
                <div className="space-y-1">
                    <label className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider">Reason for Absence</label>
                    <textarea required rows="4" value={leaveForm.reason} onChange={e => setLeaveForm({...leaveForm, reason: e.target.value})} placeholder="Please provide valid justification..." className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 resize-none"></textarea>
                </div>
                <div className="pt-4 flex justify-end gap-3 mt-6">
                  <button type="button" onClick={() => setIsLeaveModalOpen(false)} className="px-5 py-2 text-sm text-neutral-400 hover:text-white transition-colors">Cancel</button>
                  <button type="submit" disabled={isSubmittingLeave} className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-[0_0_15px_rgba(79,70,229,0.3)] disabled:opacity-50">
                    {isSubmittingLeave ? 'Transmitting...' : 'Submit to Form Tutor'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};

export default ParentCalendar;