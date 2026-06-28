import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

// Helper to get all dates between two dates
const getDatesBetween = (startDate, endDate, workingDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']) => {
  const dates = [];
  const daysMap = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  let currentDate = new Date(startDate);
  const end = new Date(endDate);
  while (currentDate <= end) {
    const dayName = daysMap[currentDate.getDay()];
    if (workingDays.includes(dayName)) {
      const tzOffset = currentDate.getTimezoneOffset() * 60000;
      dates.push(new Date(currentDate.getTime() - tzOffset).toISOString().split('T')[0]);
    }
    currentDate.setDate(currentDate.getDate() + 1);
  }
  return dates;
};

const LeaveManagement = () => {
  const { currentUser } = useAuth();
  const [assignedClass, setAssignedClass] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchLeaves();
  }, [currentUser]);

  const fetchLeaves = async () => {
    setIsLoading(true);
    const { data: classData } = await supabase
      .from('classes')
      .select('id, class_name, working_days')
      .eq('class_teacher_id', currentUser.id)
      .maybeSingle();

    if (classData) {
      setAssignedClass(classData);
      const { data: leaveData } = await supabase
        .from('leave_requests')
        .select('*, students(full_name, roll_number, admission_number)')
        .eq('class_id', classData.id)
        .order('created_at', { ascending: false });

      if (leaveData) setLeaves(leaveData);
    }
    setIsLoading(false);
  };

  const handleAction = async (leave, newStatus) => {
    // 1. Update Leave Status
    await supabase.from('leave_requests').update({ status: newStatus }).eq('id', leave.id);

    // 2. Attendance Sync (If Approved)
    if (newStatus === 'Approved') {
      const dates = getDatesBetween(leave.start_date, leave.end_date, assignedClass.working_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
      const attendancePayload = dates.map(date => ({
        school_id: currentUser.school_id,
        class_id: assignedClass.id,
        student_id: leave.student_id,
        date: date,
        status: 'Absent', // Standardized to absent for leave
        marked_by: currentUser.id
      }));

      // Upsert to daily_attendance to auto-log them as absent
      await supabase.from('daily_attendance').upsert(attendancePayload, { onConflict: 'student_id, date' });
    }

    // 3. Update UI
    setLeaves(prev => prev.map(l => l.id === leave.id ? { ...l, status: newStatus } : l));
  };

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Syncing Leave Portal...</div>;
  if (!assignedClass) return <div className="p-12 text-center text-neutral-500">You are not assigned as a Class Teacher.</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <div className="flex justify-between items-end mb-8 bg-[#0a0a0a] p-6 rounded-2xl border border-neutral-800 shadow-2xl">
        <div>
          <h2 className="text-2xl font-light text-white mb-2">Leave Management</h2>
          <p className="text-sm text-neutral-500">Approve requests to automatically sync with the Daily Attendance Engine.</p>
        </div>
        <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-2 px-4 text-sm text-yellow-500/70">
          Pending: <span className="text-yellow-400 font-medium">{leaves.filter(l => l.status === 'Pending').length}</span>
        </div>
      </div>

      <div className="space-y-4">
        {leaves.length === 0 ? (
          <div className="p-16 text-center border border-dashed border-neutral-800 rounded-2xl">
            <p className="text-sm text-neutral-500">No leave requests have been submitted.</p>
          </div>
        ) : (
          leaves.map(leave => (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} key={leave.id} className="bg-[#0a0a0a] border border-neutral-800 rounded-xl p-5 flex items-center justify-between">
              <div className="flex items-start gap-5">
                <div className="w-12 h-12 rounded-full bg-neutral-900 flex items-center justify-center text-lg font-medium text-white border border-neutral-800">
                  {leave.students.full_name.charAt(0)}
                </div>
                <div>
                  <h4 className="text-base font-medium text-white flex items-center gap-2">
                    {leave.students.full_name}
                    <span className={`text-[9px] uppercase tracking-wider px-2 py-0.5 rounded border ${
                      leave.status === 'Pending' ? 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20' : 
                      leave.status === 'Approved' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 
                      'bg-rose-500/10 text-rose-500 border-rose-500/20'
                    }`}>
                      {leave.status}
                    </span>
                  </h4>
                  <p className="text-xs text-neutral-400 mt-1">Duration: <span className="text-blue-400">{leave.start_date} to {leave.end_date}</span></p>
                  <p className="text-sm text-neutral-300 mt-2 bg-neutral-900/50 p-3 rounded-lg border border-neutral-800">"{leave.reason}"</p>
                </div>
              </div>
              
              {leave.status === 'Pending' && (
                <div className="flex flex-col gap-2">
                  <button onClick={() => handleAction(leave, 'Approved')} className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-4 py-2 rounded-lg text-xs font-medium transition-colors">
                    Approve & Sync
                  </button>
                  <button onClick={() => handleAction(leave, 'Rejected')} className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 px-4 py-2 rounded-lg text-xs font-medium transition-colors">
                    Reject
                  </button>
                </div>
              )}
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};

export default LeaveManagement;