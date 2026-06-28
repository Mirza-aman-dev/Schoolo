import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

// Helper to get day string (e.g., 'Mon') from YYYY-MM-DD
const getDayStr = (dateString) => {
  const date = new Date(dateString);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return days[date.getDay()];
};

const getLocalDateStr = (d = new Date()) => {
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().split('T')[0];
};

const ClassAttendance = () => {
  const { currentUser } = useAuth();
  
  const [assignedClass, setAssignedClass] = useState(null);
  const [students, setStudents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  
  // Date & Validation State
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [isWorkingDay, setIsWorkingDay] = useState(true);
  
  // Attendance Mapping State: { student_id: 'Present' | 'Absent' | 'Late' }
  const [attendanceRecords, setAttendanceRecords] = useState({});
  const [hasExistingRecords, setHasExistingRecords] = useState(false);

  useEffect(() => {
    fetchBaseData();
  }, [currentUser]);

  // Whenever the date changes, reload the specific attendance for that day
  useEffect(() => {
    if (assignedClass && students.length > 0) {
      validateAndLoadDate();
    }
  }, [selectedDate, assignedClass, students]);

  const fetchBaseData = async () => {
    setIsLoading(true);
    // 1. Fetch Class configuration (to get working days)
    const { data: classData } = await supabase
      .from('classes')
      .select('*')
      .eq('class_teacher_id', currentUser.id)
      .maybeSingle();

    if (classData) {
      setAssignedClass(classData);
      
      // 2. Fetch all students in this class
      const { data: studentData } = await supabase
        .from('students')
        .select('*')
        .eq('class_id', classData.id)
        .order('roll_number', { ascending: true });

      if (studentData) setStudents(studentData);
    }
    setIsLoading(false);
  };

  const validateAndLoadDate = async () => {
    // 1. Check if selected date is an HM-approved working day
    const dayOfWeek = getDayStr(selectedDate);
    const validDay = assignedClass.working_days.includes(dayOfWeek);
    setIsWorkingDay(validDay);

    if (!validDay) {
      setAttendanceRecords({});
      setHasExistingRecords(false);
      return;
    }

    // 2. Fetch existing records for this specific date
    const { data: existingAttendance } = await supabase
      .from('daily_attendance')
      .select('*')
      .eq('class_id', assignedClass.id)
      .eq('date', selectedDate);

    if (existingAttendance && existingAttendance.length > 0) {
      // Load existing records into state
      const recordsMap = {};
      existingAttendance.forEach(record => {
        recordsMap[record.student_id] = record.status;
      });
      
      // Handle edge case: A new student was added after attendance was taken
      students.forEach(s => {
        if (!recordsMap[s.id]) recordsMap[s.id] = 'Present'; // Default new ones
      });

      setAttendanceRecords(recordsMap);
      setHasExistingRecords(true);
    } else {
      // No records exist for today. Initialize all to 'Present' by default.
      const initialMap = {};
      students.forEach(s => { initialMap[s.id] = 'Present'; });
      setAttendanceRecords(initialMap);
      setHasExistingRecords(false);
    }
  };

  const handleStatusToggle = (studentId, status) => {
    setAttendanceRecords(prev => ({ ...prev, [studentId]: status }));
  };

  const markAll = (status) => {
    const updatedMap = {};
    students.forEach(s => { updatedMap[s.id] = status; });
    setAttendanceRecords(updatedMap);
  };

  const saveAttendance = async () => {
    setIsSaving(true);
    
    // Prepare UPSERT array
    const payload = students.map(student => ({
      school_id: currentUser.school_id,
      class_id: assignedClass.id,
      student_id: student.id,
      date: selectedDate,
      status: attendanceRecords[student.id],
      marked_by: currentUser.id
    }));

    // Use upsert to handle both insert (new day) and update (editing existing day)
    // The unique constraint on (student_id, date) makes this work perfectly.
    const { error } = await supabase
      .from('daily_attendance')
      .upsert(payload, { onConflict: 'student_id, date' });

    if (error) {
      alert("Failed to save attendance: " + error.message);
    } else {
      setHasExistingRecords(true);
      // Optional: Trigger a tiny success toast here
    }
    
    setIsSaving(false);
  };

  // Stats calculation
  const stats = {
    present: Object.values(attendanceRecords).filter(s => s === 'Present').length,
    absent: Object.values(attendanceRecords).filter(s => s === 'Absent').length,
    late: Object.values(attendanceRecords).filter(s => s === 'Late').length,
  };

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Initializing Attendance Engine...</div>;
  if (!assignedClass) return <div className="p-12 text-center text-neutral-500">You are not currently assigned as a Class Teacher.</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      
      {/* HEADER ACTION BAR */}
      <div className="flex justify-between items-end mb-8 bg-[#0a0a0a] p-6 rounded-2xl border border-neutral-800 shadow-2xl">
        <div>
          <h2 className="text-2xl font-light text-white mb-2">Class {assignedClass.class_name} Daily Attendance</h2>
          <div className="flex gap-4">
            <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-1 px-3 text-sm text-neutral-400">
              Total: <span className="text-white font-medium">{students.length}</span>
            </div>
            {isWorkingDay && (
              <>
                <div className="bg-emerald-950/20 border border-emerald-900/50 rounded-lg p-1 px-3 text-sm text-emerald-500/70">
                  Present: <span className="text-emerald-400 font-medium">{stats.present}</span>
                </div>
                <div className="bg-rose-950/20 border border-rose-900/50 rounded-lg p-1 px-3 text-sm text-rose-500/70">
                  Absent: <span className="text-rose-400 font-medium">{stats.absent}</span>
                </div>
              </>
            )}
          </div>
        </div>
        
        <div className="flex flex-col items-end gap-3">
          {/* Date Picker */}
          <div className="flex items-center gap-3">
            <label className="text-xs font-medium uppercase tracking-wider text-neutral-500">Select Date:</label>
            <input 
              type="date" 
              value={selectedDate}
              max={getLocalDateStr()} // Can't mark future attendance
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-neutral-900 border border-neutral-700 text-white text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 [color-scheme:dark]" 
            />
          </div>
          
          {isWorkingDay && (
            <button 
              onClick={saveAttendance}
              disabled={isSaving}
              className="bg-emerald-500 hover:bg-emerald-400 text-black px-6 py-2.5 rounded-lg text-sm font-medium transition-all shadow-[0_0_15px_rgba(16,185,129,0.2)] disabled:opacity-50 w-full flex justify-center items-center gap-2"
            >
              {isSaving ? 'Syncing...' : hasExistingRecords ? 'Update Database' : 'Commit Daily Attendance'}
            </button>
          )}
        </div>
      </div>

      {/* WORKING DAY VALIDATION */}
      {!isWorkingDay ? (
        <div className="bg-neutral-900/30 border border-dashed border-neutral-700 rounded-2xl p-16 text-center flex flex-col items-center">
          <svg className="w-12 h-12 text-neutral-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
          <h3 className="text-lg font-medium text-white mb-1">Non-Working Day</h3>
          <p className="text-sm text-neutral-500">The Head Master has not mapped {getDayStr(selectedDate)} as a working day for Class {assignedClass.class_name}.</p>
        </div>
      ) : students.length === 0 ? (
        <div className="p-16 text-center border border-dashed border-neutral-800 rounded-2xl">
          <p className="text-sm text-neutral-500">No students enrolled in this class yet.</p>
        </div>
      ) : (
        <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl">
          {/* Quick Bulk Actions */}
          <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/30">
            <span className="text-xs font-medium uppercase tracking-wider text-neutral-500">Student Directory ({getDayStr(selectedDate)})</span>
            <div className="flex gap-2">
               <button onClick={() => markAll('Present')} className="text-[10px] uppercase font-medium bg-emerald-950/30 hover:bg-emerald-900/50 text-emerald-400 border border-emerald-900/50 px-3 py-1.5 rounded transition-colors">Mark All Present</button>
               <button onClick={() => markAll('Absent')} className="text-[10px] uppercase font-medium bg-rose-950/30 hover:bg-rose-900/50 text-rose-400 border border-rose-900/50 px-3 py-1.5 rounded transition-colors">Mark All Absent</button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-neutral-900/50 text-[10px] uppercase tracking-wider text-neutral-500 border-b border-neutral-800">
                  <th className="px-6 py-4 font-medium w-16 text-center">Roll</th>
                  <th className="px-6 py-4 font-medium">Student Info</th>
                  <th className="px-6 py-4 font-medium text-right">Attendance Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800/50">
                {students.map((student) => {
                  const status = attendanceRecords[student.id];
                  return (
                    <tr key={student.id} className="hover:bg-neutral-900/30 transition-colors">
                      <td className="px-6 py-4 text-center">
                        <span className="text-sm font-medium text-neutral-500">{student.roll_number}</span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-medium text-neutral-200 text-sm">{student.full_name}</div>
                        <div className="text-[10px] text-neutral-500 font-mono mt-0.5">{student.admission_number}</div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        
                        {/* Status Toggle Group */}
                        <div className="inline-flex rounded-lg border border-neutral-800 p-1 bg-neutral-900/50">
                          <button 
                            onClick={() => handleStatusToggle(student.id, 'Present')}
                            className={`px-4 py-1.5 rounded-md text-xs font-medium transition-all ${
                              status === 'Present' 
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.1)]' 
                                : 'text-neutral-500 hover:text-neutral-300'
                            }`}
                          >
                            Present
                          </button>
                          
                          <button 
                            onClick={() => handleStatusToggle(student.id, 'Late')}
                            className={`px-4 py-1.5 rounded-md text-xs font-medium transition-all mx-1 ${
                              status === 'Late' 
                                ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 shadow-[0_0_10px_rgba(234,179,8,0.1)]' 
                                : 'text-neutral-500 hover:text-neutral-300'
                            }`}
                          >
                            Late
                          </button>

                          <button 
                            onClick={() => handleStatusToggle(student.id, 'Absent')}
                            className={`px-4 py-1.5 rounded-md text-xs font-medium transition-all ${
                              status === 'Absent' 
                                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30 shadow-[0_0_10px_rgba(244,63,94,0.1)]' 
                                : 'text-neutral-500 hover:text-neutral-300'
                            }`}
                          >
                            Absent
                          </button>
                        </div>

                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClassAttendance;