import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { 
  FiSearch, FiPhone, FiCheckSquare, FiAlertTriangle, FiX, FiUser, FiCalendar, FiArrowLeft, FiTrendingUp, FiFileText, FiBookOpen, FiCpu, FiBell
} from 'react-icons/fi';
import SendNotificationModal from '../../components/shared/SendNotificationModal';

// --- EXPLY AI CONFIGURATION ---
const GROQ_API_KEY = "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";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const generateStudentDiagnostic = async (studentName, dataMatrix) => {
  const systemInstructionText = `
You are 'Exply AI', an elite educational intelligence analytics engine.
Your purpose is to synthesize a student's diverse educational data vectors into a holistic, highly impressive 3-4 sentence executive overview for the School Principal.
Focus areas: Core academic capability, knowledge strengths, attendance trends, behavior commendations/flags, and concrete areas for future performance elevation.
Tone: Definitive, highly professional, analytical, objective, and deeply insightful.
Rules:
1. Address the student specifically by name (${studentName}).
2. Do NOT use markdown syntax (no bold text, no bullet points, no asterisks, no hashes). Output plain text only.
3. Keep the briefing highly impactful and strictly under 70 words.
  `;

  const userPrompt = `Current Local Time: ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
Synthesize the live metric envelope for student ${studentName}:
  ${JSON.stringify(dataMatrix, null, 2)}`;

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
        temperature: 0.5,
        max_tokens: 200
      })
    });

    if (!res.ok) throw new Error(`Exply AI Failure: ${res.status}`);
    const responseData = await res.json();
    return responseData?.choices?.[0]?.message?.content || "Ecosystem parameter tracing nominal. Core development benchmarks tracking as anticipated.";
  } catch (error) {
    console.error("Exply AI Pipeline Error:", error);
    return `Holistic synthesis matrix offline. Telemetry confirms a baseline record of ${dataMatrix.totalAssessments} formal assessment matrices and ${dataMatrix.behavioralFlagsCount} behavioral observation points.`;
  }
};

// --- DATA NORMALIZATION ENGINE ---
const normalizeGender = (g) => {
    if (!g) return null;
    const lower = g.toLowerCase().trim();
    if (lower === 'boy' || lower === 'male' || lower === 'm') return 'Male';
    if (lower === 'girl' || lower === 'female' || lower === 'f') return 'Female';
    return g.charAt(0).toUpperCase() + g.slice(1);
};

