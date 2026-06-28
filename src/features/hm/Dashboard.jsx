import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';

// --- EXPLY AI CONFIGURATION ---
const GROQ_API_KEY = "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";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const generateHMIntel = async (metrics) => {
  const systemInstructionText = `
You are 'Exply AI', an advanced executive-level AI operations assistant to a School Head Master.
Your job is to analyze the scheduling and attendance metrics provided and generate a concise, highly professional operational briefing in ONE single paragraph (3-4 sentences maximum).
Tone: Executive, precise, data-driven, and authoritative.
Rules:
1. Always greet the Head Master.
2. Highlight critical data points: missing faculty, pending substitutions required, and overall timetable health.
3. If it's an off-day, acknowledge it and state that operational engines are resting.
4. DO NOT use markdown formatting (no asterisks, bolding, or hashes). Output plain conversational text only.
5. Keep it strictly under 60 words.
  `;

  const userPrompt = `Current Local Time: ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
Here is the raw operational data for the briefing:
  ${JSON.stringify(metrics, null, 2)}`;

  try {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: "llama-3.1-8b-instant",
        messages: [
          { role: "system", content: systemInstructionText },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.4,
        max_tokens: 150
      })
    });

    if (!res.ok) throw new Error(`Groq Engine Failure: ${res.status}`);

    const data = await res.json();
    return data?.choices?.[0]?.message?.content || "System vectors initialized. Operations are running within normal parameters.";
  } catch (error) {
    console.error("Exply AI Synthesis Pipeline Rejection:", error);
    return "Ecosystem synthesis offline. Displaying raw telemetry. All standard routing configurations are reporting baseline synchronization.";
  }
};

// Helper to get ordinal suffix (1st, 2nd, 3rd)
const getOrdinal = (n) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

