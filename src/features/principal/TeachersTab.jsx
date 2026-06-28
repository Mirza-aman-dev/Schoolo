import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { 
  FiUser, FiSearch, FiEdit3, FiPhone, FiMail, 
  FiClock, FiTrendingUp, FiActivity, FiCpu, 
  FiX, FiCalendar, FiBriefcase, FiFileText, FiCheckSquare,
  FiArrowLeft, FiBookOpen, FiLayers, FiFilter
} from 'react-icons/fi';

// --- EXPLY AI CONFIGURATION ---
const GROQ_API_KEY = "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";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const generateTeacherDiagnostic = async (teacherName, metrics) => {
  const systemInstructionText = `
You are 'Exply AI', an advanced executive diagnostic engine.
Your task is to analyze the provided operational data for a teacher (${teacherName}) and generate a concise 3-4 sentence performance diagnostic.
Highlight their capabilities, strengths, and any potential weak points based strictly on their module logs, lesson plans, and leave data.
Tone: Highly professional, analytical, objective, and executive.
Rules:
1. Do not use markdown formatting (no asterisks or bolding).
2. Output plain conversational text only.
3. Keep it strictly under 60 words.
  `;

  const userPrompt = `Current Local Time: ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
Here is the raw operational data for ${teacherName}:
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
        temperature: 0.5,
        max_tokens: 150
      })
    });

    if (!res.ok) throw new Error(`Engine Failure: ${res.status}`);

    const data = await res.json();
    return data?.choices?.[0]?.message?.content || "Diagnostic data nominal. Awaiting further operational input.";
  } catch (error) {
    console.error("Exply Synthesis Pipeline Rejection:", error);
    return `Ecosystem diagnostic engine offline. Standard telemetry indicates ${metrics.modulesPrepared} modules prepared and ${metrics.approvedLessonPlans} lessons approved.`;
  }
};

const generateSecurePassword = () => {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$";
  return Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
};

const TeachersTab = () => {
  const { currentUser } = useAuth();
  
  const [hmData, setHmData] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditHMOpen, setIsEditHMOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Advanced Inspection States
  const [selectedTeacher, setSelectedTrackerTeacher] = useState(null);
  const [isAnalyticsLoading, setIsAnalyticsLoading] = useState(false);
  const [drawerTab, setDrawerTab] = useState('overview'); 
  
  const [teacherAnalytics, setTeacherAnalytics] = useState({ 
      currentMonthLeaves: [], 
      moduleLogs: [], 
      lessonPlans: [],
      narrative: "" 
  });

  // Module Sheet Filtering States
  const [moduleSearch, setModuleSearch] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('All');
  const [selectedDivision, setSelectedDivision] = useState('All');
  const [moduleSort, setModuleSort] = useState('desc');

  const [formData, setFormData] = useState({ full_name: '', phone_number: '', dob: '' });
  const [newCredentials, setNewCredentials] = useState(null);

  useEffect(() => {
    if (currentUser?.school_id) {
      fetchFacultyData();
    }
  }, [currentUser]);

  const fetchFacultyData = async () => {
    setIsLoading(true);
    const { data: hm } = await supabase.from('head_masters').select('*').eq('school_id', currentUser.school_id).maybeSingle();
    setHmData(hm);

    const { data: staff } = await supabase.from('teachers').select('*').eq('school_id', currentUser.school_id).order('created_at', { ascending: false });
    if (staff) setTeachers(staff);
    setIsLoading(false);
  };

  const handleInputChange = (e) => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));

  // --- LEADERSHIP MUTATION LOGIC ---
  const handleCreateHM = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const generatedUsername = `hm.${currentUser.school_id.toLowerCase()}@schoolo.com`;
    const generatedPassword = generateSecurePassword();

    const { data, error } = await supabase.from('head_masters').insert([{
        school_id: currentUser.school_id, full_name: formData.full_name, phone_number: formData.phone_number,
        dob: formData.dob, username: generatedUsername, access_password: generatedPassword
    }]).select();

    if (error) {
      alert(`Failed to appoint HM: ${error.message}`);
    } else {
      setHmData(data[0]);
      setNewCredentials({ name: formData.full_name, username: generatedUsername, password: generatedPassword });
      setIsModalOpen(false);
      setFormData({ full_name: '', phone_number: '', dob: '' });
    }
    setIsSubmitting(false);
  };

  const handleUpdateHM = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const { data, error } = await supabase.from('head_masters').update({
        full_name: formData.full_name, phone_number: formData.phone_number, dob: formData.dob
    }).eq('id', hmData.id).select();

    if (error) {
      alert(`Failed to update leadership metrics: ${error.message}`);
    } else {
      setHmData(data[0]);
      setIsEditHMOpen(false);
      setFormData({ full_name: '', phone_number: '', dob: '' });
    }
    setIsSubmitting(false);
  };

  const openHMEdit = () => {
    setFormData({ full_name: hmData.full_name, phone_number: hmData.phone_number, dob: hmData.dob || '' });
    setIsEditHMOpen(true);
  };

  // --- DEEP REAL-TIME 360° TEACHER INSPECTOR & EXPLY AI ---
  const inspectTeacher = async (teacher) => {
    setSelectedTrackerTeacher(teacher);
    setDrawerTab('overview');
    
    // Reset filters
    setModuleSearch('');
    setSelectedGrade('All');
    setSelectedDivision('All');
    setModuleSort('desc');

    setIsAnalyticsLoading(true);

    try {
      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();

      const safeFetch = async (tables, column, id, selectQuery = '*', order = null) => {
          for (let table of tables) {
              let query = supabase.from(table).select(selectQuery).eq(column, id);
              if (order) query = query.order(order.col, { ascending: order.asc });
              const { data, error } = await query;
              if (!error && data) return data;
          }
          return [];
      };

      // 1. Fetch Leaves
      const allLeaves = await safeFetch(['teacher_leaves', 'staff_leaves', 'leave_requests'], 'teacher_id', teacher.id, '*', { col: 'created_at', asc: false });
      const currentMonthLeaves = allLeaves.filter(l => {
          if (!l.leave_date) return false;
          const lDate = new Date(l.leave_date);
          return lDate.getMonth() === currentMonth && lDate.getFullYear() === currentYear;
      });

      // 2. Fetch Module Preparation Logs
      const { data: moduleLogs } = await supabase
          .from('class_period_logs')
          .select('*, classes(class_name)')
          .eq('teacher_id', teacher.id)
          .order('log_date', { ascending: false })
          .order('period_number', { ascending: true });

      // 3. Fetch Approved Lesson Plans
      const lessonPlans = await safeFetch(['lesson_plans'], 'teacher_id', teacher.id, '*', { col: 'created_at', asc: false });
      const approvedLessons = lessonPlans.filter(lp => lp.status === 'Approved' || lp.is_approved === true);

      // Set initial UI state immediately so user isn't kept waiting
      setTeacherAnalytics({
        currentMonthLeaves: currentMonthLeaves,
        moduleLogs: moduleLogs || [],
        lessonPlans: approvedLessons || [],
        narrative: "Exply AI is analyzing academic footprints and computing performance vectors..."
      });
      setIsAnalyticsLoading(false);

      // 4. Trigger Exply AI in Background
      const aiMetricsPayload = {
          modulesPreparedTotal: moduleLogs ? moduleLogs.length : 0,
          recentTopicsTaught: moduleLogs ? moduleLogs.slice(0, 3).map(m => m.topic_taught) : [],
          approvedLessonPlansCount: approvedLessons ? approvedLessons.length : 0,
          leavesTakenThisMonth: currentMonthLeaves ? currentMonthLeaves.length : 0,
          leaveReasons: currentMonthLeaves ? currentMonthLeaves.map(l => l.reason) : []
      };

      generateTeacherDiagnostic(teacher.full_name, aiMetricsPayload).then(aiText => {
          setTeacherAnalytics(prev => ({ ...prev, narrative: aiText }));
      });

    } catch (err) {
      console.error("Analytical extraction failure: ", err);
      setIsAnalyticsLoading(false);
    }
  };

  const copyToClipboard = (text) => { navigator.clipboard.writeText(text); alert("Copied to clipboard"); };

  const filteredTeachers = teachers.filter(t => {
    const query = searchQuery.toLowerCase();
    return (t.full_name?.toLowerCase().includes(query) || t.subject?.toLowerCase().includes(query) || t.employee_id?.toLowerCase().includes(query) || t.email?.toLowerCase().includes(query));
  });

  // --- ATTENDANCE CALENDAR ENGINE ---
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
              <h3 className="text-sm font-medium text-white mb-6 text-center">{now.toLocaleString('default', { month: 'long', year: 'numeric' })} Attendance Registry</h3>
              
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
                              const leave = teacherAnalytics.currentMonthLeaves.find(l => l.leave_date === dateStr);
                              if (leave && (leave.status === 'Approved' || leave.status === 'Pending')) {
                                  if (leave.leave_type === 'Half Day') bgClass = "bg-yellow-950/40 border-yellow-900/50 text-yellow-500 shadow-inner";
                                  else bgClass = "bg-rose-950/40 border-rose-900/50 text-rose-500 shadow-inner";
                              } else {
                                  bgClass = "bg-emerald-950/40 border-emerald-900/50 text-emerald-400 shadow-inner";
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
              
              <div className="flex justify-center gap-6 mt-8 text-[10px] text-neutral-400 font-medium">
                  <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></span> Present</div>
                  <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]"></span> Absent</div>
                  <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.5)]"></span> Half Day / Late</div>
              </div>
          </div>
      );
  };

  // --- MODULE SHEET FILTER ENGINE ---
  const renderModuleSheet = () => {
      const availableGrades = new Set();
      const availableDivisions = new Set();
      
      teacherAnalytics.moduleLogs.forEach(log => {
          const cn = log.classes?.class_name || "";
          const gMatch = cn.match(/(\d+)/);
          const dMatch = cn.replace(/\d+/g, '').trim();
          
          if (gMatch) availableGrades.add(gMatch[0]);
          else if (cn) availableGrades.add(cn); 
          
          if (dMatch) availableDivisions.add(dMatch);
      });

      let filteredModules = teacherAnalytics.moduleLogs.filter(log => {
          const cn = log.classes?.class_name || "";
          
          if (selectedGrade !== 'All') {
              const gMatch = cn.match(/(\d+)/);
              const g = gMatch ? gMatch[0] : cn;
              if (g !== selectedGrade) return false;
          }
          
          if (selectedDivision !== 'All') {
              const dMatch = cn.replace(/\d+/g, '').trim();
              if (dMatch !== selectedDivision) return false;
          }

          if (moduleSearch) {
              const q = moduleSearch.toLowerCase();
              return (
                  cn.toLowerCase().includes(q) ||
                  log.topic_taught?.toLowerCase().includes(q) ||
                  log.log_date.includes(q) ||
                  log.period_number.toString().includes(q)
              );
          }
          
          return true;
      });

      filteredModules.sort((a, b) => {
          const dateA = new Date(a.log_date).getTime();
          const dateB = new Date(b.log_date).getTime();
          return moduleSort === 'desc' ? dateB - dateA : dateA - dateB;
      });

      return (
          <div className="space-y-4">
              <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row gap-3">
                      <div className="flex-1">
                          <label className="text-[10px] text-neutral-500 uppercase tracking-widest block mb-1">Select Class Grade</label>
                          <select value={selectedGrade} onChange={e => setSelectedGrade(e.target.value)} className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500">
                              <option value="All">All Grades</option>
                              {[...availableGrades].sort().map(g => <option key={g} value={g}>Grade {g}</option>)}
                          </select>
                      </div>
                      <div className="flex-1">
                          <label className="text-[10px] text-neutral-500 uppercase tracking-widest block mb-1">Select Division</label>
                          <select value={selectedDivision} onChange={e => setSelectedDivision(e.target.value)} className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500">
                              <option value="All">All Divisions</option>
                              {[...availableDivisions].sort().map(d => <option key={d} value={d}>Division {d}</option>)}
                          </select>
                      </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                      <div className="flex-[2] relative">
                          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 w-3.5 h-3.5" />
                          <input type="text" placeholder="Search by topic, date, or period..." value={moduleSearch} onChange={e => setModuleSearch(e.target.value)} className="w-full bg-neutral-900 border border-neutral-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 placeholder:text-neutral-600" />
                      </div>
                      <div className="flex-1">
                          <select value={moduleSort} onChange={e => setModuleSort(e.target.value)} className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500">
                              <option value="desc">Newest First</option>
                              <option value="asc">Oldest First</option>
                          </select>
                      </div>
                  </div>
              </div>

              <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2">
                  {filteredModules.length === 0 ? (
                      <div className="bg-[#0a0a0a] border border-neutral-800 border-dashed rounded-xl p-10 text-center text-xs text-neutral-500 italic">No module preparations match these parameters.</div>
                  ) : (
                      filteredModules.map((log, idx) => (
                          <div key={idx} className="bg-[#050505] border border-neutral-800 hover:border-indigo-900/50 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden transition-colors">
                              <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-500/50"></div>
                              <div>
                                  <div className="flex items-center gap-3 mb-1.5">
                                      <span className="text-xs font-bold text-white tracking-wide">Class {log.classes?.class_name || 'Unknown'}</span>
                                      <span className="text-[10px] font-mono text-neutral-400 bg-neutral-900 px-2 py-0.5 rounded border border-neutral-800">Period {log.period_number}</span>
                                  </div>
                                  <p className="text-xs text-indigo-300 font-light font-mono">"{log.topic_taught}"</p>
                              </div>
                              <div className="text-[10px] text-neutral-500 font-mono shrink-0 flex items-center gap-1.5 bg-neutral-900/50 px-2.5 py-1 rounded-md border border-neutral-800/50">
                                  <FiClock /> {new Date(log.log_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric'})}
                              </div>
                          </div>
                      ))
                  )}
              </div>
          </div>
      );
  };


  if (isLoading) return <div className="text-neutral-500 font-mono animate-pulse p-12 text-center">Syncing faculty database parameters...</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 font-sans relative">
      
      {/* --- CREDENTIALS HAND-OFF MODAL --- */}
      <AnimatePresence>
        {newCredentials && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm">
            <div className="bg-[#0a0a0a] border border-emerald-900/50 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden relative">
              <div className="absolute top-0 left-0 w-full h-1 bg-emerald-500"></div>
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-emerald-950/30 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-900/50"><FiCheckSquare className="w-6 h-6 text-emerald-400" /></div>
                <h2 className="text-xl font-medium text-white mb-1">HM Appointed Successfully</h2>
                <p className="text-sm text-neutral-400 mb-6">Forward these secure credentials to {newCredentials.name}.</p>
                <div className="space-y-3 mb-8">
                  <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-3 flex justify-between items-center text-left">
                    <div><span className="text-[10px] uppercase text-neutral-500 block mb-1">Username</span><span className="text-sm font-mono text-white">{newCredentials.username}</span></div>
                    <button onClick={() => copyToClipboard(newCredentials.username)} className="text-neutral-400 hover:text-white"><FiEdit3 /></button>
                  </div>
                  <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-3 flex justify-between items-center text-left">
                    <div><span className="text-[10px] uppercase text-neutral-500 block mb-1">Temporary Password</span><span className="text-sm font-mono text-emerald-400">{newCredentials.password}</span></div>
                    <button onClick={() => copyToClipboard(newCredentials.password)} className="text-neutral-400 hover:text-white"><FiEdit3 /></button>
                  </div>
                </div>
                <button onClick={() => setNewCredentials(null)} className="w-full bg-white text-black py-3 rounded-lg text-sm font-medium hover:bg-neutral-200">Done</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- HM CREATION / UPDATE MODAL --- */}
      <AnimatePresence>
        {(isModalOpen || isEditHMOpen) && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/30">
                <h2 className="text-lg font-medium text-white">{isEditHMOpen ? 'Modify Leadership Parameters' : 'Appoint Head Master'}</h2>
                <button onClick={() => { setIsModalOpen(false); setIsEditHMOpen(false); }} className="text-neutral-500 hover:text-white"><FiX /></button>
              </div>
              <form onSubmit={isEditHMOpen ? handleUpdateHM : handleCreateHM} className="p-6 space-y-5">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Full Name</label>
                  <input required name="full_name" value={formData.full_name} onChange={handleInputChange} type="text" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500" />
                </div>
                <div className="grid grid-cols-2 gap-5">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Contact Number</label>
                    <input required name="phone_number" value={formData.phone_number} onChange={handleInputChange} type="tel" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Date of Birth</label>
                    <input required name="dob" value={formData.dob} onChange={handleInputChange} type="date" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500 [color-scheme:dark]" />
                  </div>
                </div>
                <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-neutral-800">
                  <button type="button" onClick={() => { setIsModalOpen(false); setIsEditHMOpen(false); }} className="px-5 py-2 text-sm text-neutral-400">Cancel</button>
                  <button type="submit" disabled={isSubmitting} className="bg-white text-black px-6 py-2 rounded-md text-sm font-medium">{isSubmitting ? 'Syncing...' : 'Commit Mutation'}</button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- PRINCIPAL COMMAND FEED HEADERS --- */}
      {!hmData ? (
        <div className="bg-neutral-900/30 border border-dashed border-neutral-700/50 rounded-2xl p-12 text-center flex flex-col items-center justify-center min-h-[400px]">
          <FiUser className="text-neutral-600 w-12 h-12 mb-4" />
          <h2 className="text-2xl font-light text-white mb-2">Operations Halted</h2>
          <p className="text-neutral-400 max-w-md mb-8">Before e-learning faculty can be managed, you must appoint a Head Master.</p>
          <button onClick={() => setIsModalOpen(true)} className="bg-emerald-500 text-black px-8 py-3 rounded-lg text-sm font-medium shadow-[0_0_15px_rgba(16,185,129,0.3)]">Appoint Head Master</button>
        </div>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
          {/* THE HM SPOTLIGHT CARD */}
          <div className="bg-neutral-900/40 border border-neutral-800/60 rounded-3xl p-6 backdrop-blur-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 relative overflow-hidden shadow-xl">
             <div className="absolute top-0 right-0 w-64 h-full bg-gradient-to-l from-emerald-950/10 to-transparent pointer-events-none"></div>
             <div className="flex items-center gap-6 relative z-10">
                <div className="w-16 h-16 rounded-full bg-[#050505] border border-neutral-700 flex items-center justify-center text-xl font-light text-emerald-400 shadow-inner">
                  {hmData.full_name.charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <h2 className="text-xl font-medium text-white">{hmData.full_name}</h2>
                    <span className="bg-emerald-950/50 text-emerald-400 border border-emerald-900/50 px-2 py-0.5 rounded text-[9px] uppercase tracking-widest font-bold">Head Master</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-400 font-mono">
                    <span className="flex items-center gap-1.5"><FiPhone /> {hmData.phone_number}</span>
                    <span className="flex items-center gap-1.5"><FiMail /> {hmData.username}</span>
                  </div>
                </div>
             </div>
             <button onClick={openHMEdit} className="bg-neutral-900 border border-neutral-800 hover:border-neutral-700 text-neutral-200 px-4 py-2 rounded-xl text-xs font-medium transition-all shadow-md relative z-10">
               Edit Leadership
             </button>
          </div>

          {/* FACULTY DIRECTORY MATRIX */}
          <div className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl overflow-hidden shadow-2xl">
            <div className="px-6 py-5 border-b border-neutral-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-neutral-900/10">
              <div>
                <h3 className="text-base font-medium text-white">E-Learning Faculty Directory</h3>
                <p className="text-xs text-neutral-500 mt-0.5">Appraise individual teacher analytical vectors down below.</p>
              </div>
              <div className="relative w-full sm:w-72">
                  <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-600 w-4 h-4" />
                  <input type="text" placeholder="Search by name, ID, or domain..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-neutral-700 placeholder:text-neutral-600 transition-colors"/>
              </div>
            </div>

            {filteredTeachers.length === 0 ? (
              <div className="p-16 text-center text-neutral-500 italic font-light">No faculty parameters match your search criteria.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-neutral-900/30 text-[10px] uppercase tracking-wider text-neutral-500 border-b border-neutral-800">
                      <th className="px-6 py-4 font-semibold">Faculty Member</th>
                      <th className="px-6 py-4 font-semibold">Domain Subject</th>
                      <th className="px-6 py-4 font-semibold">Employee Hash ID</th>
                      <th className="px-6 py-4 font-semibold text-right">Operational Log</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-900/30">
                    {filteredTeachers.map((teacher) => (
                      <tr key={teacher.id} className="hover:bg-neutral-900/20 transition-colors group">
                        <td className="px-6 py-4 flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-neutral-900 flex items-center justify-center text-xs font-semibold text-neutral-400 border border-neutral-800 shadow-inner">{teacher.full_name.charAt(0)}</div>
                          <div>
                            <div className="font-medium text-neutral-200 text-sm">{teacher.full_name}</div>
                            <div className="text-[10px] text-neutral-500 font-mono">{teacher.email}</div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-neutral-300">
                            <span className="bg-neutral-900 px-2.5 py-1 rounded-md border border-neutral-800 text-xs text-indigo-400">{teacher.subject || 'Core Domain'}</span>
                        </td>
                        <td className="px-6 py-4 text-xs font-mono text-neutral-500">{teacher.employee_id}</td>
                        <td className="px-6 py-4 text-right">
                          <button onClick={() => inspectTeacher(teacher)} className="bg-neutral-900 border border-neutral-800 group-hover:border-neutral-600 text-neutral-400 group-hover:text-white px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all">Inspect Profile &rarr;</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* --- 360° FACULTY DEEP INSPECTION SIDE-DRAWER --- */}
      <AnimatePresence>
        {selectedTeacher && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
            <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 300, damping: 32 }} className="w-full max-w-2xl bg-[#0a0a0a] border-l border-neutral-800 h-full shadow-2xl flex flex-col">
              
              {/* Drawer Header */}
              <div className="p-6 border-b border-neutral-800 flex justify-between items-start bg-neutral-900/20 shrink-0">
                <div className="flex gap-4 items-center">
                  <div className="w-12 h-12 rounded-full bg-neutral-900 flex items-center justify-center text-lg font-medium text-white border border-neutral-800">{selectedTeacher.full_name.charAt(0)}</div>
                  <div>
                      <h2 className="text-lg font-medium text-white">{selectedTeacher.full_name}</h2>
                      <p className="text-xs text-neutral-500 font-mono mt-0.5">{selectedTeacher.subject || 'Unassigned Subject'} • {selectedTeacher.employee_id}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedTrackerTeacher(null)} className="text-neutral-500 hover:text-white bg-neutral-900 border border-neutral-800 p-2 rounded-full transition-colors"><FiX /></button>
              </div>

              {isAnalyticsLoading ? (
                  <div className="flex-1 flex items-center justify-center text-neutral-500 text-xs font-mono animate-pulse">Assembling analytical matrices...</div>
              ) : (
                  <div className="flex-1 overflow-y-auto p-6 bg-[#050505] relative">
                      
                      <AnimatePresence mode="wait">
                          
                          {/* --- TAB 1: OVERVIEW & INTELLIGENCE --- */}
                          {drawerTab === 'overview' && (
                          <motion.div key="overview" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
                              
                              {/* Action Navigation Menu */}
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                                  <button onClick={() => setDrawerTab('attendance')} className="bg-neutral-900/50 border border-neutral-800 hover:border-emerald-500/50 hover:bg-emerald-500/5 rounded-xl p-4 text-left transition-all group">
                                      <FiCalendar className="w-5 h-5 text-emerald-400 mb-2 group-hover:scale-110 transition-transform" />
                                      <h3 className="text-xs font-medium text-white">View Attendance</h3>
                                  </button>
                                  <button onClick={() => setDrawerTab('modules')} className="bg-neutral-900/50 border border-neutral-800 hover:border-indigo-500/50 hover:bg-indigo-500/5 rounded-xl p-4 text-left transition-all group">
                                      <FiLayers className="w-5 h-5 text-indigo-400 mb-2 group-hover:scale-110 transition-transform" />
                                      <h3 className="text-xs font-medium text-white">View Module Sheet</h3>
                                  </button>
                                  <button onClick={() => setDrawerTab('lessons')} className="bg-neutral-900/50 border border-neutral-800 hover:border-amber-500/50 hover:bg-amber-500/5 rounded-xl p-4 text-left transition-all group">
                                      <FiBookOpen className="w-5 h-5 text-amber-400 mb-2 group-hover:scale-110 transition-transform" />
                                      <h3 className="text-xs font-medium text-white">Lesson Planning</h3>
                                  </button>
                              </div>

                              {/* Section 1: Exply AI Diagnosis */}
                              <div className="bg-gradient-to-r from-indigo-950/20 to-black border border-indigo-900/30 rounded-2xl p-5 relative overflow-hidden">
                                  <div className="absolute right-0 top-0 p-4 opacity-10"><FiCpu size={40} className="text-indigo-400" /></div>
                                  <h4 className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                      <FiCpu /> Exply AI Diagnostic
                                      {teacherAnalytics.narrative.includes("Exply AI is analyzing") && (
                                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse ml-1" />
                                      )}
                                  </h4>
                                  <p className={`text-xs leading-relaxed font-light ${teacherAnalytics.narrative.includes("Exply AI is analyzing") ? "text-indigo-300 animate-pulse" : "text-neutral-200"}`}>
                                      {teacherAnalytics.narrative}
                                  </p>
                              </div>

                              {/* Section 2: Leave History Tracking (Current Month Only) */}
                              <div className="space-y-3">
                                  <h4 className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest flex items-center gap-1.5"><FiFileText /> Leave Application Matrix (Current Month)</h4>
                                  <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-4 max-h-[220px] overflow-y-auto space-y-2">
                                      {teacherAnalytics.currentMonthLeaves.length === 0 ? (
                                          <div className="text-center py-6 text-xs text-neutral-600 italic">No historical leaves filed for the current month.</div>
                                      ) : (
                                          teacherAnalytics.currentMonthLeaves.map((leave, idx) => (
                                              <div key={idx} className="bg-[#050505] border border-neutral-800/60 rounded-xl p-3 flex justify-between items-center">
                                                  <div>
                                                      <p className="text-xs text-neutral-200 font-medium truncate max-w-[250px]">"{leave.reason}"</p>
                                                      <span className="text-[9px] text-neutral-500 font-mono mt-0.5 block">{leave.leave_date} • {leave.leave_type}</span>
                                                  </div>
                                                  <span className={`text-[8px] tracking-widest uppercase font-bold px-2 py-0.5 rounded border ${leave.status === 'Approved' ? 'text-emerald-400 bg-emerald-500/10 border-emerald-900/40' : 'text-amber-400 bg-amber-500/10 border-amber-900/40'}`}>
                                                      {leave.status}
                                                  </span>
                                              </div>
                                          ))
                                      )}
                                  </div>
                              </div>

                              {/* Section 3: Teaching Allocations */}
                              <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-5 space-y-3">
                                  <h4 className="text-xs font-medium text-white flex items-center gap-2"><FiBriefcase className="text-indigo-400" /> Administrative Flags</h4>
                                  <div className="text-xs text-neutral-400 space-y-1 leading-relaxed font-light">
                                      <p>• Verification Stamp: Secure active session.</p>
                                      <p>• Total Submissions: {teacherAnalytics.moduleLogs.length} chronological topics recorded.</p>
                                  </div>
                              </div>
                          </motion.div>
                          )}

                          {/* --- TAB 2: ATTENDANCE CALENDAR --- */}
                          {drawerTab === 'attendance' && (
                          <motion.div key="attendance" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6">
                              <button onClick={() => setDrawerTab('overview')} className="flex items-center gap-2 text-xs font-medium text-neutral-400 hover:text-white transition-colors bg-neutral-900 px-4 py-2 rounded-lg border border-neutral-800 w-max"><FiArrowLeft /> Back to Overview</button>
                              {renderAttendanceCalendar()}
                          </motion.div>
                          )}

                          {/* --- TAB 3: MODULE SHEET --- */}
                          {drawerTab === 'modules' && (
                          <motion.div key="modules" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6">
                              <button onClick={() => setDrawerTab('overview')} className="flex items-center gap-2 text-xs font-medium text-neutral-400 hover:text-white transition-colors bg-neutral-900 px-4 py-2 rounded-lg border border-neutral-800 w-max"><FiArrowLeft /> Back to Overview</button>
                              
                              <div>
                                  <h3 className="text-sm font-medium text-white mb-4 flex items-center gap-2"><FiLayers className="text-indigo-400"/> Chronological Module Sheet</h3>
                                  {renderModuleSheet()}
                              </div>
                          </motion.div>
                          )}

                          {/* --- TAB 4: LESSON PLANNING --- */}
                          {drawerTab === 'lessons' && (
                          <motion.div key="lessons" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6">
                              <button onClick={() => setDrawerTab('overview')} className="flex items-center gap-2 text-xs font-medium text-neutral-400 hover:text-white transition-colors bg-neutral-900 px-4 py-2 rounded-lg border border-neutral-800 w-max"><FiArrowLeft /> Back to Overview</button>
                              
                              <div>
                                  <h3 className="text-sm font-medium text-white mb-4 flex items-center gap-2"><FiBookOpen className="text-amber-400"/> Approved Lesson Plans</h3>
                                  {teacherAnalytics.lessonPlans.length === 0 ? (
                                      <div className="bg-[#0a0a0a] border border-neutral-800 border-dashed rounded-xl p-10 text-center text-xs text-neutral-500 italic">No approved lesson plans currently on file for this faculty member.</div>
                                  ) : (
                                      <div className="grid grid-cols-1 gap-4">
                                          {teacherAnalytics.lessonPlans.map((plan, idx) => (
                                              <div key={idx} className="bg-neutral-900/40 border border-neutral-800/80 rounded-xl p-5 hover:bg-neutral-900/60 transition-colors">
                                                  <div className="flex justify-between items-start mb-2">
                                                      <h4 className="text-sm font-medium text-white">{plan.title || 'Untitled Plan'}</h4>
                                                      <span className="text-[9px] uppercase tracking-widest font-bold px-2 py-0.5 rounded border text-emerald-400 bg-emerald-500/10 border-emerald-900/40 flex items-center gap-1"><FiCheckSquare /> HM Approved</span>
                                                  </div>
                                                  <p className="text-xs text-neutral-400 leading-relaxed font-light mb-4 line-clamp-3">{plan.description || plan.content || 'No content provided.'}</p>
                                                  <div className="flex justify-between items-center text-[10px] text-neutral-500 font-mono border-t border-neutral-800/50 pt-3">
                                                      <span>Subject: {plan.subject || 'Standard'}</span>
                                                      <span>{new Date(plan.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric'})}</span>
                                                  </div>
                                              </div>
                                          ))}
                                      </div>
                                  )}
                              </div>
                          </motion.div>
                          )}

                      </AnimatePresence>
                  </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};

export default TeachersTab;