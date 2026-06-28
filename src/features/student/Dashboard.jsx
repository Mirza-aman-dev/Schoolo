import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { FiClock, FiCheckCircle, FiMessageSquare, FiTrendingUp, FiCalendar, FiBook, FiAward, FiBell } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';

const calculateTime = (startTime, addMinutes) => {
    if (!startTime) return "00:00";
    const [hours, minutes] = startTime.split(':').map(Number);
    const date = new Date();
    date.setHours(hours, minutes + addMinutes, 0);
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
};

const isCurrentPeriod = (startStr, endStr) => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const [startH, startM] = startStr.split(':').map(Number);
    const [endH, endM] = endStr.split(':').map(Number);
    return currentMinutes >= (startH * 60 + startM) && currentMinutes < (endH * 60 + endM);
};

const StudentDashboard = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(true);
  const [studentData, setStudentData] = useState(null);
  const [classData, setClassData] = useState(null);
  const [timetable, setTimetable] = useState([]);
  const [currentDayStr, setCurrentDayStr] = useState("");
  const [isOffDay, setIsOffDay] = useState(false);
  const [holidayReason, setHolidayReason] = useState(null);
  
  // KPI States
  const [attendancePercent, setAttendancePercent] = useState(100);
  const [academicPercent, setAcademicPercent] = useState(0);
  const [pendingAssignmentsCount, setPendingAssignmentsCount] = useState(0);

  useEffect(() => {
    if (currentUser?.school_id) {
        fetchDashboardData();
    }
  }, [currentUser]);

  const fetchDashboardData = async () => {
    setIsLoading(true);

    let dayIndex = new Date().getDay();
    const daysShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const daysLong = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    
    let activeDayShort = daysShort[dayIndex];
    let activeDayLong = daysLong[dayIndex];
    setCurrentDayStr(activeDayShort);

    const schoolId = currentUser.school_id;

    // 1. Fetch Student & Class securely
    const { data: student } = await supabase
        .from('students')
        .select('*, classes(*)')
        .eq('school_id', schoolId)
        .eq('id', currentUser.id)
        .single();

    if (student) {
        setStudentData(student);
        setClassData(student.classes);

        // 2. Fetch Timetable DIRECTLY (Removed chained !inner security locks)
        const { data: entries, error: ttError } = await supabase
            .from('timetable_entries')
            .select('*, class_subjects(subject_name, teachers(full_name))')
            .eq('class_id', student.classes.id)
            .in('day_of_week', [activeDayShort, activeDayLong]); // Safely check both day formats

        if (ttError) console.error("Timetable Fetch Error:", ttError);

        // --- HOLIDAY DETECTION ---
        const todayDateStr = new Date().toISOString().split('T')[0];
        const { data: holidayData } = await supabase
            .from('academic_calendar')
            .select('*')
            .eq('school_id', schoolId)
            .eq('event_date', todayDateStr)
            .eq('event_type', 'Holiday')
            .maybeSingle();

        if (holidayData) {
            setIsOffDay(true);
            setHolidayReason(holidayData.title);
        } else {
            setIsOffDay(false);
            setHolidayReason(null);
        }

        let scheduleMap = [];
        const baseStartTime = student.classes.start_time || "09:00";
        const baseDuration = student.classes.period_duration || 45;
        const totalPeriods = student.classes.total_periods || 8;

        for (let p = 1; p <= totalPeriods; p++) {
            // String coercion ensures period numbers match perfectly regardless of DB type
            const entry = entries?.find(e => String(e.period_number) === String(p));
            const startMins = (p - 1) * baseDuration;
            const sTime = calculateTime(baseStartTime, startMins);
            const eTime = calculateTime(baseStartTime, startMins + baseDuration);
            const isActive = isCurrentPeriod(sTime, eTime);

            if (entry) {
                scheduleMap.push({ 
                    period: p, 
                    startTime: sTime, 
                    endTime: eTime, 
                    subject: entry.class_subjects?.subject_name || 'Subject', 
                    teacher: entry.class_subjects?.teachers?.full_name || 'Faculty', 
                    isActive, 
                    type: 'Class' 
                });
            } else {
                scheduleMap.push({ period: p, startTime: sTime, endTime: eTime, type: 'Free', isActive });
            }
        }
        setTimetable(scheduleMap);

        // 3. Calculate Academic Performance
        const { data: academics } = await supabase
            .from('academic_records')
            .select('*')
            .eq('school_id', schoolId)
            .eq('student_id', student.id);
            
        if (academics && academics.length > 0) {
            let earned = 0; let possible = 0;
            academics.forEach(r => { 
                earned += parseFloat(r.score_obtained ?? r.marks_obtained ?? r.score ?? r.marks ?? 0); 
                possible += parseFloat(r.total_score ?? r.max_marks ?? r.total_marks ?? 100); 
            });
            setAcademicPercent(possible > 0 ? Math.round((earned / possible) * 100) : 0);
        } else {
            setAcademicPercent(0); 
        }

        // 4. Calculate True Attendance Percentage
        const { count: totalLogs } = await supabase
            .from('daily_attendance')
            .select('*', { count: 'exact', head: true })
            .eq('school_id', schoolId)
            .eq('student_id', student.id);

        const { count: absentCount } = await supabase
            .from('daily_attendance')
            .select('*', { count: 'exact', head: true })
            .eq('school_id', schoolId)
            .eq('student_id', student.id)
            .eq('status', 'Absent');
            
        const total = totalLogs || 0;
        const absents = absentCount || 0;
        
        if (total === 0) {
            setAttendancePercent(100); 
        } else {
            setAttendancePercent(Math.max(0, Math.round(((total - absents) / total) * 100)));
        }

        setPendingAssignmentsCount(activeDayShort !== 'Sun' ? 1 : 0); 
    }
    setIsLoading(false);
  };

  const currentActivePeriod = timetable.find(t => t.isActive);
  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Initializing Command Center...</div>;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="max-w-6xl mx-auto space-y-6 pb-12">
      
      {/* 1. HERO SECTION */}
      <motion.div variants={itemVariants} className="bg-gradient-to-br from-indigo-950 to-[#0a0a0a] border border-indigo-900/50 rounded-3xl p-8 relative overflow-hidden shadow-2xl">
        <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none">
          <svg className="w-64 h-64" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><path fill="#6366f1" d="M45.7,-76.4C58.9,-69.3,69,-56.3,77.3,-42.6C85.6,-28.9,92.1,-14.4,90.2,-1.1C88.3,12.2,78,24.4,69.5,36.5C61,48.6,54.3,60.6,43.5,69.2C32.7,77.8,16.3,83,-1.2,85.1C-18.7,87.2,-37.4,86.1,-52.1,77.1C-66.8,68.1,-77.5,51.2,-83.9,33.3C-90.3,15.4,-92.4,-3.5,-87.3,-20.3C-82.2,-37.1,-69.9,-51.8,-55.1,-59.4C-40.3,-67,-20.1,-67.5,-2.1,-63.9C15.9,-60.3,32.5,-83.5,45.7,-76.4Z" transform="translate(100 100)" /></svg>
        </div>
        
        <div className="relative z-10 max-w-2xl">
          <div className="flex items-center gap-3 mb-4">
              <span className="bg-indigo-500/20 text-indigo-400 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border border-indigo-500/30">Class {classData?.class_name}</span>
              <span className="text-xs text-neutral-400 font-mono">Roll No: {studentData.roll_number}</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-light text-white mb-3">Welcome back, {studentData.full_name.split(' ')[0]}!</h1>
          <p className="text-indigo-200/80 mb-6 text-sm md:text-base">
            {currentDayStr === 'Sun' ? 'Today is Sunday. Enjoy your day off!' : currentActivePeriod ? `You are currently in Period ${currentActivePeriod.period} learning ${currentActivePeriod.subject}.` : ``}
          </p>
        </div>
      </motion.div>

      {/* 2. QUICK ACTIONS & KPIs GRID */}
      <motion.div variants={containerVariants} className="grid grid-cols-2 md:grid-cols-4 gap-4">
          
          {/* Quick Action Buttons */}
          <motion.button onClick={() => navigate('/student/academics')} variants={itemVariants} className="bg-[#0a0a0a] border border-neutral-800 hover:border-emerald-500/50 rounded-2xl p-4 flex flex-col items-center justify-center text-center transition-colors group">
              <div className="w-10 h-10 rounded-full bg-emerald-950/40 border border-emerald-900/50 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform"><FiTrendingUp className="text-emerald-400" /></div>
              <span className="text-xs font-medium text-white">Academics</span>
          </motion.button>
          <motion.button onClick={() => navigate('/student/profile')} variants={itemVariants} className="bg-[#0a0a0a] border border-neutral-800 hover:border-blue-500/50 rounded-2xl p-4 flex flex-col items-center justify-center text-center transition-colors group">
              <div className="w-10 h-10 rounded-full bg-blue-950/40 border border-blue-900/50 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform"><FiCalendar className="text-blue-400" /></div>
              <span className="text-xs font-medium text-white">Class Calendar</span>
          </motion.button>

          {/* Liquid Graph: Attendance */}
          <motion.div variants={itemVariants} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-4 flex items-center justify-between shadow-xl">
              <div>
                  <h3 className="text-[10px] uppercase tracking-widest text-neutral-500 font-semibold mb-1">Attendance</h3>
                  <p className="text-xs text-neutral-400">Current Term</p>
              </div>
              <div className="relative w-12 h-12 rounded-full border border-cyan-500/30 overflow-hidden flex items-center justify-center bg-neutral-950 shadow-[0_0_15px_rgba(34,211,238,0.15)] shrink-0">
                  <motion.div animate={{ rotate: 360, y: ["0%", "-5%", "0%"] }} transition={{ rotate: { repeat: Infinity, duration: 4, ease: "linear" }, y: { repeat: Infinity, duration: 2, ease: "easeInOut" } }} className="absolute w-[150%] h-[150%] bg-cyan-500/20 rounded-[40%]" style={{ top: `${100 - attendancePercent}%` }} />
                  <motion.div animate={{ rotate: -360 }} transition={{ repeat: Infinity, duration: 5, ease: "linear" }} className="absolute w-[150%] h-[150%] bg-cyan-400/20 rounded-[45%]" style={{ top: `${105 - attendancePercent}%` }} />
                  <span className="relative z-10 text-[11px] font-medium font-mono text-cyan-300">{attendancePercent}%</span>
              </div>
          </motion.div>

          {/* Liquid Graph: Academic Score */}
          <motion.div variants={itemVariants} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-4 flex items-center justify-between shadow-xl">
              <div>
                  <h3 className="text-[10px] uppercase tracking-widest text-neutral-500 font-semibold mb-1">Academics</h3>
                  <p className="text-xs text-neutral-400">Aggregate</p>
              </div>
              <div className="relative w-12 h-12 rounded-full border border-emerald-500/30 overflow-hidden flex items-center justify-center bg-neutral-950 shadow-[0_0_15px_rgba(16,185,129,0.15)] shrink-0">
                  <motion.div animate={{ rotate: 360, y: ["0%", "-5%", "0%"] }} transition={{ rotate: { repeat: Infinity, duration: 4, ease: "linear" }, y: { repeat: Infinity, duration: 2, ease: "easeInOut" } }} className="absolute w-[150%] h-[150%] bg-emerald-500/20 rounded-[40%]" style={{ top: `${100 - academicPercent}%` }} />
                  <motion.div animate={{ rotate: -360 }} transition={{ repeat: Infinity, duration: 5, ease: "linear" }} className="absolute w-[150%] h-[150%] bg-emerald-400/20 rounded-[45%]" style={{ top: `${105 - academicPercent}%` }} />
                  <span className="relative z-10 text-[11px] font-medium font-mono text-emerald-300">{academicPercent}%</span>
              </div>
          </motion.div>
      </motion.div>

      {/* 3. TIMETABLE & TASKS SPLIT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Timetable */}
        <motion.div variants={itemVariants} className="lg:col-span-2 space-y-4">
            <h3 className="text-xs uppercase tracking-widest text-neutral-500 font-semibold mb-2">My Timetable • {currentDayStr}</h3>
            {isOffDay ? (
                <div className="bg-[#0a0a0a] border border-blue-900/50 rounded-2xl p-12 text-center flex flex-col items-center">
                    <FiCalendar className="w-12 h-12 text-blue-500 mb-4" />
                    <h4 className="text-white font-medium mb-1">{holidayReason ? `Holiday: ${holidayReason}` : "Off Day Detected"}</h4>
                    <p className="text-sm text-neutral-500">No scheduled classes for today.</p>
                </div>
            ) : currentDayStr === 'Sun' ? (
                <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-12 text-center flex flex-col items-center">
                    <FiCheckCircle className="w-12 h-12 text-neutral-700 mb-4" />
                    <h4 className="text-white font-medium mb-1">No Classes Today</h4>
                </div>
            ) : (
                <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl overflow-hidden shadow-xl">
                    <div className="divide-y divide-neutral-800/50">
                        {timetable.map(slot => (
                            <div key={slot.period} className={`p-4 flex items-center justify-between transition-colors ${slot.isActive ? 'bg-indigo-950/20 border-l-2 border-l-indigo-500' : 'hover:bg-neutral-900/30 border-l-2 border-l-transparent'}`}>
                                <div className="flex items-center gap-6">
                                    <div className={`text-center w-16 shrink-0 border-r ${slot.isActive ? 'border-indigo-900/50' : 'border-neutral-800/80'} pr-6`}>
                                        <div className={`text-[10px] uppercase font-bold tracking-wider mb-1 ${slot.isActive ? 'text-indigo-400' : 'text-neutral-500'}`}>P{slot.period}</div>
                                        <div className="text-xs font-mono text-white">{slot.startTime}</div>
                                    </div>
                                    {slot.type === 'Class' ? (
                                        <div>
                                            <div className="flex items-center gap-3 mb-1">
                                                <h4 className={`text-sm font-medium ${slot.isActive ? 'text-indigo-300' : 'text-neutral-200'}`}>{slot.subject}</h4>
                                                {slot.isActive && <span className="bg-indigo-600 text-white text-[9px] uppercase tracking-wider px-2 py-0.5 rounded animate-pulse">Live</span>}
                                            </div>
                                            <p className="text-[10px] text-neutral-500 flex items-center gap-1.5">{slot.teacher}</p>
                                        </div>
                                    ) : ( <h4 className="text-sm font-medium text-neutral-600 italic">Free Period</h4> )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </motion.div>

        {/* Pending Tasks Placeholder
        <motion.div variants={itemVariants} className="space-y-4">
            <h3 className="text-xs uppercase tracking-widest text-neutral-500 font-semibold mb-2">Pending Tasks</h3>
            <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-5 flex flex-col min-h-[300px] shadow-xl">
                {pendingAssignmentsCount === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center opacity-60">
                        <FiCheckCircle className="w-10 h-10 text-emerald-500 mb-3" />
                        <h4 className="text-sm text-white font-medium">All Caught Up!</h4>
                    </div>
                ) : (
                    <div className="space-y-3">
                        <div className="bg-neutral-900/40 border border-neutral-800 p-4 rounded-xl relative overflow-hidden group">
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-rose-500"></div>
                            <div className="flex justify-between items-start mb-2">
                                <span className="text-[9px] uppercase tracking-widest text-blue-400 font-semibold">Science</span>
                                <span className="text-[9px] font-mono text-rose-400 flex items-center gap-1"><FiClock /> Due Today</span>
                            </div>
                            <h4 className="text-sm font-medium text-white mb-3">Photosynthesis Chapter Quiz</h4>
                            <button className="w-full bg-white text-black text-xs font-medium py-2 rounded-lg hover:bg-neutral-200 transition-colors">Start Assessment</button>
                        </div>
                    </div>
                )}
            </div>
        </motion.div> */}

      </div>

    </motion.div>
  );
};
export default StudentDashboard;