const dayFullNames = { Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };
const daysArr = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const HMDashboard = () => {
  const { currentUser } = useAuth();
  
  // LIVE State
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [isEngineLoading, setIsEngineLoading] = useState(false);
  const [stats, setStats] = useState({ 
      readiness: 0, total: 0, absent: 0, 
      activeClasses: 0, pendingSubs: 0, healthPercent: 0, isOffDay: false,
      totalStudents: 0, absentStudents: 0, studentAttendancePercent: 0,
      hasStudentData: false, hasTimetableData: false
  });
  const [complianceData, setComplianceData] = useState([]);
  
  // Substitution Engine State
  const [viewScope, setViewScope] = useState('today'); 
  const [engineData, setEngineData] = useState({ groupedPending: [], resolved: [] });
  const [selectedSubs, setSelectedSubs] = useState({});
  const [isAssigning, setIsAssigning] = useState({});

  // AI Text State
  const [intelText, setIntelText] = useState("");

  // --- INTELLIGENT DATE CALCULATION ---
  const getLocalDateStr = (d) => {
    const tzOffset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tzOffset).toISOString().split('T')[0];
  };

  const now = new Date();
  const calcTomorrow = new Date(now);
  calcTomorrow.setDate(calcTomorrow.getDate() + 1);
  let isNextWorkingDay = false;
  
  // Skip weekends (Saturday and Sunday)
  if (calcTomorrow.getDay() === 6) { 
    calcTomorrow.setDate(calcTomorrow.getDate() + 2); 
    isNextWorkingDay = true;
  } else if (calcTomorrow.getDay() === 0) { 
    calcTomorrow.setDate(calcTomorrow.getDate() + 1); 
    isNextWorkingDay = true;
  }

  const dates = {
    today: { 
      str: getLocalDateStr(now), 
      day: daysArr[now.getDay()] 
    },
    tomorrow: { 
      str: getLocalDateStr(calcTomorrow), 
      day: daysArr[calcTomorrow.getDay()],
      label: isNextWorkingDay ? 'Next Working Day' : 'Tomorrow'
    }
  };

  useEffect(() => {
    if (currentUser?.school_id) {
        fetchDashboardData();
    }
  }, [viewScope, currentUser]);

  const fetchDashboardData = async () => {
    if (!isInitialLoad) setIsEngineLoading(true);
    
    const schoolId = currentUser.school_id;
    const targetDateStr = dates[viewScope].str;
    const activeDay = dates[viewScope].day;

    // 1. Fetch ALL Teachers (Locked to School)
    const { data: teachers } = await supabase.from('teachers').select('id, full_name').eq('school_id', schoolId);
    const teacherMap = {};
    teachers?.forEach(t => teacherMap[t.id] = t.full_name);

    // 2. Fetch Leaves for EXACT Target Date
    const { data: leaves } = await supabase
        .from('teacher_leaves')
        .select('*')
        .eq('school_id', schoolId)
        .eq('leave_date', targetDateStr)
        .in('status', ['Pending', 'Approved']); 
    
    const absentTeacherIds = leaves?.map(l => l.teacher_id) || [];
    const leaveStatusMap = {};
    leaves?.forEach(l => leaveStatusMap[l.teacher_id] = l.status);

    // 3. Fetch TRUE Active Classes
    const { data: allSchoolClasses } = await supabase
        .from('classes')
        .select('id, class_name, working_days')
        .eq('school_id', schoolId);

    let actualActiveClasses = 0;
    if (allSchoolClasses) {
        actualActiveClasses = allSchoolClasses.filter(c => {
            if (c.working_days && c.working_days.length > 0) {
                return c.working_days.includes(activeDay);
            }
            return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(activeDay);
        }).length;
    }

    const isOffDay = actualActiveClasses === 0;

    // 4. Fetch Timetable for Exact Target Day
    const { data: timetable } = await supabase
        .from('timetable_entries')
        .select('*, class_subjects!inner(subject_name, class_id, subject_teacher_id, classes(class_name))')
        .eq('school_id', schoolId)
        .eq('day_of_week', activeDay);

    const hasTimetableData = timetable && timetable.length > 0;

    // 5. Fetch Already Assigned Substitutions for Target Date
    const { data: existingSubs } = await supabase
        .from('daily_substitutions')
        .select('*')
        .eq('school_id', schoolId)
        .eq('date', targetDateStr);

    // 6. Fetch Student Attendance Stats
    const { count: totalStudentsCount } = await supabase
        .from('students')
        .select('*', { count: 'exact', head: true })
        .eq('school_id', schoolId);

    const { count: absentStudentsCount } = await supabase
        .from('daily_attendance')
        .select('*', { count: 'exact', head: true })
        .eq('school_id', schoolId)
        .eq('date', targetDateStr)
        .eq('status', 'Absent');

    const { count: totalAttendanceLogs } = await supabase
        .from('daily_attendance')
        .select('*', { count: 'exact', head: true })
        .eq('school_id', schoolId)
        .eq('date', targetDateStr);

    const totalStudents = totalStudentsCount || 0;
    const absentStudents = absentStudentsCount || 0;
    const presentStudents = totalStudents - absentStudents;
    
    const hasStudentData = totalAttendanceLogs > 0;
    const studentAttendancePercent = hasStudentData ? ((totalAttendanceLogs - absentStudents) / totalAttendanceLogs * 100).toFixed(1) : 0;

    // --- CORE ALGORITHM: PROCESS PERIODS ---
    const busyTeachersByPeriod = {};
    const groupedPendingMap = {}; 
    const resolvedSubsArray = [];
    let missingPeriodsCount = 0;
    const periodStats = { 1:{t:0,m:0}, 2:{t:0,m:0}, 3:{t:0,m:0}, 4:{t:0,m:0}, 5:{t:0,m:0}, 6:{t:0,m:0}, 7:{t:0,m:0}, 8:{t:0,m:0} };

    if (!isOffDay) {
      timetable?.forEach(entry => {
        const pNum = entry.period_number;
        const tId = entry.class_subjects?.subject_teacher_id;
        if (!busyTeachersByPeriod[pNum]) busyTeachersByPeriod[pNum] = [];
        if (tId) busyTeachersByPeriod[pNum].push(tId);
        if (periodStats[pNum]) periodStats[pNum].t++;
      });

      timetable?.forEach(entry => {
        const pNum = entry.period_number;
        const assignedTeacherId = entry.class_subjects?.subject_teacher_id;
        const classId = entry.class_subjects?.class_id;

        if (assignedTeacherId && absentTeacherIds.includes(assignedTeacherId)) {
          const existingSub = existingSubs?.find(s => s.period_number === pNum && s.class_id === classId);

          if (existingSub) {
            resolvedSubsArray.push({
              id: entry.id,
              period: pNum,
              className: entry.class_subjects?.classes?.class_name,
              absentTeacher: teacherMap[assignedTeacherId],
              substituteName: teacherMap[existingSub.substitute_teacher_id]
            });
          } else {
            missingPeriodsCount++;
            if (periodStats[pNum]) periodStats[pNum].m++;

            if (!groupedPendingMap[assignedTeacherId]) {
              groupedPendingMap[assignedTeacherId] = {
                teacherId: assignedTeacherId,
                teacherName: teacherMap[assignedTeacherId],
                leaveStatus: leaveStatusMap[assignedTeacherId],
                affectedPeriods: []
              };
            }

            const busyInThisPeriod = busyTeachersByPeriod[pNum] || [];
            const availableTeachers = teachers?.filter(t => 
              !absentTeacherIds.includes(t.id) && !busyInThisPeriod.includes(t.id)
            ) || [];

            const suggestedSub = availableTeachers.length > 0 
                ? availableTeachers[Math.floor(Math.random() * availableTeachers.length)].full_name 
                : 'No Free Faculty';

            groupedPendingMap[assignedTeacherId].affectedPeriods.push({
              id: entry.id,
              classId: classId,
              period: pNum,
              className: entry.class_subjects?.classes?.class_name || 'Unknown',
              subject: entry.class_subjects?.subject_name,
              availableTeachers,
              suggestedSub
            });
          }
        }
      });
    }

    const groupedPendingArray = Object.values(groupedPendingMap).map(group => {
      group.affectedPeriods.sort((a, b) => a.period - b.period);
      const fullDayName = dayFullNames[activeDay];
      const classListStr = group.affectedPeriods.map(p => `${p.className} ${getOrdinal(p.period)} period`).join(', ');
      
      const nameParts = group.teacherName.split(' ');
      const lastNameInitial = nameParts.length > 1 ? nameParts[nameParts.length - 1][0] + '.' : '';
      const displayName = `${nameParts[0]} ${lastNameInitial}`;

      const timelineScope = viewScope === 'today' ? 'today' : 'tomorrow';
      group.summary = `${displayName} is flagged for leave ${timelineScope} on ${fullDayName}. They have scheduled classes in ${classListStr}.`;
      return group;
    });

    setEngineData({ groupedPending: groupedPendingArray, resolved: resolvedSubsArray });

    const chartData = [];
    let totalP = 0; let missP = 0;
    for (let i = 1; i <= 8; i++) {
        const p = periodStats[i];
        totalP += p.t; missP += p.m;
        chartData.push({ period: `P${i}`, compliance: p.t > 0 ? Math.round(((p.t - p.m) / p.t) * 100) : 0 });
    }
    setComplianceData(chartData);

    const readiness = (teachers?.length || 0) - absentTeacherIds.length;
    const healthPercent = totalP > 0 ? (((totalP - missP) / totalP) * 100).toFixed(1) : 0;
    
    setStats({
        readiness, total: teachers?.length || 0, absent: absentTeacherIds.length,
        activeClasses: actualActiveClasses, pendingSubs: missingPeriodsCount, healthPercent, isOffDay,
        totalStudents, absentStudents, studentAttendancePercent, hasStudentData, hasTimetableData
    });

    // --- TRIGGER EXPLY AI IN BACKGROUND ---
    setIsEngineLoading(false);
    if (isInitialLoad) setIsInitialLoad(false);

    setIntelText("Exply AI is securely synthesizing operational telemetry...");

    const aiMetricsPayload = {
        timelineScope: viewScope === 'today' ? 'Today' : 'Tomorrow',
        dayOfWeek: dayFullNames[activeDay],
        isScheduledOffDay: isOffDay,
        studentAttendancePercent: hasStudentData ? `${studentAttendancePercent}%` : 'No Data',
        facultyReadiness: `${readiness} out of ${teachers?.length || 0} active`,
        facultyAbsences: absentTeacherIds.length,
        pendingSubstitutionsRequired: missingPeriodsCount,
        overallTimetableHealth: `${healthPercent}%`
    };

    generateHMIntel(aiMetricsPayload).then(aiGeneratedIntel => {
        triggerSynthesisEngine(aiGeneratedIntel);
    });
  };

  const triggerSynthesisEngine = (text) => {
    let currentText = "";
    let currentIndex = 0;
    setIntelText(""); // Clear placeholder
    const interval = setInterval(() => {
      if (currentIndex < text.length) {
        currentText += text[currentIndex];
        setIntelText(currentText);
        currentIndex++;
      } else {
        clearInterval(interval);
      }
    }, 15);
  };

  const handleAssignSubstitute = async (periodObj, absentId) => {
    const selectedSubId = selectedSubs[periodObj.id];
    if (!selectedSubId) {
      alert("Please select an available substitute teacher from the dropdown.");
      return;
    }

    setIsAssigning(prev => ({ ...prev, [periodObj.id]: true }));
    const targetDateStr = dates[viewScope].str;

    const { error } = await supabase.from('daily_substitutions').insert([{
      school_id: currentUser.school_id,
      date: targetDateStr,
      period_number: periodObj.period,
      class_id: periodObj.classId,
      absent_teacher_id: absentId,
      substitute_teacher_id: selectedSubId
    }]);

    if (error) {
      alert("Error assigning substitute: " + error.message);
    } else {
      await fetchDashboardData(); 
    }
    
    setIsAssigning(prev => ({ ...prev, [periodObj.id]: false }));
  };

  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } } };

  if (isInitialLoad) return <div className="p-12 text-center text-neutral-500 animate-pulse">Initializing Operations Center...</div>;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="max-w-7xl mx-auto space-y-6 pb-12">
      
      {/* 1. HERO: Exply AI Briefing */}
      <motion.div variants={itemVariants} className="relative overflow-hidden bg-neutral-900/40 border border-neutral-800/60 rounded-2xl p-6 backdrop-blur-xl group hover:border-neutral-700/60 transition-colors">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none transition-opacity group-hover:bg-emerald-500/10"></div>
        <div className="flex items-start gap-4 relative z-10">
          <div className="mt-1 p-2 bg-[#050505] rounded-lg border border-neutral-800 flex-shrink-0">
            <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"></path></svg>
          </div>
          <div>
            <h2 className="text-sm font-medium text-neutral-300 uppercase tracking-widest mb-2 flex items-center gap-2">
              Exply AI Synthesis
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            </h2>
            <p className={`text-lg font-light leading-relaxed min-h-[60px] ${intelText.includes("Exply AI is securely synthesizing") ? "text-neutral-400 animate-pulse" : "text-white"}`}>
              {intelText}
              <span className="inline-block w-1.5 h-5 ml-1 bg-emerald-500 animate-pulse align-middle"></span>
            </p>
          </div>
        </div>
      </motion.div>

      {/* 2. OPERATIONAL KPI GRID */}
      <motion.div variants={containerVariants} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        
        <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-neutral-800/50 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
              <span className="text-xs font-medium text-neutral-500 uppercase tracking-wider">All Students</span>
              <svg className="w-4 h-4 text-neutral-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
          </div>
          <div>
            <div className="text-2xl font-semibold text-white">
                {stats.hasStudentData ? `${stats.studentAttendancePercent}%` : '0%'}
            </div>
            <div className={`text-[10px] mt-1 ${stats.hasStudentData ? (stats.absentStudents > 0 ? 'text-yellow-500' : 'text-emerald-400') : 'text-neutral-600 italic'}`}>
                {stats.hasStudentData ? (stats.absentStudents > 0 ? `${stats.absentStudents} Students Absent` : '100% Present Today') : 'No attendance taken'}
            </div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-neutral-800/50 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between h-32">
          <div className="flex justify-between items-start"><span className="text-xs font-medium text-neutral-500 uppercase tracking-wider">Faculty Readiness</span></div>
          <div>
            <div className="text-2xl font-semibold text-white">{stats.readiness}<span className="text-sm text-neutral-500 font-normal"> / {stats.total}</span></div>
            <div className={`text-[10px] mt-1 ${stats.total > 0 ? (stats.isOffDay ? 'text-blue-400' : stats.absent > 0 ? 'text-rose-400' : 'text-emerald-400') : 'text-neutral-600 italic'}`}>
                {stats.total > 0 ? (stats.isOffDay ? 'Scheduled Off Day' : stats.absent > 0 ? `${stats.absent} Leaves Flagged Today` : 'Perfect Attendance') : 'No Teachers Found'}
            </div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-neutral-800/50 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between h-32">
          <div className="flex justify-between items-start"><span className="text-xs font-medium text-neutral-500 uppercase tracking-wider">Active Classes</span></div>
          <div>
              <div className="text-2xl font-semibold text-white">{stats.activeClasses}</div>
              <div className="text-[10px] text-emerald-400 mt-1">{stats.isOffDay ? 'Timetable Inactive' : 'All engines running'}</div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-neutral-800/50 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between h-32 relative overflow-hidden">
          {stats.pendingSubs > 0 && !stats.isOffDay && <div className="absolute top-0 right-0 w-1 h-full bg-yellow-500/50"></div>}
          <div className="flex justify-between items-start"><span className="text-xs font-medium text-neutral-500 uppercase tracking-wider">Substitutions</span></div>
          <div>
            <div className="text-2xl font-semibold text-white">{stats.pendingSubs}</div>
            <div className={`text-[10px] mt-1 ${stats.isOffDay ? 'text-neutral-500' : stats.pendingSubs > 0 ? 'text-yellow-500' : 'text-emerald-400'}`}>
              {stats.isOffDay ? 'Not Applicable' : stats.pendingSubs > 0 ? 'Periods require coverage' : 'All periods covered'}
            </div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-neutral-800/50 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between h-32">
          <div className="flex justify-between items-start"><span className="text-xs font-medium text-neutral-500 uppercase tracking-wider">Timetable Health</span></div>
          <div>
              <div className="text-2xl font-semibold text-white">
                  {stats.hasTimetableData ? `${stats.healthPercent}%` : '0%'}
              </div>
              <div className="text-[10px] text-neutral-400 mt-1">
                  {stats.isOffDay ? 'Off Day' : stats.hasTimetableData ? "Based on today's mapping" : 'No Data Logged'}
              </div>
          </div>
        </motion.div>
      </motion.div>

      {/* 3. MAIN ACTION GRID */}
      <motion.div variants={containerVariants} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Col: Instant Substitution Engine */}
        <motion.div variants={itemVariants} className="lg:col-span-2 bg-neutral-900/30 border border-neutral-800/50 rounded-2xl backdrop-blur-md overflow-hidden flex flex-col min-h-[400px]">
          <div className="px-6 py-5 border-b border-neutral-800/50 flex flex-col md:flex-row md:justify-between md:items-center bg-[#0a0a0a]/50 gap-4">
            <div>
              <h3 className="text-sm font-medium text-white">Instant Substitution Engine</h3>
              <p className="text-[10px] text-neutral-500 mt-0.5">Map available faculty to missing periods.</p>
            </div>
            
            <div className="flex bg-[#050505] border border-neutral-800 rounded-lg p-1 shrink-0">
              <button onClick={() => setViewScope('today')} className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all ${viewScope === 'today' ? 'bg-neutral-800 text-white shadow' : 'text-neutral-500 hover:text-white'}`}>
                Today ({dates.today.str.slice(5)})
              </button>
              <button onClick={() => setViewScope('tomorrow')} className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all ${viewScope === 'tomorrow' ? 'bg-neutral-800 text-white shadow' : 'text-neutral-500 hover:text-white'}`}>
                {dates.tomorrow.label} ({dates.tomorrow.str.slice(5)})
              </button>
            </div>
          </div>
          
          <div className="p-4 flex-1 flex flex-col relative">
            {isEngineLoading ? (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-neutral-900/10 backdrop-blur-[2px]">
                <div className="text-xs text-neutral-500 uppercase tracking-widest animate-pulse flex items-center gap-2">
                  <svg className="w-4 h-4 animate-spin text-emerald-500" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                  Mapping Timetable...
                </div>
              </div>
            ) : null}

            {engineData.groupedPending.length === 0 && engineData.resolved.length === 0 ? (
              <div className="h-full flex-1 flex flex-col items-center justify-center text-center p-8">
                <div className="w-12 h-12 rounded-full bg-emerald-950/30 border border-emerald-900/50 flex items-center justify-center mb-4">
                  <svg className="w-6 h-6 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                </div>
                <h4 className="text-white font-medium mb-1">Timetable Synchronized</h4>
                <p className="text-xs text-neutral-500">
                    {dates[viewScope].day === 'Sun' ? 'Scheduled off-day. No operations running.' : `No absences affecting the schedule for ${viewScope}.`}
                </p>
              </div>
            ) : (
              <div className={`space-y-6 ${isEngineLoading ? 'opacity-30 blur-sm pointer-events-none transition-all' : 'opacity-100 transition-all'}`}>
                
                {engineData.groupedPending.length > 0 && (
                  <div className="space-y-4">
                    <h4 className="text-xs font-medium text-neutral-500 uppercase tracking-widest px-2 border-b border-neutral-800 pb-2">Requires Action</h4>
                    
                    {engineData.groupedPending.map((group) => {
                      const initials = group.teacherName.split(' ').map(n=>n[0]).join('').substring(0,2).toUpperCase();
                      return (
                        <div key={group.teacherId} className="bg-[#050505] border border-rose-900/30 rounded-xl overflow-hidden shadow-lg shadow-rose-900/5">
                          <div className="p-4 bg-rose-950/10 border-b border-rose-900/20 flex items-start gap-4">
                            <div className="w-12 h-12 rounded-full bg-rose-950/50 flex shrink-0 items-center justify-center border border-rose-900/50 shadow-inner">
                              <span className="text-sm text-rose-500 font-semibold">{initials}</span>
                            </div>
                            <div className="flex-1">
                              <h4 className="text-base font-medium text-white flex items-center gap-2">
                                {group.teacherName}
                                <span className={`text-[9px] uppercase tracking-wider px-2 py-0.5 rounded border ${group.leaveStatus === 'Pending' ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-500' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'}`}>
                                    {group.leaveStatus === 'Pending' ? 'Leave Pending Approval' : 'Approved Leave'}
                                </span>
                              </h4>
                              <p className="text-xs text-neutral-400 mt-1.5 italic border-l-2 border-rose-500/30 pl-2 py-0.5 leading-relaxed">"{group.summary}"</p>
                            </div>
                          </div>

                          <div className="divide-y divide-neutral-800">
                            {group.affectedPeriods.map(period => (
                              <div key={period.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-neutral-900/10 hover:bg-neutral-900/30 transition-colors">
                                <div>
                                  <div className="text-sm font-medium text-white">Class {period.className} <span className="text-neutral-500 font-normal mx-1">|</span> <span className="text-cyan-400">Period {period.period}</span></div>
                                  <div className="text-[10px] text-neutral-500 mt-0.5 uppercase tracking-wider flex items-center gap-2">
                                    <svg className="w-3 h-3 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
                                    AI Suggests: <span className="text-emerald-400 font-mono">{period.suggestedSub}</span>
                                  </div>
                                </div>

                                <div className="flex gap-2 w-full lg:w-auto shrink-0">
                                  <select 
                                    value={selectedSubs[period.id] || ''} 
                                    onChange={e => setSelectedSubs({...selectedSubs, [period.id]: e.target.value})}
                                    className="bg-neutral-950 border border-neutral-700 text-neutral-300 text-xs rounded-lg px-3 py-2.5 w-full lg:w-48 focus:outline-none focus:border-emerald-500 focus:text-white transition-colors"
                                  >
                                    <option value="" disabled>Select Free Faculty...</option>
                                    {period.availableTeachers.map(t => (
                                      <option key={t.id} value={t.id}>{t.full_name}</option>
                                    ))}
                                  </select>
                                  <button 
                                    onClick={() => handleAssignSubstitute(period, group.teacherId)}
                                    disabled={isAssigning[period.id]}
                                    className="bg-emerald-600 hover:bg-emerald-500 text-black px-5 py-2.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50 flex items-center justify-center min-w-[80px]"
                                  >
                                    {isAssigning[period.id] ? <svg className="w-4 h-4 animate-spin text-black" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> : 'Assign'}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {engineData.resolved.length > 0 && (
                  <div className="space-y-3 mt-8">
                    <h4 className="text-xs font-medium text-neutral-500 uppercase tracking-widest px-2 border-b border-neutral-800 pb-2">Resolved Assignments</h4>
                    {engineData.resolved.map((sub, idx) => (
                       <div key={idx} className="bg-emerald-950/10 border border-emerald-900/20 rounded-xl p-4 flex items-center justify-between opacity-80 hover:opacity-100 transition-opacity">
                         <div>
                            <h4 className="text-sm font-medium text-white flex items-center gap-2">
                              Class {sub.className} <span className="text-neutral-500 font-normal">| Period {sub.period}</span>
                            </h4>
                            <p className="text-xs text-neutral-400 mt-1">
                              <span className="line-through text-rose-400 mr-2">{sub.absentTeacher}</span> 
                              Covered by: <span className="text-emerald-400 font-medium">{sub.substituteName}</span>
                            </p>
                         </div>
                         <div className="text-emerald-500 bg-emerald-900/20 p-2 rounded-full border border-emerald-900/50">
                           <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                         </div>
                       </div>
                    ))}
                  </div>
                )}

              </div>
            )}
          </div>
        </motion.div>

        {/* Right Col: Timetable Health Chart */}
        <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-neutral-800/50 rounded-2xl backdrop-blur-md overflow-hidden flex flex-col relative min-h-[400px]">
          <div className="px-6 py-5 border-b border-neutral-800/50 bg-[#0a0a0a]/50">
            <h3 className="text-sm font-medium text-white">Period-by-Period Health</h3>
            <p className="text-[10px] text-neutral-500 mt-0.5">Compliance vs Schedule ({viewScope})</p>
          </div>
          
          <div className="p-4 flex-1 flex flex-col justify-end min-h-[250px] relative">
            {isEngineLoading && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-neutral-900/10 backdrop-blur-[2px]"></div>
            )}
            <ResponsiveContainer width="100%" height={200} className={`${isEngineLoading ? 'opacity-30 blur-sm transition-all' : 'opacity-100 transition-all'}`}>
              <BarChart data={complianceData} margin={{ top: 0, right: 0, left: -25, bottom: 0 }}>
                <XAxis dataKey="period" stroke="#525252" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#525252" fontSize={10} tickLine={false} axisLine={false} domain={[0, 100]} />
                <Tooltip 
                  cursor={{fill: '#262626', opacity: 0.4}} 
                  contentStyle={{ backgroundColor: '#0a0a0a', border: '1px solid #262626', borderRadius: '8px', fontSize: '12px', color: '#fff' }}
                  itemStyle={{ color: '#10b981' }}
                />
                <Bar dataKey="compliance" radius={[4, 4, 0, 0]} animationDuration={800}>
                  {complianceData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.compliance === 100 ? '#10b981' : '#f43f5e'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

      </motion.div>
    </motion.div>
  );
};

export default HMDashboard;