import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { 
  FiSearch, FiPhone, FiMail, FiUsers, FiX, FiShield, FiUser
} from 'react-icons/fi';

const ParentsTab = () => {
  const { currentUser } = useAuth();
  
  const [parents, setParents] = useState([]);
  const [students, setStudents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('All');
  const [selectedDivision, setSelectedDivision] = useState('All');
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'name_asc' | 'name_desc'
  
  const [selectedParent, setSelectedParent] = useState(null);

  useEffect(() => {
    if (currentUser?.school_id) {
      fetchData();
    }
  }, [currentUser]);

  const fetchData = async () => {
    setIsLoading(true);
    
    // 1. Fetch Parents (Confirmed DB structure: contains student_id, parent_names, contact_number)
    const { data: parentsData } = await supabase
      .from('parents')
      .select('*')
      .eq('school_id', currentUser.school_id);

    // 2. Fetch Students with their Class Names
    const { data: studentsData } = await supabase
      .from('students')
      .select('*, classes(class_name)')
      .eq('school_id', currentUser.school_id);

    if (parentsData) setParents(parentsData);
    if (studentsData) setStudents(studentsData);
    
    setIsLoading(false);
  };

  // --- ROBUST WARD FINDER ENGINE ---
  // Fix applied: Matches parents.student_id to students.id
  const getKidsForParent = (parent) => {
      return students.filter(s => 
          (parent.student_id && String(parent.student_id) === String(s.id)) || 
          (s.parent_id && String(s.parent_id) === String(parent.id))
      );
  };

  // --- EXTRACT FILTER OPTIONS DYNAMICALLY ---
  const availableGrades = new Set();
  const availableDivisions = new Set();
  
  students.forEach(s => {
      const rawName = (s.classes?.class_name || "").replace(/class/i, '').trim(); 
      const gMatch = rawName.match(/(\d+)/); // Extracts numbers (e.g., "8" from "8B")
      const dMatch = rawName.replace(/\d+/g, '').trim(); // Extracts letters (e.g., "B" from "8B")

      if (gMatch) availableGrades.add(gMatch[0]);
      if (dMatch) availableDivisions.add(dMatch);
  });

  // --- SMART FILTER & SEARCH ENGINE ---
  let filteredParents = parents.filter(parent => {
      const kids = getKidsForParent(parent);
      
      // 1. Grade & Division Filter
      let classMatch = true;
      if (selectedGrade !== 'All' || selectedDivision !== 'All') {
          classMatch = kids.some(kid => {
              const rawName = (kid.classes?.class_name || "").replace(/class/i, '').trim();
              const grade = (rawName.match(/(\d+)/) || [])[0] || "";
              const div = rawName.replace(/\d+/g, '').trim();

              const matchesGrade = selectedGrade === 'All' || grade === selectedGrade;
              const matchesDiv = selectedDivision === 'All' || div === selectedDivision;
              return matchesGrade && matchesDiv;
          });
      }

      // 2. Text Search
      const q = searchQuery.toLowerCase();
      const parentNameStr = (parent.parent_names || parent.username || "").toLowerCase();
      const parentPhoneStr = (parent.contact_number || "").toLowerCase();
      
      const searchMatch = !q || (
          parentNameStr.includes(q) ||
          parentPhoneStr.includes(q) ||
          kids.some(k => 
              (k.full_name || "").toLowerCase().includes(q) || 
              (k.admission_number || "").toLowerCase().includes(q)
          )
      );

      return classMatch && searchMatch;
  });

  // --- SORTING ENGINE ---
  filteredParents.sort((a, b) => {
      const nameA = (a.parent_names || a.username || "").toLowerCase();
      const nameB = (b.parent_names || b.username || "").toLowerCase();
      
      if (sortBy === 'name_asc') return nameA.localeCompare(nameB);
      if (sortBy === 'name_desc') return nameB.localeCompare(nameA);
      return new Date(b.created_at) - new Date(a.created_at); // newest fallback
  });

  if (isLoading) return <div className="text-neutral-500 font-mono animate-pulse p-12 text-center">Syncing parent registry and ward hierarchies...</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 font-sans relative">
      
      {/* HEADER & FILTERS */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl overflow-hidden shadow-2xl">
        <div className="p-6 border-b border-neutral-800 bg-neutral-900/10">
          <h3 className="text-lg font-medium text-white mb-4">Parent & Guardian Registry</h3>
          
          <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-[2]">
                  <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-600 w-4 h-4" />
                  <input 
                    type="text" 
                    placeholder="Search globally by parent name, phone, student name, or admission ID..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl pl-11 pr-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 placeholder:text-neutral-600 transition-colors"
                  />
              </div>
              <div className="flex-1 flex gap-2">
                  <select value={selectedGrade} onChange={e => setSelectedGrade(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500">
                      <option value="All">All Grades</option>
                      {[...availableGrades].sort((a, b) => Number(a) - Number(b)).map(g => <option key={g} value={g}>Grade {g}</option>)}
                  </select>
                  <select value={selectedDivision} onChange={e => setSelectedDivision(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500">
                      <option value="All">All Divs</option>
                      {[...availableDivisions].sort().map(d => <option key={d} value={d}>Div {d}</option>)}
                  </select>
                  <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500">
                      <option value="newest">Newest</option>
                      <option value="name_asc">A - Z</option>
                      <option value="name_desc">Z - A</option>
                  </select>
              </div>
          </div>
        </div>

        {/* LIST */}
        {filteredParents.length === 0 ? (
          <div className="p-16 text-center text-neutral-500 italic font-light">No parent or guardian records match your filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-neutral-900/30 text-[10px] uppercase tracking-wider text-neutral-500 border-b border-neutral-800">
                  <th className="px-6 py-4 font-semibold">Primary Guardian</th>
                  <th className="px-6 py-4 font-semibold">Contact Details</th>
                  <th className="px-6 py-4 font-semibold">Enrolled Wards</th>
                  <th className="px-6 py-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-900/30">
                {filteredParents.map((parent) => {
                  const kids = getKidsForParent(parent);
                  const parentName = parent.parent_names || parent.username?.split('@')[0] || "Guardian";
                  const parentPhone = parent.contact_number || "Not Provided";
                  
                  return (
                  <tr key={parent.id} className="hover:bg-neutral-900/20 transition-colors group">
                    <td className="px-6 py-4 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-neutral-900 flex items-center justify-center text-sm font-semibold text-neutral-400 border border-neutral-800 shadow-inner">
                        {parentName.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-medium text-neutral-200 text-sm">{parentName}</div>
                        <div className="text-[10px] text-neutral-500 font-mono">UID: {parent.id.split('-')[0]}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                        <div className={`text-xs flex items-center gap-2 mb-1 ${parentPhone === 'Not Provided' ? 'text-neutral-500 italic' : 'text-neutral-300 font-mono'}`}>
                            <FiPhone className="text-neutral-500"/> {parentPhone}
                        </div>
                        <div className="text-[10px] text-neutral-500 flex items-center gap-2 font-mono">
                            <FiMail className="text-neutral-600"/> {parent.username || 'No Email'}
                        </div>
                    </td>
                    <td className="px-6 py-4">
                        {kids.length === 0 ? <span className="text-xs text-neutral-600 italic">No active students</span> : (
                            <div className="flex flex-wrap gap-2">
                                {kids.map(k => (
                                    <span key={k.id} className="bg-indigo-950/30 border border-indigo-900/50 text-indigo-300 text-[10px] px-2.5 py-1 rounded-md flex items-center gap-1.5">
                                        <FiUser className="w-3 h-3 text-indigo-500"/> {k.full_name} <span className="text-indigo-500/50">|</span> {k.classes?.class_name || 'N/A'}
                                    </span>
                                ))}
                            </div>
                        )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => setSelectedParent({parent, kids, name: parentName, phone: parentPhone})} className="bg-neutral-900 border border-neutral-800 hover:border-indigo-500/50 text-neutral-400 hover:text-white px-4 py-2 rounded-xl text-xs font-medium transition-all">Inspect Profile</button>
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
        {selectedParent && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
            <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 300, damping: 32 }} className="w-full max-w-md bg-[#0a0a0a] border-l border-neutral-800 h-full shadow-2xl flex flex-col">
              
              <div className="p-6 border-b border-neutral-800 flex justify-between items-start bg-indigo-950/10">
                <div className="flex gap-4 items-center">
                  <div className="w-12 h-12 rounded-full bg-indigo-950/50 flex items-center justify-center text-lg font-medium text-indigo-400 border border-indigo-900/50">{selectedParent.name.charAt(0).toUpperCase()}</div>
                  <div>
                      <h2 className="text-lg font-medium text-white">{selectedParent.name}</h2>
                      <p className="text-xs text-neutral-500 font-mono mt-0.5">Parent / Guardian Profile</p>
                  </div>
                </div>
                <button onClick={() => setSelectedParent(null)} className="text-neutral-500 hover:text-white bg-neutral-900 border border-neutral-800 p-2 rounded-full transition-colors"><FiX /></button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#050505]">
                  
                  <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-xl">
                      <h4 className="text-xs font-medium text-neutral-400 uppercase tracking-widest flex items-center gap-2"><FiShield className="text-indigo-400"/> Portal Access Credentials</h4>
                      <div className="bg-neutral-950 border border-neutral-800 rounded-lg p-3 space-y-2">
                          <div className="flex justify-between items-center"><span className="text-[10px] text-neutral-500 uppercase">Username / Email</span><span className="text-xs text-white font-mono">{selectedParent.parent.username || 'N/A'}</span></div>
                          <div className="flex justify-between items-center"><span className="text-[10px] text-neutral-500 uppercase">Registered Phone</span><span className="text-xs text-white font-mono">{selectedParent.phone}</span></div>
                          <div className="flex justify-between items-center pt-2 border-t border-neutral-800"><span className="text-[10px] text-neutral-500 uppercase">System Password</span><span className="text-xs text-indigo-400 font-mono tracking-widest">{selectedParent.parent.access_password || '********'}</span></div>
                      </div>
                  </div>

                  <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-xl">
                      <h4 className="text-xs font-medium text-neutral-400 uppercase tracking-widest flex items-center gap-2"><FiUsers className="text-emerald-400"/> Enrolled Wards & Tracking</h4>
                      {selectedParent.kids.length === 0 ? (
                          <div className="text-xs text-neutral-600 italic text-center py-4">No students are currently linked to this guardian account in the database.</div>
                      ) : (
                          <div className="space-y-3">
                              {selectedParent.kids.map(kid => (
                                  <div key={kid.id} className="bg-neutral-950 border border-neutral-800/80 rounded-xl p-4 flex flex-col gap-2">
                                      <div className="flex justify-between items-start">
                                          <h5 className="text-sm font-medium text-white flex items-center gap-2">
                                              {kid.full_name}
                                          </h5>
                                          <span className="text-[9px] bg-neutral-900 border border-neutral-700 text-neutral-300 px-2 py-0.5 rounded font-mono uppercase tracking-widest">
                                              Class {kid.classes?.class_name || 'N/A'}
                                          </span>
                                      </div>
                                      <div className="flex justify-between items-center mt-1">
                                          <span className="text-[10px] text-neutral-500 font-mono">ID: {kid.admission_number || 'N/A'}</span>
                                          <span className="text-[10px] text-neutral-500 font-mono">DOB: {kid.dob ? new Date(kid.dob).toLocaleDateString() : 'N/A'}</span>
                                      </div>
                                  </div>
                              ))}
                          </div>
                      )}
                  </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ParentsTab;