const StudentsTab = () => {
  const { currentUser } = useAuth();
  
  const [students, setStudents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Advanced Filters
  const [selectedGrade, setSelectedGrade] = useState('All');
  const [selectedDivision, setSelectedDivision] = useState('All');
  const [selectedGender, setSelectedGender] = useState('All');
  
  // Inspection States
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [drawerTab, setDrawerTab] = useState('overview'); 
  
  // Notification Modal State
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [studentAnalytics, setStudentAnalytics] = useState({ attendance: [], remarks: [], leaves: [], academics: [] });
  const [isAnalyticsLoading, setIsAnalyticsLoading] = useState(false);
  const [showAllRemarks, setShowAllRemarks] = useState(false);

  // Exply AI Typewriter State & Ref
  const [displayedNarrative, setDisplayedNarrative] = useState("");
  const typewriterIntervalRef = useRef(null);

  useEffect(() => {
    if (currentUser?.school_id) {
      fetchData();
    }
    // Cleanup interval on unmount
    return () => {
        if (typewriterIntervalRef.current) clearInterval(typewriterIntervalRef.current);
    };
  }, [currentUser]);

  const fetchData = async () => {
    setIsLoading(true);
    
    const { data: studentsData } = await supabase
      .from('students')
      .select('*, classes(class_name)')
      .eq('school_id', currentUser.school_id)
      .order('full_name', { ascending: true });

    const { data: parentsData } = await supabase
      .from('parents')
      .select('*')
      .eq('school_id', currentUser.school_id);

    if (studentsData && parentsData) {
        const mappedStudents = studentsData.map(student => {
            const parentRecord = parentsData.find(p => String(p.student_id) === String(student.id) || String(p.id) === String(student.parent_id));
            return { 
                ...student, 
                parentObj: parentRecord || null,
                gender: normalizeGender(student.gender) 
            };
        });
        setStudents(mappedStudents);
    }
    setIsLoading(false);
  };

  const triggerTypewriter = (text) => {
      if (typewriterIntervalRef.current) clearInterval(typewriterIntervalRef.current);
      let currentText = "";
      let currentIndex = 0;
      setDisplayedNarrative(""); 
      
      typewriterIntervalRef.current = setInterval(() => {
          if (currentIndex < text.length) {
              currentText += text[currentIndex];
              setDisplayedNarrative(currentText);
              currentIndex++;
          } else {
              clearInterval(typewriterIntervalRef.current);
          }
      }, 15); // Adjust typing speed here
  };

  const closeDrawer = () => {
      setSelectedStudent(null);
      if (typewriterIntervalRef.current) clearInterval(typewriterIntervalRef.current);
  };

  const inspectStudent = async (student) => {
      setSelectedStudent(student);
      setDrawerTab('overview');
      setShowAllRemarks(false);
      setIsAnalyticsLoading(true);
      setDisplayedNarrative("Exply AI is evaluating holistic student parameters and assembling telemetry...");
      
      try {
          const now = new Date();
          const currentMonth = now.getMonth();
          const currentYear = now.getFullYear();
          const firstDayOfMonth = new Date(currentYear, currentMonth, 1).toISOString().split('T')[0];
          const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0).toISOString().split('T')[0];

          const [attRes, remRes, leavesRes, academicsRes] = await Promise.all([
              supabase.from('daily_attendance').select('*').eq('student_id', student.id).gte('date', firstDayOfMonth).lte('date', lastDayOfMonth).order('date', { ascending: false }),
              supabase.from('student_remarks').select('*, teachers(full_name)').eq('student_id', student.id).order('created_at', { ascending: false }),
              supabase.from('leave_requests').select('*').eq('student_id', student.id).gte('start_date', firstDayOfMonth).order('created_at', { ascending: false }),
              supabase.from('academic_records').select('*, teachers(full_name)').eq('student_id', student.id).order('created_at', { ascending: false })
          ]);

          const att = attRes.data || [];
          const rem = remRes.data || [];
          const leaves = leavesRes.data || [];
          const academics = academicsRes.data || [];

          // Precompute raw stats for the AI background worker
          let totalEarned = 0; let totalPossible = 0;
          academics.forEach(rec => {
              const obtained = rec.score_obtained ?? rec.marks_obtained ?? rec.score ?? 0;
              const maximum = rec.total_score ?? rec.max_marks ?? 100;
              totalEarned += Number(obtained);
              totalPossible += Number(maximum);
          });
          const aggregateAccuracy = totalPossible > 0 ? Math.round((totalEarned / totalPossible) * 100) : 0;

          const totalMonthDays = att.length;
          const totalAbsences = att.filter(a => a.status === 'Absent').length;
          const monthlyAttendancePercent = totalMonthDays > 0 ? Math.round(((totalMonthDays - totalAbsences) / totalMonthDays) * 100) : 100;

          setStudentAnalytics({ 
              attendance: att, 
              remarks: rem,
              leaves: leaves,
              academics: academics
          });
          setIsAnalyticsLoading(false);

          // Trigger asynchronous background intelligence pipeline
          const diagnosticInput = {
              academicAccuracyStrength: aggregateAccuracy + "%",
              totalAssessments: academics.length,
              recentAssessments: academics.slice(0, 3).map(a => `${a.title}: ${a.score_obtained}/${a.total_score}`),
              monthlyAttendancePercent: monthlyAttendancePercent + "%",
              totalAbsencesThisMonth: totalAbsences,
              behavioralFlagsCount: rem.length,
              recentRemarks: rem.slice(0, 3).map(r => `[${r.sentiment}] ${r.category}: ${r.remark_text}`)
          };

          generateStudentDiagnostic(student.full_name, diagnosticInput).then(aiBriefing => {
              triggerTypewriter(aiBriefing);
          });

      } catch (err) {
          console.error(err);
          setIsAnalyticsLoading(false);
          triggerTypewriter("Error processing student telemetry. Core databases temporarily unreachable.");
      }
  };

  // --- FILTER EXTRACTION ---
  const availableGrades = new Set();
  const availableDivisions = new Set();
  const availableGenders = new Set();
  
  students.forEach(s => {
      const rawName = (s.classes?.class_name || "").replace(/class/i, '').trim(); 
      const gMatch = rawName.match(/(\d+)/);
      const dMatch = rawName.replace(/\d+/g, '').trim();

      if (gMatch) availableGrades.add(gMatch[0]);
      if (dMatch) availableDivisions.add(dMatch);
      if (s.gender) availableGenders.add(s.gender);
  });

  // --- FILTER & SEARCH ENGINE ---
  const filteredStudents = students.filter(s => {
      const rawName = (s.classes?.class_name || "").replace(/class/i, '').trim();
      const gMatch = rawName.match(/(\d+)/);
      const grade = gMatch ? gMatch[0] : "";
      const div = rawName.replace(/\d+/g, '').trim();

      const gradeMatch = selectedGrade === 'All' || grade === selectedGrade;
      const divMatch = selectedDivision === 'All' || div === selectedDivision;
      const genderMatch = selectedGender === 'All' || s.gender === selectedGender;
      
      const q = searchQuery.toLowerCase();
      const parentNameStr = (s.parentObj?.parent_names || "").toLowerCase();
      const parentPhoneStr = (s.parentObj?.contact_number || "").toLowerCase();
      
      const textMatch = !q || (
          (s.full_name || "").toLowerCase().includes(q) ||
          (s.admission_number || "").toLowerCase().includes(q) ||
          (s.classes?.class_name || "").toLowerCase().includes(q) ||
          parentNameStr.includes(q) || parentPhoneStr.includes(q)
      );

      return gradeMatch && divMatch && genderMatch && textMatch;
  });

  // --- CALENDAR ENGINE ---
  const renderAttendanceCalendar = () => {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth();
      const todayDate = now.getDate();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const firstDay = new Date(year, month, 1).getDay();

      const days = [];
      for (let i = 0; i < firstDay; i++) days.push(null);
      for (let i = 1; i <= daysInMonth; i++) days.push(i);

      return (
          <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-6 shadow-xl">
              <h3 className="text-sm font-medium text-white mb-6 text-center">{now.toLocaleString('default', { month: 'long', year: 'numeric' })} Tracker</h3>
              
              <div className="grid grid-cols-7 gap-2 mb-2 text-center text-[10px] font-bold text-neutral-500 uppercase">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <div key={d}>{d}</div>)}
              </div>
              
              <div className="grid grid-cols-7 gap-2">
                  {days.map((day, idx) => {
                      if (!day) return <div key={idx} className="h-10"></div>;
                      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                      
                      let bgClass = "bg-neutral-900 border-neutral-800 text-neutral-500";
                      
                      if (day <= todayDate) {
                          const isSunday = new Date(year, month, day).getDay() === 0;
                          if (isSunday) {
                              bgClass = "bg-[#050505] border-neutral-800 text-neutral-700 opacity-50";
                          } else {
                              const leave = studentAnalytics.leaves.find(l => {
                                  const start = new Date(l.start_date).getTime();
                                  const end = new Date(l.end_date).getTime();
                                  const current = new Date(dateStr).getTime();
                                  return current >= start && current <= end && l.status === 'Approved';
                              });

                              if (leave) {
                                  bgClass = "bg-indigo-950/40 border-indigo-900/50 text-indigo-400 shadow-inner";
                              } else {
                                  const log = studentAnalytics.attendance.find(l => l.date === dateStr);
                                  if (log) {
                                      if (log.status === 'Present') bgClass = "bg-emerald-950/40 border-emerald-900/50 text-emerald-400";
                                      else if (log.status === 'Late') bgClass = "bg-yellow-950/40 border-yellow-900/50 text-yellow-400";
                                      else if (log.status === 'Absent') bgClass = "bg-rose-950/40 border-rose-900/50 text-rose-400";
                                  }
                              }
                          }
                      }
                      
                      return (
                          <div key={idx} className={`h-10 rounded-lg border flex items-center justify-center text-xs font-mono transition-colors ${bgClass}`}>
                              {day}
                          </div>
                      );
                  })}
              </div>
              
              <div className="flex flex-wrap justify-center gap-4 mt-8 text-[10px] text-neutral-400 font-medium">
                  <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Present</div>
                  <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Absent</div>
                  <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-yellow-500"></span> Late</div>
                  <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span> On Leave</div>
              </div>
          </div>
      );
  };

  if (isLoading) return <div className="text-neutral-500 font-mono animate-pulse p-12 text-center">Syncing student database...</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 font-sans relative">
      
      {/* HEADER & SEARCH */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl overflow-hidden shadow-2xl">
        <div className="p-6 border-b border-neutral-800 bg-neutral-900/10 space-y-4">
          
          {/* TITLE & DYNAMIC COUNTER */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-lg font-medium text-white flex items-center gap-3">
                  Student Registry
                  <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs px-3 py-1 rounded-full font-mono tracking-wide shadow-[0_0_10px_rgba(16,185,129,0.15)]">
                      Total: {filteredStudents.length}
                  </span>
              </h3>
          </div>
          
          <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-[2]">
                  <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-600 w-4 h-4" />
                  <input 
                    type="text" 
                    placeholder="Search globally by student name, class, admission ID, or parent contact..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl pl-11 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 placeholder:text-neutral-600 transition-colors"
                  />
              </div>
              <div className="flex-1 flex gap-2">
                  <select value={selectedGrade} onChange={e => setSelectedGrade(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500">
                      <option value="All">All Grades</option>
                      {[...availableGrades].sort((a,b) => Number(a)-Number(b)).map(g => <option key={g} value={g}>Grade {g}</option>)}
                  </select>
                  <select value={selectedDivision} onChange={e => setSelectedDivision(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500">
                      <option value="All">All Divs</option>
                      {[...availableDivisions].sort().map(d => <option key={d} value={d}>Div {d}</option>)}
                  </select>
                  <select value={selectedGender} onChange={e => setSelectedGender(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500">
                      <option value="All">Gender</option>
                      {[...availableGenders].sort().map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
              </div>
          </div>
        </div>

        {/* LIST */}
        {filteredStudents.length === 0 ? (
          <div className="p-16 text-center text-neutral-500 italic font-light">No students match your query.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-neutral-900/30 text-[10px] uppercase tracking-wider text-neutral-500 border-b border-neutral-800">
                  <th className="px-6 py-4 font-semibold">Student Profile</th>
                  <th className="px-6 py-4 font-semibold">Academic Class</th>
                  <th className="px-6 py-4 font-semibold">Parent & Contact</th>
                  <th className="px-6 py-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-900/30">
                {filteredStudents.map((student) => {
                  const parentName = student.parentObj?.parent_names || 'Not Linked';
                  const parentPhone = student.parentObj?.contact_number || 'N/A';
                  return (
                  <tr key={student.id} className="hover:bg-neutral-900/20 transition-colors group">
                    <td className="px-6 py-4 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-neutral-900 flex items-center justify-center text-sm font-semibold text-neutral-400 border border-neutral-800 shadow-inner">
                        {student.full_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-medium text-neutral-200 text-sm flex items-center gap-2">
                            {student.full_name} 
                            {student.gender && <span className="text-[9px] text-neutral-600 border border-neutral-800 px-1 rounded">{student.gender.charAt(0)}</span>}
                        </div>
                        <div className="text-[10px] text-neutral-500 font-mono">Adm: {student.admission_number}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                        <span className="bg-emerald-950/20 text-emerald-400 border border-emerald-900/40 text-xs px-2.5 py-1 rounded-md">Class {student.classes?.class_name || 'N/A'}</span>
                    </td>
                    <td className="px-6 py-4">
                        <div className="text-xs text-neutral-300 font-medium mb-1">{parentName}</div>
                        {parentPhone !== 'N/A' && <div className="text-[10px] text-neutral-500 flex items-center gap-1.5 font-mono"><FiPhone/> {parentPhone}</div>}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => inspectStudent(student)} className="bg-neutral-900 border border-neutral-800 hover:border-emerald-500/50 text-neutral-400 hover:text-white px-4 py-2 rounded-xl text-xs font-medium transition-all">Inspect Profile</button>
                    </td>
                  </tr>
                )})}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* --- INSPECTION DRAWER --- */}
      <AnimatePresence>
        {selectedStudent && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
            <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 300, damping: 32 }} className="w-full max-w-lg bg-[#0a0a0a] border-l border-neutral-800 h-full shadow-2xl flex flex-col">
              
              <div className="p-6 border-b border-neutral-800 flex justify-between items-start bg-emerald-950/10 shrink-0">
                <div className="flex gap-4 items-center">
                  <div className="w-12 h-12 rounded-full bg-emerald-950/50 flex items-center justify-center text-lg font-medium text-emerald-400 border border-emerald-900/50 shadow-inner">{selectedStudent.full_name.charAt(0).toUpperCase()}</div>
                  <div>
                      <h2 className="text-lg font-medium text-white">{selectedStudent.full_name}</h2>
                      <p className="text-xs text-neutral-500 font-mono mt-0.5">Class {selectedStudent.classes?.class_name || 'N/A'} • {selectedStudent.admission_number}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setIsNotificationModalOpen(true)} className="text-indigo-400 hover:text-white hover:bg-indigo-600/50 bg-neutral-900 border border-neutral-800 p-2 rounded-full shadow-md transition-colors" title="Send Notification to Student/Parent">
                        <FiBell />
                    </button>
                    <button onClick={closeDrawer} className="text-neutral-500 hover:text-white bg-neutral-900 border border-neutral-800 p-2 rounded-full shadow-md"><FiX /></button>
                </div>
              </div>

              {isAnalyticsLoading ? (
                  <div className="flex-1 flex items-center justify-center text-neutral-500 text-xs font-mono animate-pulse">Assembling student matrix...</div>
              ) : (
                  <div className="flex-1 overflow-y-auto p-6 bg-[#050505] relative">
                      
                      {/* Nav Menu */}
                      <div className="grid grid-cols-3 gap-2 mb-6">
                          <button onClick={() => setDrawerTab('overview')} className={`text-[10px] font-bold uppercase tracking-wider py-2 rounded-lg border transition-all ${drawerTab === 'overview' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-neutral-900 text-neutral-500 border-neutral-800 hover:text-white'}`}>Overview</button>
                          <button onClick={() => setDrawerTab('attendance')} className={`text-[10px] font-bold uppercase tracking-wider py-2 rounded-lg border transition-all ${drawerTab === 'attendance' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-neutral-900 text-neutral-500 border-neutral-800 hover:text-white'}`}>Attendance</button>
                          <button onClick={() => setDrawerTab('academics')} className={`text-[10px] font-bold uppercase tracking-wider py-2 rounded-lg border transition-all ${drawerTab === 'academics' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-neutral-900 text-neutral-500 border-neutral-800 hover:text-white'}`}>Academics</button>
                      </div>

                      <AnimatePresence mode="wait">
                          {/* TAB 1: OVERVIEW */}
                          {drawerTab === 'overview' && (
                          <motion.div key="overview" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="space-y-6">
                              
                              {/* Exply AI Diagnostic Box */}
                              <div className="bg-gradient-to-r from-indigo-950/20 to-black border border-indigo-900/30 rounded-2xl p-5 relative overflow-hidden shadow-lg">
                                  <div className="absolute right-0 top-0 p-4 opacity-10"><FiCpu size={40} className="text-indigo-400" /></div>
                                  <h4 className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                      <FiCpu /> Exply AI Diagnostic
                                      {displayedNarrative.includes("evaluating holistic") && (
                                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse ml-1" />
                                      )}
                                  </h4>
                                  <p className={`text-xs leading-relaxed font-light ${displayedNarrative.includes("evaluating holistic") ? "text-indigo-300 animate-pulse" : "text-neutral-200"}`}>
                                      {displayedNarrative}
                                      {!displayedNarrative.includes("evaluating holistic") && displayedNarrative.length > 0 && <span className="inline-block w-1 h-3 ml-0.5 bg-indigo-400 animate-pulse align-middle" />}
                                  </p>
                              </div>

                              {/* Parent Contact */}
                              <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-xl">
                                  <h4 className="text-xs font-medium text-neutral-400 uppercase tracking-widest flex items-center gap-2"><FiUser className="text-indigo-400"/> Linked Guardian</h4>
                                  <div className="bg-neutral-950 border border-neutral-800 rounded-lg p-3 space-y-2 shadow-inner">
                                      <div className="flex justify-between items-center"><span className="text-[10px] text-neutral-500 uppercase">Name</span><span className="text-xs text-white">{selectedStudent.parentObj?.parent_names || 'N/A'}</span></div>
                                      <div className="flex justify-between items-center"><span className="text-[10px] text-neutral-500 uppercase">Contact</span><span className="text-xs text-indigo-400 font-mono">{selectedStudent.parentObj?.contact_number || 'N/A'}</span></div>
                                  </div>
                              </div>

                              {/* Behavioral Remarks */}
                              <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-xl">
                                  <h4 className="text-xs font-medium text-neutral-400 uppercase tracking-widest flex items-center gap-2"><FiAlertTriangle className="text-rose-400"/> Behavioral Flags</h4>
                                  {studentAnalytics.remarks.length === 0 ? (
                                      <p className="text-xs text-neutral-600 italic">No behavioral remarks found.</p>
                                  ) : (
                                      <div className="space-y-3">
                                          {(showAllRemarks ? studentAnalytics.remarks : studentAnalytics.remarks.slice(0, 3)).map(rem => (
                                              <div key={rem.id} className={`p-4 rounded-xl border shadow-sm ${rem.sentiment === 'Negative' ? 'bg-rose-950/10 border-rose-900/30' : 'bg-blue-950/10 border-blue-900/30'}`}>
                                                  <div className="flex justify-between items-start mb-2">
                                                      <span className={`text-[10px] font-bold uppercase tracking-widest ${rem.sentiment === 'Negative' ? 'text-rose-400' : 'text-blue-400'}`}>{rem.category}</span>
                                                      <span className="text-[9px] text-neutral-500 font-mono">{new Date(rem.created_at).toLocaleDateString('en-US', {month: 'short', day: 'numeric'})}</span>
                                                  </div>
                                                  <p className="text-xs text-neutral-300 leading-relaxed font-light italic">"{rem.remark_text}"</p>
                                                  <div className="mt-3 text-[10px] text-neutral-500 text-right">- Reported by {rem.teachers?.full_name || 'Faculty'}</div>
                                              </div>
                                          ))}
                                          
                                          {studentAnalytics.remarks.length > 3 && (
                                              <button onClick={() => setShowAllRemarks(!showAllRemarks)} className="w-full py-2 text-xs font-medium text-neutral-400 hover:text-white transition-colors bg-neutral-900 rounded-lg border border-neutral-800 shadow-sm">
                                                  {showAllRemarks ? 'Show Less' : `Show ${studentAnalytics.remarks.length - 3} More`}
                                              </button>
                                          )}
                                      </div>
                                  )}
                              </div>
                          </motion.div>
                          )}

                          {/* TAB 2: ATTENDANCE */}
                          {drawerTab === 'attendance' && (
                          <motion.div key="attendance" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="space-y-6">
                              {renderAttendanceCalendar()}

                              {studentAnalytics.leaves.length > 0 && (
                                  <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-xl">
                                      <h4 className="text-xs font-medium text-neutral-400 uppercase tracking-widest flex items-center gap-2"><FiFileText className="text-indigo-400"/> Current Month Leaves</h4>
                                      <div className="space-y-2">
                                          {studentAnalytics.leaves.map(l => (
                                              <div key={l.id} className="bg-neutral-950 border border-neutral-800 p-3 rounded-lg flex justify-between items-center shadow-inner">
                                                  <div>
                                                      <div className="text-xs text-white mb-1">"{l.reason}"</div>
                                                      <div className="text-[9px] text-neutral-500 font-mono">{l.start_date} to {l.end_date}</div>
                                                  </div>
                                                  <span className={`text-[8px] tracking-widest uppercase font-bold px-2 py-0.5 rounded border ${l.status === 'Approved' ? 'text-emerald-400 border-emerald-900/40 bg-emerald-500/10' : 'text-amber-400 border-amber-900/40 bg-amber-500/10'}`}>{l.status}</span>
                                              </div>
                                          ))}
                                      </div>
                                  </div>
                              )}
                          </motion.div>
                          )}

                          {/* TAB 3: ACADEMICS */}
                          {drawerTab === 'academics' && (
                          <motion.div key="academics" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="space-y-6">
                              <h4 className="text-xs font-medium text-neutral-400 uppercase tracking-widest flex items-center gap-2 mb-2"><FiTrendingUp className="text-blue-400"/> Academic Tracking</h4>
                              
                              {studentAnalytics.academics.length === 0 ? (
                                  <div className="bg-[#0a0a0a] border border-neutral-800 border-dashed rounded-xl p-8 text-center shadow-inner">
                                      <p className="text-xs text-neutral-500 italic">No formal academic records available for the current term.</p>
                                  </div>
                              ) : (
                                  <div className="space-y-4">
                                      {studentAnalytics.academics.map(rec => {
                                          const rawObtained = rec.score_obtained ?? rec.marks_obtained ?? rec.obtained_marks ?? rec.obtained_mark ?? rec.mark_obtained ?? rec.score ?? rec.marks ?? rec.mark ?? 0;
                                          const rawMax = rec.total_score ?? rec.max_marks ?? rec.maximum_marks ?? rec.total_marks ?? rec.total_mark ?? rec.total ?? 100;
                                          
                                          const marksObtained = Number(rawObtained) || 0;
                                          const maxMarks = Number(rawMax) || 100;
                                          const percentage = maxMarks > 0 ? (marksObtained / maxMarks) * 100 : 0;
                                          
                                          const type = rec.assessment_type || rec.type || rec.category || 'Assessment';
                                          const title = rec.title || rec.topic || rec.assessment_title || 'Untitled Assessment';
                                          const subject = rec.subject_name || rec.subject || 'General';
                                          const dateStr = new Date(rec.date || rec.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                                          const teacherName = rec.teachers?.full_name || 'Faculty';
                                          const remarks = rec.remarks || rec.faculty_remarks || rec.teacher_remarks || 'No remarks provided.';

                                          let colorClass = "bg-emerald-500";
                                          let textClass = "text-emerald-400";
                                          let bgClass = "bg-emerald-950/30";
                                          let borderClass = "border-emerald-900/50";

                                          if (percentage < 40) {
                                              colorClass = "bg-rose-500"; textClass = "text-rose-400"; bgClass = "bg-rose-950/30"; borderClass = "border-rose-900/50";
                                          } else if (percentage < 75) {
                                              colorClass = "bg-amber-500"; textClass = "text-amber-400"; bgClass = "bg-amber-950/30"; borderClass = "border-amber-900/50";
                                          }

                                          return (
                                              <div key={rec.id} className="bg-[#0a0a0a] border border-neutral-800 rounded-xl overflow-hidden shadow-lg">
                                                  <div className="p-5">
                                                      <div className="flex justify-between items-start mb-3">
                                                          <span className={`text-[10px] font-bold uppercase tracking-widest ${textClass}`}>
                                                              {type}
                                                          </span>
                                                          <div className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-bold border flex items-center gap-1 ${textClass} ${bgClass} ${borderClass}`}>
                                                              {marksObtained} <span className="text-neutral-500 font-normal">/ {maxMarks}</span>
                                                          </div>
                                                      </div>
                                                      
                                                      <h5 className="text-sm font-medium text-white mb-1.5">{title}</h5>
                                                      <div className="text-[10px] text-neutral-500 font-mono mb-4 flex items-center gap-1.5">
                                                          <FiBookOpen className="w-3 h-3 text-neutral-600" /> {subject} <span className="text-neutral-700">•</span> {dateStr}
                                                      </div>

                                                      <div className="w-full bg-neutral-900 h-1.5 rounded-full overflow-hidden mb-4 shadow-inner">
                                                          <motion.div 
                                                              initial={{ width: 0 }} 
                                                              animate={{ width: `${percentage}%` }} 
                                                              transition={{ duration: 1, ease: "easeOut" }}
                                                              className={`h-full ${colorClass}`}
                                                          />
                                                      </div>

                                                      <div className="bg-[#050505] border border-neutral-800/60 rounded-xl p-3.5 flex gap-3 items-start mt-2 shadow-inner">
                                                          <div className="w-8 h-8 rounded-full bg-neutral-900 border border-neutral-800 flex items-center justify-center text-xs font-bold text-neutral-400 shrink-0 shadow-inner">
                                                              {teacherName.charAt(0).toUpperCase()}
                                                          </div>
                                                          <div className="pt-0.5">
                                                              <div className="text-[9px] uppercase tracking-widest text-neutral-600 font-bold mb-1">Faculty Remarks</div>
                                                              <p className="text-xs text-neutral-300 italic font-light leading-relaxed">"{remarks}"</p>
                                                          </div>
                                                      </div>
                                                  </div>
                                              </div>
                                          );
                                      })}
                                  </div>
                              )}
                          </motion.div>
                          )}
                      </AnimatePresence>

                  </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Send Notification Modal */}
      {selectedStudent && (
        <SendNotificationModal 
            isOpen={isNotificationModalOpen}
            onClose={() => setIsNotificationModalOpen(false)}
            targetClassId={selectedStudent.class_id}
            targetUserId={selectedStudent.id}
            contextName={`${selectedStudent.full_name} (${selectedStudent.classes?.class_name || 'N/A'})`}
        />
      )}
    </div>
  );
};

export default StudentsTab;