import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { 
    FiCalendar, FiMap, FiClock, FiStar, 
    FiCheckCircle, FiXCircle, FiMinusCircle, 
    FiChevronLeft, FiChevronRight, FiInfo, FiSlash
} from 'react-icons/fi';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ALL_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const StudentClassProfile = () => {
  const { currentUser } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  
  // Profile States
  const [classInfo, setClassInfo] = useState(null);
  const [classTeacher, setClassTeacher] = useState(null);
  const [weeklySchedule, setWeeklySchedule] = useState({});
  const [calendarEvents, setCalendarEvents] = useState([]);

  // Interactive Attendance States
  const [allAttendance, setAllAttendance] = useState([]);
  const [availableMonths, setAvailableMonths] = useState([]);
  
  // Use YYYY and MM (1-12) to avoid timezone parsing drift
  const [viewYear, setViewYear] = useState(new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(new Date().getMonth() + 1); 
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    if (currentUser) {
        fetchProfileData();
    }
  }, [currentUser]);

  const fetchProfileData = async () => {
    setIsLoading(true);

    // 1. Fetch Class and Teacher
    const { data: student } = await supabase.from('students').select('class_id').eq('id', currentUser.id).single();
    if (student?.class_id) {
        const { data: cls } = await supabase.from('classes').select('*, teachers(full_name)').eq('id', student.class_id).single();
        setClassInfo(cls);
        setClassTeacher(cls.teachers?.full_name);

        // 2. Fetch Full Weekly Timetable
        const { data: ttData } = await supabase
            .from('timetable_entries')
            .select('*, class_subjects(subject_name, teachers(full_name))')
            .eq('class_id', student.class_id);

        const schedule = {};
        DAYS.forEach(d => schedule[d] = Array(cls.total_periods).fill(null));

        if (ttData) {
            ttData.forEach(entry => {
                if (schedule[entry.day_of_week]) {
                    schedule[entry.day_of_week][entry.period_number - 1] = {
                        subject: entry.class_subjects.subject_name,
                        teacher: entry.class_subjects.teachers?.full_name
                    };
                }
            });
        }
        setWeeklySchedule(schedule);
    }

    // 3. Fetch Monthly Events
    const d = new Date();
    const startOfMonth = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0];
    const endOfMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split('T')[0];
    
    const { data: events } = await supabase
        .from('academic_calendar')
        .select('*')
        .eq('school_id', currentUser.school_id)
        .gte('event_date', startOfMonth)
        .lte('event_date', endOfMonth)
        .order('event_date', { ascending: true });
    
    if (events) setCalendarEvents(events);

    // 4. Fetch ALL Attendance to determine active months
    const { data: attendanceData } = await supabase
        .from('daily_attendance')
        .select('*')
        .eq('student_id', currentUser.id);

    const records = attendanceData || [];
    setAllAttendance(records);

    // Calculate unique months that have data (Format: "YYYY-MM")
    const monthsSet = new Set(records.map(r => r.date.substring(0, 7)));
    
    // Always ensure the current month is in the list so the UI doesn't break if they are a brand new student
    const todayMonthStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthsSet.add(todayMonthStr);
    
    const sortedMonths = Array.from(monthsSet).sort(); // Sorts chronologically
    setAvailableMonths(sortedMonths);
    
    // Initialize view to the current actual month
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth() + 1);

    setIsLoading(false);
  };

  // --- MONTH NAVIGATION LOGIC ---
  const currentViewStr = `${viewYear}-${String(viewMonth).padStart(2, '0')}`;
  const currentIndex = availableMonths.indexOf(currentViewStr);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex !== -1 && currentIndex < availableMonths.length - 1;

  const changeMonth = (direction) => {
      if (direction === -1 && hasPrev) {
          const [y, m] = availableMonths[currentIndex - 1].split('-');
          setViewYear(parseInt(y));
          setViewMonth(parseInt(m));
      } else if (direction === 1 && hasNext) {
          const [y, m] = availableMonths[currentIndex + 1].split('-');
          setViewYear(parseInt(y));
          setViewMonth(parseInt(m));
      }
  };

  // --- CALENDAR LOGIC HELPER ---
  const getStatusInfo = (dateStr) => {
    const record = allAttendance.find(r => r.date === dateStr);
    const dateObj = new Date(dateStr);
    const today = new Date();
    
    // Reset time for accurate past/future comparison
    today.setHours(0,0,0,0);
    dateObj.setHours(0,0,0,0);
    
    const isFuture = dateObj > today;
    const isWeekend = dateObj.getDay() === 0; // Assuming Sunday is weekend

    if (record) {
        if (record.status === 'Absent') return { label: 'Absent', dot: 'bg-rose-500', cardBg: 'bg-rose-950/20', border: 'border-rose-900/50', text: 'text-rose-400', icon: FiXCircle, hasData: true };
        if (record.status === 'Leave') return { label: 'On Leave', dot: 'bg-amber-500', cardBg: 'bg-amber-950/20', border: 'border-amber-900/50', text: 'text-amber-400', icon: FiMinusCircle, hasData: true };
        return { label: 'Present', dot: 'bg-emerald-500', cardBg: 'bg-emerald-950/20', border: 'border-emerald-900/50', text: 'text-emerald-400', icon: FiCheckCircle, hasData: true };
    }
    
    if (isWeekend) return { label: 'Weekend Off', dot: 'bg-indigo-900/50', cardBg: 'bg-indigo-950/20', border: 'border-indigo-900/30', text: 'text-indigo-400', icon: FiMinusCircle, hasData: false };
    if (isFuture) return { label: 'Upcoming', dot: 'bg-neutral-800', cardBg: 'bg-[#050505]', border: 'border-neutral-800', text: 'text-neutral-600', icon: FiClock, hasData: false };
    
    // Past without a record (Disabled State)
    return { label: 'No Record', dot: 'bg-neutral-800', cardBg: 'bg-[#050505]', border: 'border-neutral-800/50', text: 'text-neutral-600', icon: FiSlash, hasData: false };
  };

  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
  const firstDay = new Date(viewYear, viewMonth - 1, 1).getDay(); // 0 = Sun

  const blanks = Array(firstDay).fill(null);
  const calendarDays = Array.from({length: daysInMonth}, (_, i) => {
      return `${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
  });

  const selectedStatus = getStatusInfo(selectedDate);
  const selectedDateObj = new Date(selectedDate);

  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Mapping class parameters...</div>;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="max-w-6xl mx-auto space-y-8 pb-12">
      
      {/* 1. PROFILE HEADER */}
      <motion.div variants={itemVariants} className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-8 shadow-xl flex flex-col md:flex-row justify-between items-center gap-6 relative overflow-hidden">
        <div className="absolute left-0 bottom-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none"></div>
        <div className="flex items-center gap-6 relative z-10">
            <div className="w-20 h-20 rounded-full bg-indigo-950 flex items-center justify-center text-3xl font-light text-indigo-500 border border-indigo-900 shadow-inner">
                {currentUser.username.charAt(0).toUpperCase()}
            </div>
            <div>
                <h2 className="text-2xl font-light text-white mb-1">{currentUser.full_name || currentUser.username}</h2>
                <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-400 font-mono">
                    <span className="bg-neutral-900 px-2 py-1 rounded border border-neutral-800">Class {classInfo?.class_name}</span>
                    <span>Student ID: {currentUser.school_id}</span>
                </div>
            </div>
        </div>
        <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-4 text-center min-w-[200px] relative z-10 backdrop-blur-sm">
            <FiStar className="text-emerald-500 mx-auto mb-1" />
            <div className="text-[10px] uppercase tracking-widest text-neutral-500">Form Tutor</div>
            <div className="text-sm font-medium text-white mt-0.5">{classTeacher || 'Unassigned'}</div>
        </div>
      </motion.div>

      {/* ROW 2: TIMETABLE & CALENDAR */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* FULL WEEKLY TIMETABLE */}
        <motion.div variants={itemVariants} className="lg:col-span-2 space-y-4">
            <h3 className="text-xs uppercase tracking-widest text-neutral-500 font-semibold flex items-center gap-2">
                <FiMap className="text-blue-500" /> Weekly Master Timetable
            </h3>
            
            <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl overflow-hidden shadow-xl overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                    <thead>
                        <tr className="bg-neutral-900/50 text-[10px] uppercase tracking-wider text-neutral-500 border-b border-neutral-800">
                            <th className="p-4 font-medium border-r border-neutral-800/50 w-24">Day</th>
                            {[...Array(classInfo?.total_periods || 8)].map((_, i) => (
                                <th key={i} className="p-4 font-medium text-center border-r border-neutral-800/50">P{i + 1}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800/50">
                        {DAYS.map(day => {
                            const isToday = new Date().toLocaleDateString('en-US', { weekday: 'short' }) === day;
                            return (
                                <tr key={day} className={`transition-colors ${isToday ? 'bg-indigo-950/20' : 'hover:bg-neutral-900/30'}`}>
                                    <td className={`p-4 text-xs font-bold border-r border-neutral-800/50 ${isToday ? 'text-indigo-400' : 'text-neutral-400'}`}>
                                        {day}
                                        {isToday && <span className="block text-[9px] font-normal text-indigo-500 mt-0.5 uppercase">Today</span>}
                                    </td>
                                    {weeklySchedule[day]?.map((slot, i) => (
                                        <td key={i} className="p-3 text-center border-r border-neutral-800/50">
                                            {slot ? (
                                                <div>
                                                    <div className="text-xs font-medium text-neutral-200">{slot.subject}</div>
                                                    <div className="text-[9px] text-neutral-500 mt-0.5 truncate max-w-[80px] mx-auto">{slot.teacher}</div>
                                                </div>
                                            ) : (
                                                <div className="text-[10px] text-neutral-600 italic">-</div>
                                            )}
                                        </td>
                                    ))}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </motion.div>

        {/* ACADEMIC CALENDAR EVENTS */}
        <motion.div variants={itemVariants} className="space-y-4">
            <h3 className="text-xs uppercase tracking-widest text-neutral-500 font-semibold flex items-center gap-2">
                <FiCalendar className="text-emerald-500" /> Current Month Events
            </h3>
            
            <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-5 shadow-xl min-h-[300px]">
                {calendarEvents.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center opacity-60 mt-12">
                        <FiCalendar className="w-10 h-10 text-neutral-600 mb-3" />
                        <h4 className="text-sm text-white font-medium">No Special Events</h4>
                        <p className="text-xs text-neutral-400 mt-1">No holidays or events mapped for this month.</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {calendarEvents.map(event => {
                            const eventDate = new Date(event.event_date);
                            const isHoliday = event.event_type === 'Holiday';
                            
                            return (
                                <div key={event.id} className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3 flex gap-4 hover:border-neutral-700 transition-colors">
                                    <div className={`w-12 shrink-0 rounded-lg flex flex-col items-center justify-center border ${isHoliday ? 'bg-rose-950/30 border-rose-900/50 text-rose-400' : 'bg-blue-950/30 border-blue-900/50 text-blue-400'}`}>
                                        <span className="text-[10px] uppercase font-semibold">{eventDate.toLocaleDateString('en-US', { month: 'short' })}</span>
                                        <span className="text-lg font-light leading-none my-0.5">{eventDate.getDate()}</span>
                                    </div>
                                    <div className="flex-1 py-1">
                                        <span className={`text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded border mb-1 inline-block ${isHoliday ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' : 'bg-blue-500/10 text-blue-500 border-blue-500/20'}`}>
                                            {event.event_type}
                                        </span>
                                        <h4 className="text-sm font-medium text-white">{event.title}</h4>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </motion.div>
      </div>

      {/* ROW 3: INTERACTIVE ATTENDANCE TRACKER */}
      <motion.div variants={itemVariants} className="pt-6 border-t border-neutral-800/60">
        <h3 className="text-xs uppercase tracking-widest text-neutral-500 font-semibold flex items-center gap-2 mb-4">
            <FiCheckCircle className="text-indigo-500" /> Historical Attendance Matrix
        </h3>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Calendar Heatmap (Span 2) */}
            <div className="lg:col-span-2 bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-6 shadow-xl">
                
                {/* Safe Month Toggle Header */}
                <div className="flex items-center justify-between mb-6 bg-neutral-900/50 border border-neutral-800 rounded-xl p-3">
                    <button 
                        onClick={() => changeMonth(-1)} 
                        disabled={!hasPrev}
                        className={`p-2 rounded-lg transition-colors ${hasPrev ? 'hover:bg-neutral-800 text-neutral-400' : 'text-neutral-700 cursor-not-allowed'}`}
                    >
                        <FiChevronLeft className="w-5 h-5" />
                    </button>
                    
                    <h3 className="text-base font-medium text-white tracking-wide">
                        {new Date(viewYear, viewMonth - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </h3>
                    
                    <button 
                        onClick={() => changeMonth(1)} 
                        disabled={!hasNext}
                        className={`p-2 rounded-lg transition-colors ${hasNext ? 'hover:bg-neutral-800 text-neutral-400' : 'text-neutral-700 cursor-not-allowed'}`}
                    >
                        <FiChevronRight className="w-5 h-5" />
                    </button>
                </div>

                {/* Days Header */}
                <div className="grid grid-cols-7 mb-2 text-center text-[10px] uppercase tracking-widest text-neutral-500 font-semibold">
                    {ALL_DAYS.map(d => <div key={d}>{d}</div>)}
                </div>

                {/* Grid */}
                <div className="grid grid-cols-7 gap-2">
                    {blanks.map((_, i) => <div key={`blank-${i}`} className="p-2"></div>)}
                    
                    {calendarDays.map(dateStr => {
                        const info = getStatusInfo(dateStr);
                        const isSelected = selectedDate === dateStr;
                        const dayNum = parseInt(dateStr.split('-')[2]);

                        return (
                            <button 
                                key={dateStr}
                                onClick={() => setSelectedDate(dateStr)}
                                className={`
                                    relative flex flex-col items-center justify-center p-3 rounded-xl border transition-all
                                    ${isSelected ? 'bg-neutral-800 border-neutral-500 scale-105 shadow-lg shadow-black/50 z-10' : 'bg-[#050505] border-neutral-800/80 hover:border-neutral-600'}
                                    ${!info.hasData && !isSelected ? 'opacity-40 grayscale' : ''}
                                `}
                            >
                                <span className={`text-sm font-medium ${isSelected ? 'text-white' : 'text-neutral-400'}`}>{dayNum}</span>
                                <div className={`w-1.5 h-1.5 rounded-full mt-1.5 ${info.dot}`}></div>
                            </button>
                        );
                    })}
                </div>

            </div>

            {/* Selected Date Details (Span 1) */}
            <div className={`border rounded-2xl p-6 shadow-xl flex flex-col justify-center text-center transition-colors duration-300 ${selectedStatus.cardBg} ${selectedStatus.border}`}>
                <div className="text-[10px] uppercase tracking-widest text-neutral-500 mb-6 font-semibold">Selected Record</div>
                
                <div className="mb-8">
                    <div className="text-5xl font-light text-white mb-2">
                        {selectedDateObj.getDate()}
                    </div>
                    <div className="text-sm text-neutral-400 uppercase tracking-widest">
                        {selectedDateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric', weekday: 'long' })}
                    </div>
                </div>

                <div className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center mb-4 shadow-inner border bg-[#050505] ${selectedStatus.border}`}>
                    <selectedStatus.icon className={`w-8 h-8 ${selectedStatus.text}`} />
                </div>

                <h3 className={`text-2xl font-medium tracking-tight mb-2 ${selectedStatus.text}`}>
                    {selectedStatus.label}
                </h3>
                
                {!selectedStatus.hasData && selectedStatus.label === 'No Record' && (
                    <p className="text-xs text-neutral-500">Attendance was not logged on this date.</p>
                )}
                
                <div className="mt-8 pt-6 border-t border-neutral-800/40">
                    <p className="text-[10px] text-neutral-500 italic flex items-center justify-center gap-1.5">
                        <FiInfo /> Discrepancies? Contact your Form Tutor.
                    </p>
                </div>
            </div>

        </div>
      </motion.div>

    </motion.div>
  );
};

export default StudentClassProfile;