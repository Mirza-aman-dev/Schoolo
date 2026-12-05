import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { 
  FiPlus, FiSearch, FiCheckSquare, FiX, FiList, FiTrash2, FiAward, FiLayers, FiMoreHorizontal, FiEdit3, FiClock, FiUsers
} from 'react-icons/fi';

const HMTermTab = () => {
  const { currentUser } = useAuth();
  
  const [terms, setTerms] = useState([]);
  const [classes, setClasses] = useState([]);
  const [academicRecords, setAcademicRecords] = useState([]); 
  const [classSubjects, setClassSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [globalTerms, setGlobalTerms] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  
  // Modal & Submission States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingTermId, setEditingTermId] = useState(null); 
  
  // Form States
  const [termName, setTermName] = useState('');
  const [selectedClasses, setSelectedClasses] = useState([]);
  const [classSearchQuery, setClassSearchQuery] = useState('');
  const [dynamicFields, setDynamicFields] = useState([{ id: Date.now(), name: '' }]);
  const [exemptSubjects, setExemptSubjects] = useState([]);

  // Dropdown & Menu States
  const [isClassDropdownOpen, setIsClassDropdownOpen] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState(null); 
  
  const dropdownRef = useRef(null);
  const menuRef = useRef(null);

  // --- CLICK OUTSIDE LISTENERS ---
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsClassDropdownOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setActiveMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (currentUser?.school_id) {
      fetchTermsAndClasses();
    }
  }, [currentUser]);

  const fetchTermsAndClasses = async () => {
    setIsLoading(true);
    const schoolId = currentUser.school_id;

    try {
        const [termsRes, classesRes, studentsRes, globalTermsRes] = await Promise.all([
            supabase.from('academic_terms').select('*').eq('school_id', schoolId).order('created_at', { ascending: false }),
            supabase.from('classes').select('id, class_name').eq('school_id', schoolId).order('class_name', { ascending: true }),
            supabase.from('students').select('id, class_id').eq('school_id', schoolId),
            supabase.from('global_terms').select('*').eq('school_id', schoolId).order('created_at', { ascending: false })
        ]);

        const classesData = classesRes.data || [];
        const classIds = classesData.map(c => c.id);
        
        let classSubjectsData = [];
        if (classIds.length > 0) {
            const { data, error } = await supabase.from('class_subjects').select('class_id, subject_teacher_id').in('class_id', classIds);
            if (!error && data) {
                classSubjectsData = data;
            }
        }

        let allRecords = [];
        let hasMore = true;
        let start = 0;
        const step = 1000;
        
        while (hasMore) {
            const { data, error } = await supabase
                .from('academic_records')
                .select('assessment_type, teacher_id, title')
                .eq('school_id', schoolId)
                .range(start, start + step - 1);
                
            if (error || !data || data.length === 0) {
                hasMore = false;
            } else {
                allRecords = [...allRecords, ...data];
                if (data.length < step) hasMore = false;
                else start += step;
            }
        }

        setTerms(termsRes.data || []);
        setClasses(classesData);
        setAcademicRecords(allRecords);
        setClassSubjects(classSubjectsData);
        setStudents(studentsRes.data || []);
        setGlobalTerms(globalTermsRes.data || []);
    } catch (error) {
        console.error("Error fetching term data:", error);
    } finally {
        setIsLoading(false);
    }
  };

  // --- DATA AGGREGATION HELPERS ---
  const getFieldRecordCount = (termName, fieldName) => {
      const cleanFieldName = fieldName.trim().toLowerCase();
      const relevantRecords = academicRecords.filter(r => {
          if (r.assessment_type !== termName) return false;
          const parts = r.title.split('-');
          if (parts.length < 2) return false;
          return parts[1].trim().replace(/\s+/g, ' ').toLowerCase() === cleanFieldName.replace(/\s+/g, ' ');
      });
      return relevantRecords.length;
  };

  const getExpectedRecordCount = (applicable_classes) => {
      if (!applicable_classes) return 0;
      let totalExpected = 0;
      applicable_classes.forEach(classId => {
          const studentCount = students.filter(s => s.class_id === classId).length;
          const subjectCount = classSubjects.filter(cs => cs.class_id === classId).length;
          totalExpected += (studentCount * subjectCount);
      });
      return totalExpected;
  };

  const handlePublishTerm = async (termId, termName) => {
      if (!window.confirm(`Are you sure you want to publish the results for "${termName}"? Once published, students and parents will be able to view their report cards.`)) return;
      
      setIsSubmitting(true);
      const { data, error } = await supabase.from('academic_terms').update({ is_published: true }).eq('id', termId).select();
      
      if (!error && data) {
          setTerms(prev => prev.map(t => t.id === termId ? data[0] : t));
          alert(`Term "${termName}" has been successfully published!`);
      } else {
          alert("Error publishing term: " + error.message);
      }
      setIsSubmitting(false);
  };

  // --- FORM HANDLERS ---
  const openCreateModal = () => {
      setEditingTermId(null);
      setTermName('');
      setSelectedClasses([]);
      setDynamicFields([{ id: Date.now(), name: '' }]);
      setExemptSubjects([]);
      setIsModalOpen(true);
  };

  const openEditModal = (term) => {
      setEditingTermId(term.id);
      setTermName(term.term_name);
      setSelectedClasses(term.applicable_classes || []);
      setDynamicFields(term.evaluation_fields.map((f, i) => ({ id: Date.now() + i, name: f.name })));
      setExemptSubjects(term.exempt_subjects || []);
      setIsModalOpen(true);
  };

  const toggleClassSelection = (classId) => {
      setSelectedClasses(prev => prev.includes(classId) ? prev.filter(id => id !== classId) : [...prev, classId]);
  };

  const selectAllClasses = () => setSelectedClasses(classes.map(c => c.id));
  const deselectAllClasses = () => setSelectedClasses([]);
  const handleAddField = () => setDynamicFields(prev => [...prev, { id: Date.now(), name: '' }]);
  
  const handleRemoveField = (id) => {
      if (dynamicFields.length > 1) setDynamicFields(prev => prev.filter(f => f.id !== id));
  };

  const handleFieldChange = (id, key, value) => {
      setDynamicFields(prev => prev.map(f => f.id === id ? { ...f, [key]: value } : f));
  };

  const handleDeleteTerm = async (termId) => {
      if (!window.confirm("Are you sure you want to completely delete this Term Configuration? This action is irreversible.")) return;
      
      const { error } = await supabase.from('academic_terms').delete().eq('id', termId);
      if (error) {
          alert("Failed to delete term: " + error.message);
      } else {
          setTerms(prev => prev.filter(t => t.id !== termId));
          setActiveMenuId(null);
      }
  };

  const handleSubmit = async (e) => {
      e.preventDefault();
      if (!termName.trim()) return alert("Term Name is required.");
      if (selectedClasses.length === 0) return alert("Please select at least one applicable class.");
      
      const isValidFields = dynamicFields.every(f => f.name.trim() !== '');
      if (!isValidFields) return alert("All evaluation fields must have a valid name.");

      setIsSubmitting(true);

      const payload = {
          school_id: currentUser.school_id,
          term_name: termName,
          applicable_classes: selectedClasses,
          evaluation_fields: dynamicFields.map(f => ({ name: f.name })),
          exempt_subjects: exemptSubjects
      };

      if (editingTermId) {
          const { data, error } = await supabase.from('academic_terms').update(payload).eq('id', editingTermId).select();
          if (error) {
              alert("Failed to update term: " + error.message);
          } else {
              setTerms(prev => prev.map(t => t.id === editingTermId ? data[0] : t));
              setIsModalOpen(false);
          }
      } else {
          const { data, error } = await supabase.from('academic_terms').insert([payload]).select();
          if (error) {
              alert("Failed to create term: " + error.message);
          } else {
              setTerms(prev => [data[0], ...prev]);
              setIsModalOpen(false);
          }
      }
      setIsSubmitting(false);
  };

  const filteredClasses = classes.filter(c => c.class_name.toLowerCase().includes(classSearchQuery.toLowerCase()));

  const getClassNameMap = (classIdsArray) => {
      if (!classIdsArray || classIdsArray.length === 0) return "No classes assigned";
      if (classIdsArray.length === classes.length && classes.length > 0) return "All Classes";
      const names = classIdsArray.map(id => {
          const cls = classes.find(c => c.id === id);
          return cls ? cls.class_name : 'Unknown';
      });
      return names.length > 4 ? `${names.slice(0, 4).join(', ')} + ${names.length - 4} more` : names.join(', ');
  };

  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } };

  if (isLoading) return <div className="text-neutral-500 font-mono animate-pulse p-12 text-center">Synchronizing Academic Parameters...</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12 font-sans relative">
      
      {/* HEADER */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-6 shadow-xl">
          <div>
              <h2 className="text-xl font-medium text-white flex items-center gap-3">
                  <FiAward className="text-emerald-400" /> Academic Term Configurations
              </h2>
              <p className="text-xs text-neutral-500 mt-1">Design global evaluation structures to be routed to Subject & Class Teachers.</p>
          </div>
          <button 
              onClick={openCreateModal} 
              className="bg-emerald-600 hover:bg-emerald-500 text-black px-6 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(16,185,129,0.2)] hover:shadow-[0_0_20px_rgba(16,185,129,0.4)]"
          >
              <FiPlus className="w-4 h-4" /> Create New Term
          </button>
      </motion.div>

      {/* TERM LISTING GRID */}
      <motion.div variants={containerVariants} initial="hidden" animate="show">
          {terms.length === 0 ? (
              <motion.div variants={itemVariants} className="bg-neutral-900/30 border border-dashed border-neutral-800 rounded-3xl p-16 text-center flex flex-col items-center justify-center">
                  <div className="w-16 h-16 bg-neutral-900 rounded-full flex items-center justify-center border border-neutral-800 mb-4 shadow-inner">
                      <FiLayers className="w-6 h-6 text-neutral-600" />
                  </div>
                  <h3 className="text-lg font-medium text-neutral-300 mb-1">No Academic Terms Established</h3>
                  <p className="text-sm text-neutral-500 max-w-md">Initialize an academic term to allow your teaching faculty to input assessments, test scores, and terminal examinations.</p>
              </motion.div>
          ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {terms.map(term => {
                      const expectedRecordsPerField = getExpectedRecordCount(term.applicable_classes);
                      const allFieldsComplete = term.evaluation_fields.every(f => 
                          getFieldRecordCount(term.term_name, f.name) >= expectedRecordsPerField
                      );
                      const canPublish = expectedRecordsPerField > 0 && term.evaluation_fields.length > 0 && allFieldsComplete;
                      const isMenuOpen = activeMenuId === term.id;

                      return (
                      <motion.div 
                          key={term.id} 
                          variants={itemVariants} 
                          // FIX: Dynamically raise z-index when menu is open, removed overflow-hidden from parent
                          className={`bg-[#0a0a0a] border border-neutral-800 hover:border-emerald-900/50 rounded-3xl p-6 shadow-xl flex flex-col justify-between group transition-colors relative ${isMenuOpen ? 'z-50' : 'z-10 hover:z-20'}`}
                      >
                          {/* FIX: Moved overflow-hidden into a dedicated background wrapper so popups can escape */}
                          <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none">
                              <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-3xl group-hover:bg-emerald-500/10 transition-colors"></div>
                          </div>
                          
                          <div className="relative z-10 mb-6">
                              <div className="flex justify-between items-start mb-4">
                                  <h3 className="text-xl font-medium text-white pr-2">{term.term_name}</h3>
                                  
                                  {/* Badges & Menus Wrapper */}
                                  <div className="flex items-center gap-2 shrink-0">
                                      <span className="bg-emerald-950/30 border border-emerald-900/50 text-emerald-400 px-2 py-1 rounded-md text-[9px] uppercase tracking-widest font-bold">Active</span>
                                      
                                      <button onClick={() => openEditModal(term)} className="text-neutral-500 hover:text-emerald-400 transition-colors bg-neutral-900 border border-neutral-800 p-1.5 rounded-md">
                                          <FiEdit3 className="w-3.5 h-3.5" />
                                      </button>

                                      {/* WhatsApp Style 3-Dot Menu */}
                                      {/* <div className="relative" ref={isMenuOpen ? menuRef : null}>
                                          <button 
                                              onClick={() => setActiveMenuId(isMenuOpen ? null : term.id)} 
                                              className="text-neutral-500 hover:text-white transition-colors bg-neutral-900 border border-neutral-800 p-1.5 rounded-md"
                                          >
                                              <FiMoreHorizontal className="w-3.5 h-3.5" />
                                          </button>
                                          
                                          <AnimatePresence>
                                              {isMenuOpen && (
                                                  <motion.div 
                                                      initial={{ opacity: 0, scale: 0.95, y: -5 }} 
                                                      animate={{ opacity: 1, scale: 1, y: 0 }} 
                                                      exit={{ opacity: 0, scale: 0.95, y: -5 }} 
                                                      className="absolute right-0 top-full mt-2 w-56 bg-neutral-900 border border-neutral-700 rounded-xl shadow-2xl z-[100] overflow-hidden"
                                                  >
                                                      <div className="p-3 border-b border-neutral-800/60 bg-[#0a0a0a]">
                                                          <p className="text-[9px] uppercase tracking-widest text-neutral-500 font-bold mb-1 flex items-center gap-1.5"><FiClock/> Created At</p>
                                                          <p className="text-xs text-neutral-300 font-mono">{new Date(term.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute:'2-digit' })}</p>
                                                      </div>
                                                      <div className="p-3 border-b border-neutral-800/60 bg-[#0a0a0a]">
                                                          <p className="text-[9px] uppercase tracking-widest text-neutral-500 font-bold mb-1 flex items-center gap-1.5"><FiUsers/> Evaluation Target</p>
                                                          <p className="text-xs text-emerald-400 font-medium">{expectedRecordsPerField} Entries per Field</p>
                                                      </div>
                                                      <button 
                                                          onClick={() => handleDeleteTerm(term.id)}
                                                          className="w-full text-left p-3 text-xs text-rose-500 hover:bg-rose-500/10 font-medium transition-colors flex items-center gap-2"
                                                      >
                                                          <FiTrash2 /> Terminate Configuration
                                                      </button>
                                                  </motion.div>
                                              )}
                                          </AnimatePresence>
                                      </div> */}
                                  </div>
                              </div>
                              <p className="text-xs text-neutral-400 font-mono leading-relaxed line-clamp-2 pr-4">
                                  <strong className="text-neutral-500 uppercase tracking-widest text-[9px] block mb-1">Applicable To</strong>
                                  {getClassNameMap(term.applicable_classes)}
                              </p>

                              {/* PUBLISH BUTTON */}
                              <div className="mt-5 border-t border-neutral-800/80 pt-4">
                                  {term.is_published ? (
                                      <div className="bg-emerald-950/20 border border-emerald-900/30 text-emerald-400 py-2.5 rounded-xl text-xs font-bold text-center uppercase tracking-widest flex items-center justify-center gap-2">
                                          <FiCheckSquare className="w-4 h-4" /> Results Published
                                      </div>
                                  ) : (
                                      <button
                                          onClick={() => handlePublishTerm(term.id, term.term_name)}
                                          disabled={!canPublish || isSubmitting}
                                          className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all uppercase tracking-widest flex items-center justify-center gap-2 ${
                                              canPublish 
                                              ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-[0_0_15px_rgba(79,70,229,0.3)]' 
                                              : 'bg-neutral-900 border border-neutral-800 text-neutral-500 cursor-not-allowed'
                                          }`}
                                          title={!canPublish ? `Awaiting Data (Some entries are missing)` : "Ready to publish!"}
                                      >
                                          Publish Results
                                          {!canPublish && <span className="font-mono bg-neutral-950 border border-neutral-800 px-2 py-0.5 rounded text-[10px]">Awaiting Entries</span>}
                                      </button>
                                  )}
                              </div>
                          </div>

                          <div className="relative z-10 border-t border-neutral-800/80 pt-4 mt-auto">
                              <h4 className="text-[10px] uppercase tracking-widest text-neutral-500 font-bold mb-3 flex items-center gap-1.5"><FiList /> Configured Evaluation Fields</h4>
                              <div className="space-y-2 max-h-[120px] overflow-y-auto pr-2 custom-scrollbar">
                                  {term.evaluation_fields.map((field, idx) => {
                                      const fieldRecords = getFieldRecordCount(term.term_name, field.name);
                                      const isComplete = expectedRecordsPerField > 0 && fieldRecords >= expectedRecordsPerField;
                                      return (
                                          <div key={idx} className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-2.5 flex justify-between items-center shadow-inner">
                                              <span className="text-xs text-neutral-300 font-medium">{field.name}</span>
                                              <span className={`text-[9px] font-mono font-medium ${isComplete ? 'text-emerald-400' : 'text-indigo-400'}`}>
                                                  {fieldRecords} / {expectedRecordsPerField} Entries
                                              </span>
                                          </div>
                                      );
                                  })}
                              </div>
                          </div>
                      </motion.div>
                  )})}
              </div>
          )}
      </motion.div>

      {/* --- CREATE / EDIT TERM MODAL --- */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-2xl shadow-[0_0_50px_rgba(0,0,0,0.5)] flex flex-col max-h-[90vh]">
              
              <div className="px-6 py-5 border-b border-neutral-800 flex justify-between items-center bg-emerald-950/10 shrink-0">
                <div>
                    <h2 className="text-lg font-medium text-emerald-400 flex items-center gap-2"><FiAward /> {editingTermId ? 'Update Term Configuration' : 'Global Term Builder'}</h2>
                    <p className="text-xs text-neutral-500 mt-1 font-mono">Define terminal structure for faculty routing.</p>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="text-neutral-500 hover:text-white bg-neutral-900 p-2 rounded-full border border-neutral-800"><FiX /></button>
              </div>

              <div className="p-6 overflow-y-auto flex-1 space-y-8 bg-[#050505]">
                  
                  {/* Step 1: Basic Info */}
                  <div className="space-y-4">
                      <div className="flex items-center gap-3 border-b border-neutral-800 pb-2">
                          <span className="w-6 h-6 rounded-full bg-neutral-900 border border-neutral-700 text-xs font-bold text-white flex items-center justify-center">1</span>
                          <h3 className="text-sm font-medium text-white uppercase tracking-wider">Term Identifier</h3>
                      </div>
                      <div className="space-y-1.5 pl-9">
                          <label className="text-[10px] text-neutral-500 uppercase tracking-widest font-bold">Term Name</label>
                          {(() => {
                              const availableGlobalTerms = globalTerms.filter(gt => !terms.some(t => t.term_name === gt.term_name));
                              return (
                                  <select 
                                      required 
                                      value={termName} 
                                      onChange={e => setTermName(e.target.value)} 
                                      className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors appearance-none" 
                                  >
                                      <option value="" disabled>Select an available term...</option>
                                      {editingTermId && <option value={termName}>{termName}</option>}
                                      {availableGlobalTerms.map(gt => (
                                          <option key={gt.id} value={gt.term_name}>{gt.term_name}</option>
                                      ))}
                                  </select>
                              );
                          })()}
                          {globalTerms.length > 0 && globalTerms.filter(gt => !terms.some(t => t.term_name === gt.term_name)).length === 0 && !editingTermId && (
                              <p className="text-xs text-rose-500 mt-2">No new terms available from Principal.</p>
                          )}
                      </div>
                  </div>

                  {/* Step 2: Target Audience */}
                  <div className="space-y-4">
                      <div className="flex items-center gap-3 border-b border-neutral-800 pb-2">
                          <span className="w-6 h-6 rounded-full bg-neutral-900 border border-neutral-700 text-xs font-bold text-white flex items-center justify-center">2</span>
                          <h3 className="text-sm font-medium text-white uppercase tracking-wider">Class Routing Allocation</h3>
                      </div>
                      
                      <div className="pl-9 space-y-3 relative">
                          <label className="text-[10px] text-neutral-500 uppercase tracking-widest font-bold">Applicable Classes</label>
                          
                          {/* RESPONSIVE DROPDOWN WRAPPER WITH REF */}
                          <div className="relative w-full" ref={dropdownRef}>
                              {/* Trigger */}
                              <div 
                                  onClick={() => setIsClassDropdownOpen(!isClassDropdownOpen)}
                                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white cursor-pointer hover:border-neutral-700 transition-colors flex justify-between items-center"
                              >
                                  <span className={selectedClasses.length === 0 ? "text-neutral-600" : "text-emerald-400 font-medium"}>
                                      {selectedClasses.length === 0 ? "Select target classes..." : `${selectedClasses.length} Classes Selected`}
                                  </span>
                                  <FiSearch className="text-neutral-500" />
                              </div>

                              {/* Menu */}
                              <AnimatePresence>
                                  {isClassDropdownOpen && (
                                      <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} className="absolute z-50 w-full left-0 top-full mt-2 bg-neutral-900 border border-neutral-700 rounded-xl shadow-2xl overflow-hidden flex flex-col">
                                          <div className="p-2 border-b border-neutral-800 bg-[#0a0a0a]">
                                              <input 
                                                  type="text" 
                                                  placeholder="Search class by name..." 
                                                  value={classSearchQuery}
                                                  onChange={(e) => setClassSearchQuery(e.target.value)}
                                                  className="w-full bg-black border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                                              />
                                          </div>
                                          <div className="p-2 bg-[#050505] flex justify-between items-center border-b border-neutral-800">
                                              <button type="button" onClick={selectAllClasses} className="text-[10px] uppercase font-bold text-emerald-500 hover:text-emerald-400 tracking-wider">Select All</button>
                                              <button type="button" onClick={deselectAllClasses} className="text-[10px] uppercase font-bold text-neutral-500 hover:text-white tracking-wider">Clear</button>
                                          </div>
                                          <div className="max-h-48 overflow-y-auto p-2 space-y-1">
                                              {filteredClasses.length === 0 ? (
                                                  <div className="text-center py-4 text-xs text-neutral-500 italic">No classes match search.</div>
                                              ) : (
                                                  filteredClasses.map(cls => (
                                                      <div key={cls.id} onClick={() => toggleClassSelection(cls.id)} className="flex items-center gap-3 p-2 hover:bg-neutral-800 rounded-lg cursor-pointer transition-colors">
                                                          <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${selectedClasses.includes(cls.id) ? 'bg-emerald-500 border-emerald-500' : 'bg-neutral-950 border-neutral-700'}`}>
                                                              {selectedClasses.includes(cls.id) && <FiCheckSquare className="text-black w-3 h-3" />}
                                                          </div>
                                                          <span className="text-sm text-neutral-200">{cls.class_name}</span>
                                                      </div>
                                                  ))
                                              )}
                                          </div>
                                      </motion.div>
                                  )}
                              </AnimatePresence>
                          </div>

                          {/* Selected Pills */}
                          {selectedClasses.length > 0 && !isClassDropdownOpen && (
                              <div className="flex flex-wrap gap-2 mt-3 p-3 bg-neutral-900/30 rounded-xl border border-neutral-800 border-dashed">
                                  {selectedClasses.map(id => {
                                      const c = classes.find(x => x.id === id);
                                      if(!c) return null;
                                      return (
                                          <span key={id} className="bg-emerald-950/30 border border-emerald-900/50 text-emerald-400 text-[10px] font-mono px-2 py-1 rounded flex items-center gap-1.5">
                                              {c.class_name}
                                              <button type="button" onClick={() => toggleClassSelection(id)} className="hover:text-white"><FiX className="w-3 h-3" /></button>
                                          </span>
                                      );
                                  })}
                              </div>
                          )}
                      </div>
                  </div>

                  {/* Step 3: Subject Exemption */}
                  {selectedClasses.length > 0 && (
                      <div className="space-y-4 mb-8">
                          <div className="flex items-center gap-3 border-b border-neutral-800 pb-2">
                              <div className="w-6 h-6 rounded-full bg-neutral-900 border border-neutral-700 flex items-center justify-center text-[10px] font-bold text-white">3</div>
                              <h4 className="text-xs font-bold text-white tracking-widest uppercase">Subject Entry Requirements</h4>
                          </div>
                          <div className="pl-9">
                              <p className="text-[10px] text-neutral-500 mb-4 leading-relaxed">
                                  Toggle off subjects that do not require academic entries (e.g., PET, Arts).
                              </p>
                              <div className="flex flex-wrap gap-2 p-4 bg-neutral-900/30 rounded-xl border border-neutral-800 border-dashed">
                                  {Array.from(new Set(classSubjects.filter(cs => selectedClasses.includes(cs.class_id) && cs.subject_name).map(cs => cs.subject_name.trim()))).map(subjectName => {
                                      const isExempt = exemptSubjects.includes(subjectName);
                                      return (
                                          <button
                                              key={subjectName}
                                              type="button"
                                              onClick={() => setExemptSubjects(prev => isExempt ? prev.filter(s => s !== subjectName) : [...prev, subjectName])}
                                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold border transition-colors ${
                                                  isExempt 
                                                      ? 'bg-neutral-950 border-neutral-800 text-neutral-500 hover:border-rose-900/50 hover:text-rose-400' 
                                                      : 'bg-emerald-950/20 border-emerald-900/40 text-emerald-400 hover:bg-emerald-900/30 hover:border-emerald-500/50'
                                              }`}
                                          >
                                              {isExempt ? <FiX className="w-3 h-3 text-rose-500" /> : <FiCheckSquare className="w-3 h-3 text-emerald-500" />}
                                              {subjectName}
                                          </button>
                                      );
                                  })}
                              </div>
                          </div>
                      </div>
                  )}

                  {/* Step 4: Dynamic Field Builder */}
                  <div className="space-y-4">
                      <div className="flex items-center gap-3 border-b border-neutral-800 pb-2">
                          <span className="w-6 h-6 rounded-full bg-neutral-900 border border-neutral-700 text-xs font-bold text-white flex items-center justify-center">4</span>
                          <h3 className="text-sm font-medium text-white uppercase tracking-wider">Evaluation Metrics</h3>
                      </div>
                      
                      <div className="pl-9 space-y-4">
                          <p className="text-[10px] text-neutral-500 uppercase tracking-widest leading-relaxed">
                              Define the distinct architectural columns faculty will use to upload assessments. (e.g. Unit Test, Project, Final Exam). Teachers will assign max marks during evaluation.
                          </p>
                          
                          <div className="space-y-3">
                              {dynamicFields.map((field, index) => (
                                  <motion.div key={field.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3 items-start bg-neutral-900/30 p-3 rounded-xl border border-neutral-800">
                                      <div className="flex-1 space-y-1">
                                          <label className="text-[9px] text-neutral-600 uppercase font-bold tracking-widest">Field Identifier Name</label>
                                          <input 
                                              type="text" 
                                              placeholder="e.g. Class Test 1"
                                              value={field.name}
                                              onChange={(e) => handleFieldChange(field.id, 'name', e.target.value)}
                                              className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 placeholder:text-neutral-700"
                                          />
                                      </div>
                                      <div className="pt-5 shrink-0">
                                          <button 
                                            type="button" 
                                            onClick={() => handleRemoveField(field.id)}
                                            disabled={dynamicFields.length === 1}
                                            className="p-2.5 rounded-lg text-neutral-600 hover:text-rose-500 hover:bg-rose-950/30 transition-colors disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-neutral-600"
                                          >
                                              <FiTrash2 className="w-4 h-4" />
                                          </button>
                                      </div>
                                  </motion.div>
                              ))}
                          </div>
                          
                          <button 
                              type="button" 
                              onClick={handleAddField}
                              className="w-full border border-dashed border-neutral-700 hover:border-emerald-500/50 bg-neutral-950 hover:bg-emerald-950/10 text-neutral-400 hover:text-emerald-400 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors flex items-center justify-center gap-2"
                          >
                              <FiPlus /> Append Evaluation Field
                          </button>
                      </div>
                  </div>

              </div>
              
              {/* Footer Actions */}
              <div className="px-6 py-4 border-t border-neutral-800 flex justify-end gap-3 bg-[#0a0a0a] shrink-0">
                  <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2 text-sm font-medium text-neutral-400 hover:text-white">Abort</button>
                  <button 
                      onClick={handleSubmit}
                      disabled={isSubmitting} 
                      className="bg-emerald-600 hover:bg-emerald-500 text-black px-8 py-2.5 rounded-xl text-sm font-bold disabled:opacity-50 transition-colors flex items-center gap-2"
                  >
                      {isSubmitting ? (
                          <><FiSearch className="animate-spin" /> Compiling Matrix...</>
                      ) : (editingTermId ? 'Update Deployment' : 'Execute Deployment')}
                  </button>
              </div>

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default HMTermTab;