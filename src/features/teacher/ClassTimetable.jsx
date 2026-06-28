import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

const ClassTimetable = () => {
  const { currentUser } = useAuth();
  
  const [assignedClass, setAssignedClass] = useState(null);
  const [availableSubjects, setAvailableSubjects] = useState([]);
  const [timetable, setTimetable] = useState({}); // Structure: { "Mon-1": subject_id, "Mon-2": subject_id }
  const [originalTimetable, setOriginalTimetable] = useState({});
  const [busyTeachersMap, setBusyTeachersMap] = useState({}); // { "Mon-1": Set([teacher_id1, teacher_id2]) }
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchTimetableData();
  }, [currentUser]);

  const fetchTimetableData = async () => {
    setIsLoading(true);
    
    // 1. Fetch Class Boundaries (Days & Periods)
    const { data: classData } = await supabase
      .from('classes')
      .select('*')
      .eq('class_teacher_id', currentUser.id)
      .maybeSingle();

    if (classData) {
      // --- FIX: Strictly sort working days chronologically ---
      const dayOrder = { 'Mon': 1, 'Tue': 2, 'Wed': 3, 'Thu': 4, 'Fri': 5, 'Sat': 6, 'Sun': 7 };
      classData.working_days.sort((a, b) => dayOrder[a] - dayOrder[b]);
      // --------------------------------------------------------

      setAssignedClass(classData);
      
      // 2. Fetch Available Subjects mapped by HM for this class
      const { data: subjectsData } = await supabase
        .from('class_subjects')
        .select('*, teachers(full_name)')
        .eq('class_id', classData.id);
        
      if (subjectsData) setAvailableSubjects(subjectsData);

      // 3. Fetch ALL timetable entries for the school to track busy teachers
      const { data: allEntriesData } = await supabase
        .from('timetable_entries')
        .select('*, class_subjects(subject_teacher_id)')
        .eq('school_id', currentUser.school_id);

      if (allEntriesData) {
        const matrix = {};
        const busyMap = {};
        
        allEntriesData.forEach(entry => {
          const key = `${entry.day_of_week}-${entry.period_number}`;
          
          if (entry.class_id === classData.id) {
              // Populate this class's timetable
              matrix[key] = entry.class_subject_id;
          } else {
              // Track busy teachers from OTHER classes
              if (entry.class_subjects?.subject_teacher_id) {
                  if (!busyMap[key]) busyMap[key] = new Set();
                  busyMap[key].add(entry.class_subjects.subject_teacher_id);
              }
          }
        });
        
        setTimetable(matrix);
        setOriginalTimetable(matrix);
        setBusyTeachersMap(busyMap);
      }
    }
    setIsLoading(false);
  };

  const handleSubjectChange = (day, period, subjectId) => {
    const key = `${day}-${period}`;
    setTimetable(prev => ({ ...prev, [key]: subjectId }));
  };

  const handleSaveTimetable = async () => {
    setIsSaving(true);
    
    // Convert matrix to array of rows for Supabase upsert
    const entriesToUpsert = [];
    
    assignedClass.working_days.forEach(day => {
      for (let p = 1; p <= assignedClass.total_periods; p++) {
        const subjectId = timetable[`${day}-${p}`];
        // Only save if a subject is selected
        if (subjectId) {
          entriesToUpsert.push({
            school_id: currentUser.school_id,
            class_id: assignedClass.id,
            day_of_week: day,
            period_number: p,
            class_subject_id: subjectId
          });
        }
      }
    });

    // Clear existing entries for this class to avoid orphans, then insert new
    await supabase.from('timetable_entries').delete().eq('class_id', assignedClass.id);
    
    if (entriesToUpsert.length > 0) {
      const { error } = await supabase.from('timetable_entries').insert(entriesToUpsert);
      if (error) {
        alert("Failed to save timetable: " + error.message);
        setIsSaving(false);
        return;
      }
    }
    
    setOriginalTimetable(timetable);
    setIsSaving(false);
  };

  const hasChanges = JSON.stringify(timetable) !== JSON.stringify(originalTimetable);

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Constructing Matrix Engine...</div>;
  if (!assignedClass) return <div className="p-12 text-center text-neutral-500">You are not currently assigned as a Class Teacher.</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      
      {/* HEADER ACTION BAR */}
      <div className="flex justify-between items-end mb-8">
        <div>
          <h2 className="text-2xl font-light text-white mb-1">Class {assignedClass.class_name} Master Schedule</h2>
          <p className="text-sm text-neutral-500">Map approved subjects to periods based on HM boundary configurations.</p>
        </div>
        <div className="flex gap-4 items-center">
          {hasChanges && (
            <span className="text-xs text-yellow-500 animate-pulse font-medium bg-yellow-500/10 px-3 py-1.5 rounded border border-yellow-500/20">
              Unsaved Changes
            </span>
          )}
          <button 
            onClick={handleSaveTimetable}
            disabled={!hasChanges || isSaving}
            className={`px-6 py-2.5 rounded-lg text-sm font-medium transition-all shadow-lg flex items-center gap-2 ${
              hasChanges 
                ? 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-500/20' 
                : 'bg-neutral-800 text-neutral-500 cursor-not-allowed border border-neutral-700'
            }`}
          >
            {isSaving ? (
              <><svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> Committing...</>
            ) : (
              <><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"></path></svg> Commit to Master Schedule</>
            )}
          </button>
        </div>
      </div>

      {/* HM BOUNDARIES DISPLAY */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-neutral-900/30 border border-neutral-800/50 rounded-xl p-4">
          <p className="text-[10px] uppercase text-neutral-500 mb-1">Working Days</p>
          <p className="text-sm font-medium text-white">{assignedClass.working_days.join(', ')}</p>
        </div>
        <div className="bg-neutral-900/30 border border-neutral-800/50 rounded-xl p-4">
          <p className="text-[10px] uppercase text-neutral-500 mb-1">Total Periods</p>
          <p className="text-sm font-medium text-white">{assignedClass.total_periods} per day</p>
        </div>
        <div className="bg-neutral-900/30 border border-neutral-800/50 rounded-xl p-4">
          <p className="text-[10px] uppercase text-neutral-500 mb-1">Start Time</p>
          <p className="text-sm font-mono text-emerald-400">{assignedClass.start_time.slice(0,5)}</p>
        </div>
        <div className="bg-neutral-900/30 border border-neutral-800/50 rounded-xl p-4">
          <p className="text-[10px] uppercase text-neutral-500 mb-1">Period Duration</p>
          <p className="text-sm font-mono text-emerald-400">{assignedClass.period_duration} Mins</p>
        </div>
      </div>

      {/* TIMETABLE MATRIX */}
      <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-max">
            <thead>
              <tr className="bg-neutral-900/50 text-[10px] uppercase tracking-wider text-neutral-500 border-b border-neutral-800">
                <th className="px-6 py-4 font-medium border-r border-neutral-800 w-24 text-center">Day</th>
                {Array.from({ length: assignedClass.total_periods }, (_, i) => (
                  <th key={i} className="px-4 py-4 font-medium text-center border-r border-neutral-800 last:border-0">
                    Period {i + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/50">
              {assignedClass.working_days.map(day => (
                <tr key={day} className="hover:bg-neutral-900/10 transition-colors">
                  <td className="px-6 py-4 border-r border-neutral-800 font-medium text-neutral-300 text-center uppercase tracking-wide text-xs bg-[#050505]/50">
                    {day}
                  </td>
                  
                  {Array.from({ length: assignedClass.total_periods }, (_, i) => {
                    const periodNum = i + 1;
                    const cellKey = `${day}-${periodNum}`;
                    const currentSubjectId = timetable[cellKey] || '';
                    
                    return (
                      <td key={periodNum} className="p-2 border-r border-neutral-800 last:border-0 align-top relative group">
                        <select
                          value={currentSubjectId}
                          onChange={(e) => handleSubjectChange(day, periodNum, e.target.value)}
                          className={`w-full h-full min-h-[60px] p-2 rounded-lg text-xs appearance-none cursor-pointer transition-all outline-none ${
                            currentSubjectId 
                              ? 'bg-neutral-900/80 border border-neutral-700 text-emerald-400 font-medium' 
                              : 'bg-transparent border border-dashed border-neutral-800 text-neutral-600 hover:border-neutral-600 hover:bg-neutral-900/30'
                          }`}
                        >
                          <option value="">+ Assign</option>
                          {availableSubjects.map(sub => {
                            const isBusy = busyTeachersMap[cellKey]?.has(sub.subject_teacher_id);
                            const isSelected = currentSubjectId === sub.id;
                            const disabled = isBusy && !isSelected;
                            
                            return (
                              <option 
                                key={sub.id} 
                                value={sub.id} 
                                className={`text-black ${disabled ? 'text-neutral-400 bg-neutral-100 italic' : ''}`}
                                disabled={disabled}
                              >
                                {sub.subject_name} {disabled ? '(Busy)' : ''}
                              </option>
                            );
                          })}
                        </select>
                        
                        {/* Custom Dropdown Arrow (Only visible if something is selected or hovered) */}
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity">
                          <svg className="w-3 h-3 text-neutral-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                        </div>
                        
                        {/* Display Teacher Name below subject if assigned */}
                        {currentSubjectId && (
                          <div className="absolute bottom-3 left-4 right-4 text-[9px] text-neutral-500 truncate pointer-events-none">
                            {availableSubjects.find(s => s.id === currentSubjectId)?.teachers?.full_name}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      
    </div>
  );
};

export default ClassTimetable;