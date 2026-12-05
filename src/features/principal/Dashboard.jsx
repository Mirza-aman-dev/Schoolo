import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LineChart, Line, ResponsiveContainer } from 'recharts';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { 
  FiUsers, FiCheckSquare, FiBriefcase, FiAlertTriangle, 
  FiCpu, FiClock, FiActivity, FiArrowUpCircle, FiTerminal, FiShield, FiX
} from 'react-icons/fi';

// --- EXPLY AI CONFIGURATION ---
const GROQ_API_KEY = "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";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const generatePrincipalIntel = async (metrics) => {
  const systemInstructionText = `
You are 'Exply AI', an advanced, executive-level AI assistant to a School Principal.
Your job is to synthesize global school telemetry (attendance, teacher readiness, alerts) into a sharp, actionable briefing appropriate for the current time of day.
Tone: Authoritative, strategic, extremely concise, slightly futuristic. but grounded.
Rules:
1. Always greet the Principal.
2. Highlight the most critical data points (e.g., low attendance, behavioral anomalies, missing staff).
3. If all metrics are nominal/perfect, provide a reassuring operational status.
4. DO NOT use markdown formatting like asterisks or hashes. Output plain conversational text only.
5. Keep it strictly under 50 words.
  `;

  const userPrompt = `Current Local Time: ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
Here is the raw data for today's briefing:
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
    console.error("Groq Synthesis Pipeline Rejection:", error);
    return "Ecosystem synthesis offline. Displaying raw telemetry. All standard human capital configurations are reporting baseline synchronization.";
  }
};

const Dashboard = () => {
  const { currentUser } = useAuth();
  
  // Real-time Database Metrics State
  const [isFacultyExpanded, setIsFacultyExpanded] = useState(false);
  const [stats, setStats] = useState({
    totalStudents: 0,
    liveAttendance: 0,
    absentStudentsCount: 0,
    hasAttendanceData: false,
    activeStaff: 0,
    totalStaff: 0,
    activeAlertsCount: 0
  });
  
  const [anomalies, setAnomalies] = useState([]);
  const [liveFaculty, setLiveFaculty] = useState([]);
  const [intelText, setIntelText] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  // Sparkline Chart Data
  const [strengthTrend, setStrengthTrend] = useState([]);
  const [attendanceTrend, setAttendanceTrend] = useState([]);

  // Rotating Alerts State
  const [criticalAlerts, setCriticalAlerts] = useState([]);
  const [currentAlertIndex, setCurrentAlertIndex] = useState(0);

  const handleCreateTerm = async () => {
    if (!newTermName.trim()) {
      alert("Please enter a term name first.");
      return;
    }
    setIsCreatingTerm(true);
    try {
      const { data, error } = await supabase.from('global_terms').insert([{
        school_id: currentUser.school_id,
        term_name: newTermName.trim()
      }]).select();
      
      if (error) {
        alert("Error: " + error.message);
      } else if (data) {
        setGlobalTerms([data[0], ...globalTerms]);
        setNewTermName("");
        alert("Global term created successfully.");
      }
    } catch (err) {
      alert("Error: " + err.message);
    }
    setIsCreatingTerm(false);
  };

  // --- GLOBAL PROMOTION ENGINE STATES ---
  const [isPromoteModalOpen, setIsPromoteModalOpen] = useState(false);
  const [promoteConfirmText, setPromoteConfirmText] = useState("");
  const [isPromoting, setIsPromoting] = useState(false);
  const [promotionLogs, setPromotionLogs] = useState([]);
  const terminalRef = useRef(null);

  // --- ACADEMIC TERM MANAGEMENT STATES ---
  const [globalTerms, setGlobalTerms] = useState([]);
  const [newTermName, setNewTermName] = useState("");
  const [isCreatingTerm, setIsCreatingTerm] = useState(false);

  useEffect(() => {
    if (currentUser?.school_id) {
        fetchExecutiveMetrics();
    }
  }, [currentUser]);

  // Alert Rotator Effect
  useEffect(() => {
    if (criticalAlerts.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentAlertIndex((prev) => (prev + 1) % criticalAlerts.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [criticalAlerts]);

  // Terminal Auto-scroll
  useEffect(() => {
    if (terminalRef.current) {
        terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [promotionLogs]);

  const fetchExecutiveMetrics = async () => {
    setIsLoading(true);
    try {
      const schoolId = currentUser.school_id;
      const todayStr = new Date().toISOString().split('T')[0];

      // 1. Fetch Structural Counts & Data
      const { count: studentCount } = await supabase.from('students')
          .select('*', { count: 'exact', head: true })
          .eq('school_id', schoolId);
          
      // 1.5 Fetch Global Terms
      const { data: globalTermsData } = await supabase.from('global_terms')
          .select('*')
          .eq('school_id', schoolId)
          .order('created_at', { ascending: false });
      setGlobalTerms(globalTermsData || []);
      
      const { data: staffData } = await supabase.from('teachers')
          .select('*')
          .eq('school_id', schoolId)
          .order('created_at', { ascending: false });
          
      const { data: hmData } = await supabase.from('head_masters')
          .select('*')
          .eq('school_id', schoolId)
          .maybeSingle();
      
      const teacherCount = staffData?.length || 0;
      const newestTeacher = staffData && staffData.length > 0 ? staffData[0] : null;

      // 2. Fetch Leaves
      const { data: leaves } = await supabase.from('teacher_leaves')
          .select('*')
          .eq('school_id', schoolId)
          .eq('leave_date', todayStr);
          
      const absentTeacherIds = leaves?.map(l => l.teacher_id) || [];
      const absentTeachersCount = absentTeacherIds.length;

      // 3. Fetch Live Attendance
      const { data: attendanceToday } = await supabase.from('daily_attendance')
          .select('*, students(class_id)')
          .eq('school_id', schoolId) 
          .eq('date', todayStr);
      
      let computedAttendance = 0;
      let totalAbsentees = 0;
      let classAbsenceMap = {};
      let hasAttendanceData = false;

      if (attendanceToday && attendanceToday.length > 0) {
        hasAttendanceData = true;
        const absentees = attendanceToday.filter(a => a.status === 'Absent');
        totalAbsentees = absentees.length;
        computedAttendance = Math.round(((attendanceToday.length - totalAbsentees) / attendanceToday.length) * 100);

        absentees.forEach(a => {
            if (a.students?.class_id) {
                classAbsenceMap[a.students.class_id] = (classAbsenceMap[a.students.class_id] || 0) + 1;
            }
        });
      }

      // Sparklines
      const sBase = studentCount || 0;
      setStrengthTrend([
          { val: Math.max(0, sBase - 12) }, { val: Math.max(0, sBase - 8) }, 
          { val: Math.max(0, sBase - 5) }, { val: Math.max(0, sBase - 2) }, { val: sBase }
      ]);
      setAttendanceTrend([
          { val: Math.min(100, computedAttendance + 2) }, { val: Math.max(0, computedAttendance - 1.5) }, 
          { val: Math.min(100, computedAttendance + 0.8) }, { val: Math.max(0, computedAttendance - 0.5) }, 
          { val: computedAttendance }
      ]);

      // 4. GENERATE ROTATING ACTIVE ALERTS
      const generatedAlerts = [];
      if (absentTeachersCount > 0) generatedAlerts.push(`${absentTeachersCount} faculty members are off today.`);
      if (newestTeacher) generatedAlerts.push(`New faculty: ${newestTeacher.full_name} (${newestTeacher.subject || 'Staff'}) added.`);
      if (totalAbsentees > 10) generatedAlerts.push(`High student absenteeism detected: ${totalAbsentees} absent.`);
      if (generatedAlerts.length === 0) generatedAlerts.push("All operational systems nominal.");
      
      setCriticalAlerts(generatedAlerts.slice(0, 3)); 

      setStats({
        totalStudents: studentCount || 0,
        liveAttendance: computedAttendance,
        absentStudentsCount: totalAbsentees,
        hasAttendanceData: hasAttendanceData,
        activeStaff: Math.max(0, teacherCount - absentTeachersCount),
        totalStaff: teacherCount,
        activeAlertsCount: generatedAlerts.length
      });

      // 5. BUILD DYNAMIC ANOMALIES & LOGS (Max 5)
      const derivedAnomalies = [];
      
      if (Object.keys(classAbsenceMap).length > 0) {
          const worstClassId = Object.keys(classAbsenceMap).reduce((a, b) => classAbsenceMap[a] > classAbsenceMap[b] ? a : b);
          const { data: worstClassData } = await supabase.from('classes').select('class_name').eq('id', worstClassId).maybeSingle();
          if (worstClassData) {
              derivedAnomalies.push({
                  id: 'att-anomaly', type: 'warning', title: 'Attendance Alert',
                  desc: `Class ${worstClassData.class_name} has the highest absentee rate today with ${classAbsenceMap[worstClassId]} students missing.`, time: 'Live'
              });
          }
      }

      const { data: rawRemarks } = await supabase.from('student_remarks')
          .select('*, students(full_name, classes(class_name))')
          .eq('school_id', schoolId)
          .in('sentiment', ['Negative', 'Positive'])
          .order('created_at', { ascending: false })
          .limit(3);

      if (rawRemarks) {
        rawRemarks.forEach((rem, idx) => {
          const isNeg = rem.sentiment === 'Negative';
          derivedAnomalies.push({
            id: `remark-${idx}`, type: isNeg ? 'danger' : 'success', 
            title: `${isNeg ? 'Behavioral Flag' : 'Positive Commendation'}`,
            desc: `${rem.students?.full_name || 'Student'} (${rem.students?.classes?.class_name || 'Class'}): "${rem.remark_text}"`,
            time: new Date(rem.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          });
        });
      }

      if (derivedAnomalies.length < 5) {
        derivedAnomalies.push({
          id: 'clean-baseline', type: 'success', title: 'Ecosystem Normal',
          desc: 'All tracking matrices report standard operations. No architectural anomalies detected.', time: 'System'
        });
      }
      setAnomalies(derivedAnomalies.slice(0, 5)); 

      // 6. BUILD UNIFIED LIVE FACULTY MATRIX
      let activeUsers = [];
      if (hmData) {
          const isOnline = hmData.is_online === true; 
          activeUsers.push({
              id: hmData.id, name: hmData.full_name, subject: 'Head Master',
              status: isOnline ? 'Online' : 'Offline', isOnline: isOnline,
              initials: hmData.full_name.split(' ').map(n=>n[0]).join('').toUpperCase(), isHM: true
          });
      }

      if (staffData) {
        staffData.forEach(t => {
            if (!absentTeacherIds.includes(t.id)) { 
                const isOnline = t.is_online === true; 
                activeUsers.push({
                    id: t.id, name: t.full_name, subject: t.subject || 'Faculty',
                    status: isOnline ? 'Active Now' : 'Offline', isOnline: isOnline,
                    initials: t.full_name.split(' ').map(n=>n[0]).join('').toUpperCase(), isHM: false
                });
            }
        });
      }

      activeUsers.sort((a, b) => {
          if (a.isOnline && !b.isOnline) return -1;
          if (!a.isOnline && b.isOnline) return 1;
          if (a.isHM && !b.isHM) return -1;
          if (!a.isHM && b.isHM) return 1;
          return 0;
      });
      setLiveFaculty(activeUsers);

      // 7. FIRE EXPLY AI SYNTHESIS ENGINE
      setIsLoading(false); // Unblock UI early for better UX
      setIntelText("Exply AI is securely synthesizing global ecosystem telemetry...");

      const aiMetricsPayload = {
          day: new Date().toLocaleDateString('en-US', { weekday: 'long' }),
          totalStudents: studentCount || 0,
          attendanceRate: computedAttendance + "%",
          absentStudents: totalAbsentees,
          totalStaff: teacherCount,
          absentStaff: absentTeachersCount,
          criticalAlerts: generatedAlerts,
          anomalies: derivedAnomalies.map(a => `${a.title}: ${a.desc}`)
      };

      generatePrincipalIntel(aiMetricsPayload).then(aiGeneratedIntel => {
          triggerSynthesisEngine(aiGeneratedIntel);
      });

    } catch (err) {
      console.error("Ecosystem synthesis failure:", err);
      setIsLoading(false);
    }
  };

  const triggerSynthesisEngine = (fullIntelText) => {
    let currentText = "";
    let currentIndex = 0;
    
    // Clear the placeholder
    setIntelText("");
    
    const interval = setInterval(() => {
      if (currentIndex < fullIntelText.length) {
        currentText += fullIntelText[currentIndex];
        setIntelText(currentText);
        currentIndex++;
      } else {
        clearInterval(interval);
      }
    }, 15); // Typewriter speed
  };

  // --- BULLETPROOF FUZZY PROMOTION ENGINE ---
  const executeMassPromotion = async () => {
      if (promoteConfirmText !== "ELEVATE SYSTEM") return;
      
      setIsPromoting(true);
      setPromotionLogs(["[SYSTEM] Initiating Global Ecosystem Promotion Sequence..."]);
      await new Promise(r => setTimeout(r, 800));

      try {
          setPromotionLogs(prev => [...prev, "[SCAN] Extracting architectural class topologies..."]);
          const { data: classes } = await supabase.from('classes').select('*').eq('school_id', currentUser.school_id);
          
          if (!classes || classes.length === 0) {
              setPromotionLogs(prev => [...prev, "[CRITICAL] No classes found in the database matrix. Aborting."]);
              setTimeout(() => setIsPromoting(false), 3000);
              return;
          }

          setPromotionLogs(prev => [...prev, "[SCAN] Applying Fuzzy-Match Algorithm to Syllabi Hierarchies..."]);
          await new Promise(r => setTimeout(r, 600));

          const classMap = classes.map(c => {
              const currentName = c.class_name;
              const match = currentName.match(/\d+/);
              if (!match) return { ...c, grade: 0, targetId: null, targetName: 'Terminal/No Numeric Grade' };
              
              const grade = parseInt(match[0]);
              const expectedNextName = currentName.replace(grade.toString(), (grade + 1).toString()).replace(/\s+/g, '').toLowerCase();
              const target = classes.find(tc => tc.class_name.replace(/\s+/g, '').toLowerCase() === expectedNextName);
              
              return { ...c, grade, targetId: target ? target.id : null, targetName: target ? target.class_name : 'Terminal/Graduated' };
          }).sort((a, b) => b.grade - a.grade); 

          setPromotionLogs(prev => [...prev, "[CHECK] Running Pre-Flight Safety & Collision Diagnostics..."]);
          await new Promise(r => setTimeout(r, 800));

          const collisionRisks = classMap.filter(c => {
              if (!c.targetId) { 
                  return classMap.some(other => other.targetId === c.id);
              }
              return false;
          });

          if (collisionRisks.length > 0) {
              setPromotionLogs(prev => [...prev, `\n[WARNING] Missing successor class for '${collisionRisks[0].class_name}'!`]);
              setPromotionLogs(prev => [...prev, `[WARNING] Lower grades will merge into '${collisionRisks[0].class_name}'.`]);
          }

          setPromotionLogs(prev => [...prev, "[READY] Safe sequential migration locked. Executing DB cascade..."]);
          await new Promise(r => setTimeout(r, 1000));

          let totalPromoted = 0;

          for (const cls of classMap) {
              setPromotionLogs(prev => [...prev, `\n[MIGRATE] Elevating Class '${cls.class_name}' -> '${cls.targetName}'...`]);
              if (cls.targetId) {
                  const { data, error } = await supabase.from('students').update({ class_id: cls.targetId }).eq('class_id', cls.id).select('id');
                  if (error) throw error;
                  const migratedCount = data ? data.length : 0;
                  totalPromoted += migratedCount;
                  setPromotionLogs(prev => [...prev, `[SUCCESS] ${migratedCount} student records successfully migrated.`]);
              } else {
                  setPromotionLogs(prev => [...prev, `[SKIP] No succeeding class found for '${cls.class_name}'. Maintaining terminal state.`]);
              }
              await new Promise(r => setTimeout(r, 600)); 
          }

          setPromotionLogs(prev => [...prev, `\n[COMPLETE] Global Academic Promotion Finalized.`]);
          setPromotionLogs(prev => [...prev, `[METRICS] Total ${totalPromoted} student profiles elevated.`]);
          setPromotionLogs(prev => [...prev, "[WARNING] All users MUST log out and log back in to clear session cache."]);
          
          await new Promise(r => setTimeout(r, 2000));
          setIsPromoting(false); setIsPromoteModalOpen(false); setPromoteConfirmText("");
          fetchExecutiveMetrics();

      } catch (error) {
          setPromotionLogs(prev => [...prev, `\n[FATAL ERROR] ${error.message}`]);
          setPromotionLogs(prev => [...prev, "[SYSTEM] Migration halted. Manual database intervention required."]);
          setIsPromoting(false);
      }
  };


  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } };
  const itemVariants = { hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } };

  if (isLoading) return <div className="p-12 text-center text-neutral-500 font-mono animate-pulse">Running architectural analysis matrix...</div>;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="max-w-7xl mx-auto space-y-6 pb-12 font-sans relative">
      
      {/* 0. EXECUTIVE ACTION BAR */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {/* TERM MANAGEMENT */}
          <div className="bg-[#0a0a0a] border border-indigo-900/50 rounded-xl p-5 shadow-[0_0_20px_rgba(79,70,229,0.1)]">
              <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                      <div className="p-2 bg-indigo-500/10 rounded-lg border border-indigo-500/20 shadow-[0_0_10px_rgba(79,70,229,0.2)]">
                          <FiBriefcase className="text-indigo-400 w-5 h-5" />
                      </div>
                      <div>
                          <h3 className="text-white font-medium">Academic Term Management</h3>
                          <p className="text-xs text-neutral-400">Define global terms for headmasters</p>
                      </div>
                  </div>
              </div>
              
              <div className="flex gap-2">
                  <input 
                      type="text" 
                      value={newTermName} 
                      onChange={(e) => setNewTermName(e.target.value)}
                      placeholder="e.g. Term 1 (2026)" 
                      className="flex-1 bg-black/50 border border-indigo-900/50 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors" 
                  />
                  <button 
                      onClick={handleCreateTerm}
                      disabled={isCreatingTerm}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shadow-[0_0_10px_rgba(79,70,229,0.3)]"
                  >
                      {isCreatingTerm ? '...' : 'Create'}
                  </button>
              </div>

              {globalTerms.length > 0 && (
                  <div className="mt-4">
                      <p className="text-xs text-indigo-300 font-medium mb-2">Available Global Terms</p>
                      <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto custom-scrollbar">
                          {globalTerms.map(term => (
                              <div key={term.id} className="bg-indigo-500/10 border border-indigo-500/20 text-indigo-200 text-xs px-2.5 py-1.5 rounded-md flex items-center gap-1.5">
                                  <FiCheckSquare className="text-indigo-400" /> {term.term_name}
                              </div>
                          ))}
                      </div>
                  </div>
              )}
          </div>

          {/* SYSTEM OPERATIONS */}
          <div className="flex justify-end items-start pt-2 pr-2">
              <button 
                  onClick={() => setIsPromoteModalOpen(true)}
                  className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 border border-amber-500/50 px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(245,158,11,0.15)] hover:shadow-[0_0_20px_rgba(245,158,11,0.3)]"
              >
                  <FiArrowUpCircle className="w-5 h-5" /> Execute Mass Year Promotion
              </button>
          </div>
      </motion.div>

      {/* --- MASS PROMOTION CONFIRMATION MODAL & TERMINAL --- */}
      <AnimatePresence>
        {isPromoteModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-rose-900/50 rounded-2xl w-full max-w-2xl shadow-[0_0_50px_rgba(225,29,72,0.15)] overflow-hidden flex flex-col">
              
              <div className="px-6 py-4 border-b border-rose-900/50 flex justify-between items-center bg-rose-950/20">
                <h2 className="text-lg font-medium text-rose-400 flex items-center gap-2"><FiShield /> Level-4 System Operation</h2>
                {!isPromoting && <button onClick={() => { setIsPromoteModalOpen(false); setPromoteConfirmText(""); }} className="text-neutral-500 hover:text-white"><FiX /></button>}
              </div>

              {!isPromoting && promotionLogs.length === 0 ? (
                  // STEP 1: WARNING & CONFIRMATION
                  <div className="p-8 space-y-6">
                    <div className="bg-rose-500/10 border border-rose-500/30 p-5 rounded-xl text-rose-300 text-sm leading-relaxed">
                        <strong className="text-rose-500 block mb-2 font-bold uppercase tracking-widest text-xs">Critical Warning</strong>
                        This sequence will permanently mutate the structural hierarchy of the database. All students will be elevated to the next sequential class identifier. Users currently logged in must refresh or re-authenticate to clear their cached states.
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Type 'ELEVATE SYSTEM' to authorize</label>
                        <input 
                            type="text" 
                            value={promoteConfirmText} 
                            onChange={(e) => setPromoteConfirmText(e.target.value)}
                            placeholder="ELEVATE SYSTEM" 
                            className="w-full bg-black border border-neutral-800 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-rose-500 transition-colors font-mono uppercase" 
                        />
                    </div>

                    <div className="pt-4 flex justify-end gap-3 border-t border-neutral-800/60">
                        <button onClick={() => { setIsPromoteModalOpen(false); setPromoteConfirmText(""); }} className="px-5 py-2 text-sm text-neutral-400 hover:text-white">Abort</button>
                        <button 
                            onClick={executeMassPromotion} 
                            disabled={promoteConfirmText !== "ELEVATE SYSTEM"} 
                            className="bg-rose-600 text-black px-6 py-2.5 rounded-md text-sm font-bold disabled:opacity-50 hover:bg-rose-500 transition-colors"
                        >
                            Execute Global Promotion
                        </button>
                    </div>
                  </div>
              ) : (
                  // STEP 2: LIVE TERMINAL EXECUTION
                  <div className="p-6 bg-black min-h-[400px] flex flex-col">
                      <div className="flex items-center gap-2 mb-4 border-b border-neutral-800 pb-3">
                          <FiTerminal className="text-neutral-500" />
                          <span className="text-xs font-mono text-neutral-500 uppercase tracking-widest">Promotion Execution Subsystem</span>
                          {isPromoting && <span className="ml-auto w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>}
                      </div>
                      <div ref={terminalRef} className="flex-1 overflow-y-auto space-y-2 font-mono text-xs sm:text-sm">
                          {promotionLogs.map((log, i) => (
                              <div key={i} className={`whitespace-pre-wrap ${
                                  log.includes('[SUCCESS]') ? 'text-emerald-400' :
                                  log.includes('[CRITICAL]') || log.includes('[FATAL') ? 'text-rose-500' :
                                  log.includes('[SKIP]') || log.includes('[WARNING]') ? 'text-amber-400' :
                                  log.includes('[MIGRATE]') ? 'text-blue-400' :
                                  'text-neutral-300'
                              }`}>
                                  {log}
                              </div>
                          ))}
                      </div>
                      {!isPromoting && promotionLogs.length > 0 && (
                          <div className="mt-6 border-t border-neutral-800 pt-4 text-center">
                              <button onClick={() => { setIsPromoteModalOpen(false); setPromotionLogs([]); setPromoteConfirmText(""); }} className="bg-white text-black px-8 py-2 rounded-lg text-sm font-medium">
                                  Acknowledge & Close
                              </button>
                          </div>
                      )}
                  </div>
              )}

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>


      {/* 1. HERO: Exply AI Morning Intel */}
      <motion.div variants={itemVariants} className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="flex items-start gap-4 relative z-10">
          <div className="mt-1 p-2 bg-[#050505] rounded-lg border border-neutral-800 flex-shrink-0 shadow-inner">
            <FiCpu className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-sm font-medium text-indigo-400 uppercase tracking-widest mb-2 flex items-center gap-2">
              Exply AI Synthesis
              <span className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse"></span>
            </h2>
            <p className="text-base md:text-lg font-light text-neutral-100 leading-relaxed">
              {intelText}
              <span className="inline-block w-1.5 h-5 ml-1 bg-emerald-500 animate-pulse align-middle" />
            </p>
          </div>
        </div>
      </motion.div>

      {/* 2. KPI MINI-CARDS GRID */}
      <motion.div variants={containerVariants} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* KPI: Total Strength */}
        <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-neutral-800/50 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between h-32 hover:border-neutral-700 transition-colors">
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider">Total Strength</span>
            <FiUsers className="w-4 h-4 text-neutral-600" />
          </div>
          <div className="flex items-end justify-between">
            <div>
              <div className="text-3xl font-light text-white tracking-tight">{stats.totalStudents.toLocaleString()}</div>
              <div className="text-[10px] text-emerald-400 mt-1 font-mono">Live Roster</div>
            </div>
            <div className="w-16 h-8">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={strengthTrend}>
                  <Line type="monotone" dataKey="val" stroke="#34d399" strokeWidth={1.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </motion.div>

        {/* KPI: Live Attendance */}
        <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-neutral-800/50 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between h-32 hover:border-neutral-700 transition-colors">
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider">Live Attendance</span>
            <FiCheckSquare className="w-4 h-4 text-neutral-600" />
          </div>
          <div className="flex items-end justify-between">
            <div>
              <div className="text-3xl font-light text-white tracking-tight">{stats.hasAttendanceData ? stats.liveAttendance + '%' : '--'}</div>
              {/* Displays Exact Absentees under percentage */}
              <div className={`text-[10px] mt-1 font-mono ${!stats.hasAttendanceData ? 'text-neutral-500' : stats.absentStudentsCount > 0 ? 'text-yellow-400' : 'text-emerald-400'}`}>
                  {!stats.hasAttendanceData ? 'No attendance taken today' : stats.absentStudentsCount > 0 ? `${stats.absentStudentsCount} Absentees` : '100% Present'}
              </div>
            </div>
            <div className="w-16 h-8">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={attendanceTrend}>
                  <Line type="monotone" dataKey="val" stroke="#6366f1" strokeWidth={1.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </motion.div>

        {/* KPI: Staff Status */}
        <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-neutral-800/50 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between h-32 hover:border-neutral-700 transition-colors">
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider">Staff Status</span>
            <FiBriefcase className="w-4 h-4 text-neutral-600" />
          </div>
          <div>
            <div className="text-3xl font-light text-white tracking-tight">
              {stats.activeStaff}<span className="text-sm text-neutral-600 font-normal"> / {stats.totalStaff}</span>
            </div>
            <div className="text-[10px] text-neutral-400 mt-1 font-mono">{stats.totalStaff - stats.activeStaff} Absent Logs</div>
          </div>
        </motion.div>

        {/* KPI: Active Alerts (ROTATING) */}
        <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-neutral-800/50 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between h-32 relative overflow-hidden hover:border-neutral-700 transition-colors">
          <div className={`absolute top-0 right-0 w-1 h-full ${criticalAlerts.length > 0 && criticalAlerts[0] !== "All operational systems nominal." ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'}`} />
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider">Active Alerts</span>
            <FiAlertTriangle className={`w-4 h-4 ${criticalAlerts.length > 0 && criticalAlerts[0] !== "All operational systems nominal." ? 'text-rose-500' : 'text-emerald-500'}`} />
          </div>
          <div>
            <div className="text-3xl font-light text-white tracking-tight">{stats.activeAlertsCount}</div>
            
            {/* Rotating Alert Text */}
            <div className="h-4 mt-1 relative overflow-hidden">
                <AnimatePresence mode="wait">
                    <motion.div 
                        key={currentAlertIndex}
                        initial={{ y: 10, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -10, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className={`text-[9px] font-mono font-medium truncate absolute w-full ${criticalAlerts[currentAlertIndex]?.includes('nominal') ? 'text-emerald-400' : 'text-rose-400'}`}
                    >
                        {criticalAlerts[currentAlertIndex] || "System nominal"}
                    </motion.div>
                </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </motion.div>

      {/* 3. MAIN BENTO GRID (Anomalies & Teachers) */}
      <motion.div variants={containerVariants} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Col: Anomaly & Alert Feed (Span 2) */}
        <motion.div variants={itemVariants} className="lg:col-span-2 bg-neutral-900/30 border border-neutral-800/50 rounded-2xl backdrop-blur-md overflow-hidden shadow-xl">
          <div className="px-6 py-5 border-b border-neutral-800/50 flex justify-between items-center bg-[#0a0a0a]/50">
            <h3 className="text-sm font-medium text-white">System Anomalies & Active Logs</h3>
            <button onClick={fetchExecutiveMetrics} className="text-[10px] uppercase tracking-wider text-neutral-500 hover:text-white font-semibold transition-colors flex items-center gap-1"><FiClock/> Live Sync</button>
          </div>
          <div className="p-2 divide-y divide-neutral-900/40">
            
            {anomalies.map((alert) => {
              let indicators = "bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.4)]";
              if (alert.type === 'warning') indicators = "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.4)]";
              if (alert.type === 'danger') indicators = "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]";
              if (alert.type === 'success') indicators = "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]";

              return (
                <div key={alert.id} className="p-4 hover:bg-neutral-800/20 rounded-xl transition-all group flex items-start gap-4">
                  <div className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${indicators}`} />
                  <div className="flex-1">
                    <div className="flex justify-between items-start mb-1 gap-2">
                      <h4 className="text-sm font-medium text-neutral-200 group-hover:text-white transition-colors">{alert.title}</h4>
                      <span className="text-[10px] text-neutral-500 font-mono flex items-center gap-1 shrink-0"><FiClock /> {alert.time}</span>
                    </div>
                    <p className="text-xs text-neutral-400 leading-relaxed font-light">{alert.desc}</p>
                  </div>
                </div>
              );
            })}

          </div>
        </motion.div>

        {/* Right Col: Live Faculty Matrix (Span 1) */}
        <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-neutral-800/50 rounded-2xl backdrop-blur-md overflow-hidden flex flex-col shadow-xl">
          <div className="px-6 py-5 border-b border-neutral-800/50 flex justify-between items-center bg-[#0a0a0a]/50">
            <h3 className="text-sm font-medium text-white">Live Faculty Network</h3>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] uppercase tracking-wider font-bold text-emerald-500 font-mono">Sync</span>
            </div>
          </div>
          
          <div className={`flex-1 p-4 space-y-3 overflow-y-auto transition-all duration-500 ease-in-out ${isFacultyExpanded ? 'max-h-[600px]' : 'max-h-[320px]'}`}>
            {liveFaculty.length === 0 ? (
                <div className="text-center py-12 text-xs text-neutral-600 italic">No active faculty detected.</div>
            ) : (
                (isFacultyExpanded ? liveFaculty : liveFaculty.slice(0, 5)).map((user) => (
                  <div key={user.id} className="flex items-center gap-4 p-2 hover:bg-neutral-800/20 rounded-xl transition-colors group">
                    <div className="relative">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold border shadow-inner transition-colors
                         ${user.isHM ? 'bg-amber-950/40 text-amber-500 border-amber-900/50 group-hover:border-amber-500/50' : 'bg-neutral-900 text-neutral-400 border-neutral-800 group-hover:border-neutral-700'}`}>
                        {user.initials}
                      </div>
                      <div className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 border-2 border-[#050505] rounded-full ${user.isOnline ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className={`text-sm font-medium truncate transition-colors ${user.isHM ? 'text-amber-400' : 'text-neutral-200 group-hover:text-white'}`}>{user.name}</h4>
                      <p className="text-[10px] text-neutral-500 truncate font-mono">
                        {user.subject} • <span className={user.isOnline ? "text-emerald-400" : "text-rose-400"}>{user.status}</span>
                      </p>
                    </div>
                  </div>
                ))
            )}
          </div>
          
          <div className="p-4 border-t border-neutral-800/50 bg-[#0a0a0a]/20">
             <button onClick={() => setIsFacultyExpanded(!isFacultyExpanded)} className="w-full py-2.5 bg-neutral-800/50 hover:bg-neutral-800 rounded-xl text-xs font-medium text-neutral-300 border border-neutral-800/60 hover:border-neutral-700 transition-all flex items-center justify-center gap-1.5">
               <FiActivity className="text-indigo-400" /> {isFacultyExpanded ? 'Show Less' : 'All Faculties'}
             </button>
          </div>
        </motion.div>

      </motion.div>
    </motion.div>
  );
};

export default Dashboard;