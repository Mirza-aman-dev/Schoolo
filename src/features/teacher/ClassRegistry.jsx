import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FiEdit2, FiTrash2, FiActivity, FiX, FiCheckSquare } from 'react-icons/fi';

const getMaxDobDateStr = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 3); // Minimum age 3 years
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().split('T')[0];
};

const cleanPasswordFromPhone = (phoneStr) => {
  if (!phoneStr) return "Smart@123";
  const numbersOnly = String(phoneStr).replace(/[^0-9]/g, '');
  if (numbersOnly.length > 10) return numbersOnly.slice(-10);
  return numbersOnly || "Smart@123";
};

const downloadCredentialsPDF = (credentialsList, className) => {
  const doc = new jsPDF();
  doc.setFont("Helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42); 
  doc.text("SCHOOLO ECOSYSTEM", 14, 20);
  doc.setFont("Helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`Official Credentials Provisioning Log — Class ${className}`, 14, 26);
  doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 31);
  doc.setLineWidth(0.5);
  doc.setDrawColor(226, 232, 240);
  doc.line(14, 36, 196, 36);

  const tableRows = credentialsList.map((c, index) => [
    index + 1, c.studentName, `${c.studentUser}\nPass: ${c.studentPass}`, c.parentNames, `${c.parentUser}\nPass: ${c.parentPass}`
  ]);

  autoTable(doc, {
    startY: 42, head: [['#', 'Student Profile', 'Student Access', 'Guardian Profile', 'Family Hub']],
    body: tableRows, theme: 'striped',
    headStyles: { fillColor: [5, 150, 105], fontSize: 9, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8, textColor: [51, 65, 85] },
    columnStyles: { 0: { cellWidth: 8 }, 1: { cellWidth: 35, fontStyle: 'bold' }, 2: { cellWidth: 55, fontStyle: 'italic' }, 3: { cellWidth: 35 }, 4: { cellWidth: 55, fontStyle: 'italic' } },
    styles: { overflow: 'bleed', cellPadding: 4 },
  });

  let fileName = `Class_${className}_Credentials_Protocol.pdf`;
  if (credentialsList.length === 1) {
    const cleanStudentName = credentialsList[0].studentName.replace(/[^a-zA-Z0-9]/g, '_');
    const cleanParentName = credentialsList[0].parentNames.replace(/[^a-zA-Z0-9]/g, '_');
    fileName = `${cleanStudentName}_${cleanParentName}_Credentials.pdf`;
  }
  doc.save(fileName);
};

const ClassRegistry = () => {
  const { currentUser } = useAuth();
  const fileInputRef = useRef(null);
  
  const [assignedClass, setAssignedClass] = useState(null);
  const [students, setStudents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState([]);

  // Enrollment State
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newCredentials, setNewCredentials] = useState(null);
  const [form, setForm] = useState({
    full_name: '', admission_number: '', roll_number: '', dob: '', gender: 'Male', address: '',
    father_name: '', mother_name: '', primary_contact: '', alternate_contact: ''
  });

  // Edit State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState(null);

  // Bulk Enrollment State
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkData, setBulkData] = useState([]);
  const [isBulkSubmitting, setIsBulkSubmitting] = useState(false);

  // Tracker State
  const [selectedTrackerStudent, setSelectedTrackerStudent] = useState(null);
  const [trackerRemarks, setTrackerRemarks] = useState([]);
  const [isRemarkLoading, setIsRemarkLoading] = useState(false);
  const [isRemarkSubmitting, setIsRemarkSubmitting] = useState(false);
  const [remarkForm, setRemarkForm] = useState({ category: 'Behavior', sentiment: 'Neutral', remark_text: '' });

  useEffect(() => { fetchClassData(); }, [currentUser]);

  const fetchClassData = async () => {
    setIsLoading(true);
    const { data: classData } = await supabase.from('classes').select('*').eq('class_teacher_id', currentUser.id).maybeSingle();
    if (classData) {
      setAssignedClass(classData);
      const { data: studentData } = await supabase.from('students').select('*, parents(*)').eq('class_id', classData.id).order('roll_number', { ascending: true });
      if (studentData) setStudents(studentData);
    }
    setIsLoading(false);
  };

  const handleInputChange = (e) => setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));

  // --- SELECTION & DELETE LOGIC ---
  const toggleSelection = (id) => setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const toggleAll = () => setSelectedIds(selectedIds.length === students.length ? [] : students.map(s => s.id));

  const handleDelete = async (idsToDelete) => {
    const confirmStr = idsToDelete.length > 1 ? `these ${idsToDelete.length} students` : `this student`;
    if (!window.confirm(`WARNING: Are you sure you want to permanently delete ${confirmStr} and their associated family data?`)) return;

    // Supabase cascade should handle parents/records, but we explicitly delete parents to be safe
    await supabase.from('parents').delete().in('student_id', idsToDelete);
    const { error } = await supabase.from('students').delete().in('id', idsToDelete);

    if (error) {
      alert("Deletion failed: " + error.message);
    } else {
      setStudents(prev => prev.filter(s => !idsToDelete.includes(s.id)));
      setSelectedIds([]);
    }
  };

  // --- EDIT STUDENT LOGIC ---
  const openEditModal = (student) => {
    setEditingStudentId(student.id);
    const parent = student.parents?.[0] || {};
    setForm({
      full_name: student.full_name,
      admission_number: student.admission_number,
      roll_number: student.roll_number || '',
      dob: student.dob || '',
      gender: student.gender || 'Male',
      address: student.address || '',
      father_name: parent.father_name || '',
      mother_name: parent.mother_name || '',
      primary_contact: parent.contact_number || '',
    });
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const { error: studentError } = await supabase.from('students').update({
      full_name: form.full_name, admission_number: form.admission_number,
      roll_number: parseInt(form.roll_number), dob: form.dob, gender: form.gender, address: form.address
    }).eq('id', editingStudentId);

    if (studentError) { alert(studentError.message); setIsSubmitting(false); return; }

    const combinedParentNames = (form.father_name && form.mother_name) ? `${form.father_name} & ${form.mother_name}` : (form.father_name || form.mother_name);

    await supabase.from('parents').update({
      father_name: form.father_name, mother_name: form.mother_name,
      parent_names: combinedParentNames, contact_number: form.primary_contact
    }).eq('student_id', editingStudentId);

    // Refresh data to reflect edits
    fetchClassData();
    setIsEditModalOpen(false);
    setIsSubmitting(false);
  };

  // --- SINGLE ENROLLMENT LOGIC ---
  const handleEnrollment = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    let finalFatherName = form.father_name;
    let finalMotherName = form.mother_name;
    let finalParentPassword = cleanPasswordFromPhone(form.primary_contact);

    const parentBase = finalFatherName.split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
    let finalParentUsername = `p.${parentBase}${form.admission_number.slice(-3)}@schoolo.com`;
    const studentUsername = `${form.admission_number.toLowerCase().replace(/[^a-z0-9]/g, '')}@schoolo.com`;
    const studentPassword = finalParentPassword;

    const { data: existingParents } = await supabase.from('parents').select('*, students(full_name)').eq('contact_number', form.primary_contact).limit(1);

    if (existingParents && existingParents.length > 0) {
      const existing = existingParents[0];
      if (!window.confirm(`SIBLING DETECTED!\nThe phone number ${form.primary_contact} is registered to ${existing.students?.full_name || 'another student'}.\nClick OK to link this new student to the existing family account.`)) {
        setIsSubmitting(false); return;
      }
      finalFatherName = existing.father_name; finalMotherName = existing.mother_name;
      finalParentUsername = existing.username; finalParentPassword = existing.access_password;
    }

    const { data: studentData, error: studentError } = await supabase.from('students').insert([{
      school_id: currentUser.school_id, class_id: assignedClass.id, full_name: form.full_name,
      admission_number: form.admission_number, roll_number: parseInt(form.roll_number), dob: form.dob,
      gender: form.gender, address: form.address, username: studentUsername, access_password: studentPassword
    }]).select();

    if (studentError) { alert(`Failed: ${studentError.message}`); setIsSubmitting(false); return; }

    const newStudentId = studentData[0].id;
    const combinedParentNames = `${finalFatherName} & ${finalMotherName}`;

    const { data: parentData, error: parentError } = await supabase.from('parents').insert([{
      school_id: currentUser.school_id, student_id: newStudentId, father_name: finalFatherName,
      mother_name: finalMotherName, parent_names: combinedParentNames, contact_number: form.primary_contact,
      username: finalParentUsername, access_password: finalParentPassword
    }]).select();

    if (parentError) {
      await supabase.from('students').delete().eq('id', newStudentId);
      alert(`Parent Link Failed: ${parentError.message}`); setIsSubmitting(false); return;
    }

    setStudents([...students, { ...studentData[0], parents: [parentData[0]] }].sort((a, b) => a.roll_number - b.roll_number));
    setNewCredentials({
      studentName: form.full_name, studentUser: studentUsername, studentPass: studentPassword,
      parentNames: combinedParentNames, parentUser: finalParentUsername, parentPass: finalParentPassword
    });
    setIsEnrollModalOpen(false);
    setForm({ full_name: '', admission_number: '', roll_number: '', dob: '', gender: 'Male', address: '', father_name: '', mother_name: '', primary_contact: '', alternate_contact: '' });
    setIsSubmitting(false);
  };

  // --- BULK EXCEL LOGIC ---
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const data = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { raw: false, defval: "" });
      setBulkData(data);
      setIsBulkModalOpen(true);
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.readAsBinaryString(file);
  };

  const handleBulkSubmit = async () => {
    setIsBulkSubmitting(true);
    let newStudentsList = [];
    let generatedCredentials = [];
    let errorMessages = [];

    for (let i = 0; i < bulkData.length; i++) {
      const row = bulkData[i];
      try {
        const normalizedRow = {};
        Object.keys(row).forEach(k => { normalizedRow[k.toLowerCase().replace(/[^a-z0-9]/g, '')] = row[k]; });

        const getVal = (keys) => {
          const normalizedKeys = keys.map(k => k.toLowerCase().replace(/[^a-z0-9]/g, ''));
          const foundKey = Object.keys(normalizedRow).find(k => normalizedKeys.includes(k));
          return foundKey ? normalizedRow[foundKey] : '';
        };

        const fullName = String(getVal(['full name', 'student name', 'name'])).trim();
        const admissionNo = String(getVal(['admission no', 'admission number', 'adm no'])).trim();
        const rollNo = parseInt(getVal(['roll no', 'roll number', 'roll']));
        const dob = String(getVal(['dob', 'date of birth'])).trim();
        const gender = String(getVal(['gender', 'sex'])).trim() || 'Male';
        const address = String(getVal(['address', 'residential address'])).trim();
        const primaryContact = String(getVal(['primary contact', 'contact', 'phone'])).trim();

        if (!fullName || !admissionNo) {
          errorMessages.push(`Row ${i + 1}: Missing required Profile Name or Admission Number.`);
          continue;
        }

        let finalFatherName = String(getVal(['father name', "father's name", 'father'])).trim();
        let finalMotherName = String(getVal(['mother name', "mother's name", 'mother'])).trim();
        let finalParentPassword = cleanPasswordFromPhone(primaryContact);
        const parentBase = finalFatherName ? finalFatherName.split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '') : 'parent';
        let finalParentUsername = `p.${parentBase}${admissionNo.slice(-3)}@schoolo.com`;

        const studentUsername = `${admissionNo.toLowerCase().replace(/[^a-z0-9]/g, '')}@schoolo.com`;
        const studentPassword = finalParentPassword;

        // Silent Sibling Merge
        const { data: existingParents } = await supabase.from('parents').select('*').eq('contact_number', primaryContact).limit(1);
        if (existingParents && existingParents.length > 0) {
          const existing = existingParents[0];
          finalFatherName = existing.father_name; finalMotherName = existing.mother_name;
          finalParentUsername = existing.username; finalParentPassword = existing.access_password;
        }

        let formattedDob = null;
        if (dob) {
          const parts = dob.split(/[/-]/);
          if (parts.length === 3) {
            if (parts[2].length === 4) formattedDob = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
            else if (parts[0].length === 4) formattedDob = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
            else formattedDob = dob;
          } else formattedDob = dob;
        }

        const { data: studentData, error: studentError } = await supabase.from('students').insert([{
          school_id: currentUser.school_id, class_id: assignedClass.id, full_name: fullName,
          admission_number: admissionNo, roll_number: isNaN(rollNo) ? null : rollNo, dob: formattedDob || null,
          gender: gender, address: address, username: studentUsername, access_password: studentPassword
        }]).select();

        if (studentError) {
          let friendlyError = studentError.message;
          if (friendlyError.includes('duplicate key value') && friendlyError.includes('admission_number')) {
            friendlyError = `Admission Number '${admissionNo}' already exists in the system. Skipped to prevent duplicates.`;
          }
          errorMessages.push(`Row ${i + 1} (${fullName}): ${friendlyError}`);
          continue;
        }

        const newStudentId = studentData[0].id;
        const combinedParentNames = (finalFatherName && finalMotherName) ? `${finalFatherName} & ${finalMotherName}` : (finalFatherName || finalMotherName || 'Guardian');

        const { data: parentData, error: pError } = await supabase.from('parents').insert([{
          school_id: currentUser.school_id, student_id: newStudentId, father_name: finalFatherName,
          mother_name: finalMotherName, parent_names: combinedParentNames, contact_number: primaryContact,
          username: finalParentUsername, access_password: finalParentPassword
        }]).select();

        if (pError) {
          await supabase.from('students').delete().eq('id', newStudentId);
          errorMessages.push(`Row ${i + 1}: Database Parent Link Rejected.`);
          continue;
        }

        newStudentsList.push({ ...studentData[0], parents: parentData ? [parentData[0]] : [] });
        generatedCredentials.push({
          studentName: fullName, studentUser: studentUsername, studentPass: studentPassword,
          parentNames: combinedParentNames, parentUser: finalParentUsername, parentPass: finalParentPassword
        });

      } catch (err) { errorMessages.push(`Row ${i + 1}: Unhandled Parsing Exception.`); }
    }

    if (errorMessages.length > 0) {
      alert(`Upload complete, but ${errorMessages.length} errors occurred:\n\n${errorMessages.slice(0, 8).join('\n')}${errorMessages.length > 8 ? '\n...and more.' : ''}`);
    } else {
      alert("Upload Complete: 100% of rows successfully ingested.");
    }

    if (newStudentsList.length > 0) {
      setStudents(prev => [...prev, ...newStudentsList].sort((a, b) => a.roll_number - b.roll_number));
      downloadCredentialsPDF(generatedCredentials, assignedClass.class_name);
    }

    setIsBulkModalOpen(false);
    setBulkData([]);
    setIsBulkSubmitting(false);
  };

  // --- 360 TRACKER LOGIC ---
  const openTracker = async (student) => {
    setSelectedTrackerStudent(student);
    setIsRemarkLoading(true);
    const { data } = await supabase.from('student_remarks').select('*, teachers(full_name)').eq('student_id', student.id).order('created_at', { ascending: false });
    if (data) setTrackerRemarks(data);
    setIsRemarkLoading(false);
  };

  const handleAddRemark = async (e) => {
    e.preventDefault();
    if (!remarkForm.remark_text.trim()) return;
    setIsRemarkSubmitting(true);
    const { data, error } = await supabase.from('student_remarks').insert([{
      school_id: currentUser.school_id, student_id: selectedTrackerStudent.id, teacher_id: currentUser.id,
      category: remarkForm.category, sentiment: remarkForm.sentiment, remark_text: remarkForm.remark_text
    }]).select('*, teachers(full_name)');

    if (!error) {
      setTrackerRemarks([data[0], ...trackerRemarks]);
      setRemarkForm({ category: 'Behavior', sentiment: 'Neutral', remark_text: '' });
    }
    setIsRemarkSubmitting(false);
  };

  const copyToClipboard = (text) => navigator.clipboard.writeText(text);

  if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Syncing class registry...</div>;
  if (!assignedClass) return <div className="p-12 text-center text-neutral-500">You are not currently assigned as a Class Teacher.</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 relative">

      {/* HEADER ACTION BAR */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
        <div>
          <h2 className="text-2xl font-light text-white mb-1">Class {assignedClass.class_name} Registry</h2>
          <p className="text-sm text-neutral-500">Manage student enrollments and linked family portals.</p>
        </div>
        <div className="flex flex-wrap gap-3">

          {selectedIds.length > 0 && (
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
              onClick={() => handleDelete(selectedIds)}
              className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/50 px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2"
            >
              <FiTrash2 /> Delete ({selectedIds.length})
            </motion.button>
          )}

          <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".xlsx, .xls, .csv" className="hidden" />
          <button onClick={() => fileInputRef.current.click()} className="bg-neutral-800 hover:bg-neutral-700 text-white px-5 py-2.5 rounded-lg text-sm font-medium border border-neutral-700">Import Excel</button>
          <button onClick={() => { setIsEditModalOpen(false); setForm({ full_name: '', admission_number: '', roll_number: '', dob: '', gender: 'Male', address: '', father_name: '', mother_name: '', primary_contact: '' }); setIsEnrollModalOpen(true); }} className="bg-emerald-500 hover:bg-emerald-400 text-black px-5 py-2.5 rounded-lg text-sm font-medium shadow-[0_0_15px_rgba(16,185,129,0.2)]">Unified Enrollment</button>
        </div>
      </div>

      {/* --- BULK EXCEL PREVIEW MODAL --- */}
      <AnimatePresence>
        {isBulkModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/30">
                <div>
                  <h2 className="text-lg font-medium text-white">Bulk Excel Import Preview</h2>
                  <p className="text-xs text-neutral-400 mt-1">Found {bulkData.length} structural rows.</p>
                </div>
                <button onClick={() => { setIsBulkModalOpen(false); setBulkData([]); }} className="text-neutral-500 hover:text-white"><FiX /></button>
              </div>

              <div className="flex-1 overflow-auto p-6 bg-[#050505]">
                <table className="w-full text-left border-collapse whitespace-nowrap">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-wider text-neutral-500 border-b border-neutral-800">
                      <th className="pb-3 pr-4 font-medium">Roll No</th>
                      <th className="pb-3 pr-4 font-medium">Student Name</th>
                      <th className="pb-3 pr-4 font-medium">Admission No</th>
                      <th className="pb-3 pr-4 font-medium">Contact Vector</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/50">
                    {bulkData.slice(0, 10).map((row, idx) => {
                      const normalizedRow = {};
                      Object.keys(row).forEach(k => { normalizedRow[k.toLowerCase().replace(/[^a-z0-9]/g, '')] = row[k]; });
                      const getVal = (keys) => { const fk = Object.keys(normalizedRow).find(k => keys.map(x => x.replace(/[^a-z0-9]/g, '')).includes(k)); return fk ? normalizedRow[fk] : ''; };
                      return (
                        <tr key={idx} className="text-sm text-neutral-300">
                          <td className="py-3 pr-4">{getVal(['roll no', 'roll number'])}</td>
                          <td className="py-3 pr-4 font-medium text-white">{getVal(['full name', 'student name', 'name'])}</td>
                          <td className="py-3 pr-4 font-mono text-emerald-400">{getVal(['admission no', 'admission number'])}</td>
                          <td className="py-3 pr-4">{getVal(['primary contact', 'contact', 'phone'])}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="p-6 border-t border-neutral-800 bg-neutral-900/30 flex justify-between items-center">
                <p className="text-xs text-yellow-500">Upon confirmation, the system will execute silent sibling merges and provision missing accounts.</p>
                <div className="flex gap-3">
                  <button onClick={() => { setIsBulkModalOpen(false); setBulkData([]); }} className="px-5 py-2 text-sm text-neutral-400">Cancel</button>
                  <button onClick={handleBulkSubmit} disabled={isBulkSubmitting} className="bg-emerald-500 text-black px-6 py-2.5 rounded-md text-sm font-medium">
                    {isBulkSubmitting ? 'Provisioning...' : `Provision & Download PDF`}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- CREDENTIALS HAND-OFF MODAL --- */}
      <AnimatePresence>
        {newCredentials && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <div className="bg-[#0a0a0a] border border-emerald-900/50 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden relative">
              <div className="absolute top-0 left-0 w-full h-1 bg-emerald-500"></div>
              <div className="p-8">
                <div className="text-center mb-8">
                  <h2 className="text-xl font-medium text-white mb-1">Ecosystem Provisioned</h2>
                  <p className="text-sm text-neutral-400">Download the access document or copy vectors directly.</p>
                </div>

                <div className="grid grid-cols-2 gap-6 mb-6">
                  <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-5">
                    <h3 className="text-sm font-medium text-emerald-400 mb-4 border-b border-neutral-800 pb-2">Student: {newCredentials.studentName}</h3>
                    <div className="space-y-3">
                      <div><span className="text-[10px] uppercase text-neutral-500 block">Username</span><span className="text-sm font-mono text-white flex justify-between truncate">{newCredentials.studentUser}</span></div>
                      <div><span className="text-[10px] uppercase text-neutral-500 block">Password</span><span className="text-sm font-mono text-emerald-400 flex justify-between">{newCredentials.studentPass}</span></div>
                    </div>
                  </div>
                  <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-5">
                    <h3 className="text-sm font-medium text-blue-400 mb-4 border-b border-neutral-800 pb-2">Family: {newCredentials.parentNames}</h3>
                    <div className="space-y-3">
                      <div><span className="text-[10px] uppercase text-neutral-500 block">Username</span><span className="text-sm font-mono text-white flex justify-between truncate">{newCredentials.parentUser}</span></div>
                      <div><span className="text-[10px] uppercase text-neutral-500 block">Password</span><span className="text-sm font-mono text-blue-400 flex justify-between">{newCredentials.parentPass}</span></div>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button onClick={() => downloadCredentialsPDF([newCredentials], assignedClass.class_name)} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-black py-3 rounded-lg text-sm font-medium">Download Access Slip (PDF)</button>
                  <button onClick={() => setNewCredentials(null)} className="flex-1 bg-neutral-800 text-white py-3 rounded-lg text-sm font-medium">Dismiss</button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- ENROLLMENT / EDIT FORM MODAL --- */}
      <AnimatePresence>
        {(isEnrollModalOpen || isEditModalOpen) && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[50] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto pt-20 pb-10">
            <motion.div initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, scale: 0.95 }} className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden my-auto">
              <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/30 sticky top-0 z-10">
                <h2 className="text-lg font-medium text-white">{isEditModalOpen ? 'Modify Student Profile' : 'Unified Student Enrollment'}</h2>
                <button onClick={() => { setIsEnrollModalOpen(false); setIsEditModalOpen(false); }} className="text-neutral-500 hover:text-white"><FiX /></button>
              </div>

              <form onSubmit={isEditModalOpen ? handleEditSubmit : handleEnrollment} className="p-6 space-y-8">
                <div>
                  <h3 className="text-xs font-semibold text-emerald-500 uppercase tracking-widest mb-4">Student Identity</h3>
                  <div className="grid grid-cols-2 gap-5">
                    <div className="space-y-1 col-span-2 md:col-span-1">
                      <label className="text-[11px] font-medium text-neutral-400 uppercase">Student Full Name</label>
                      <input required name="full_name" value={form.full_name} onChange={handleInputChange} type="text" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500" />
                    </div>
                    <div className="grid grid-cols-2 gap-4 col-span-2 md:col-span-1">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-neutral-400 uppercase">Admission No.</label>
                        <input required name="admission_number" disabled={isEditModalOpen} value={form.admission_number} onChange={handleInputChange} type="text" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500 disabled:opacity-50" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-neutral-400 uppercase">Roll Number</label>
                        <input required name="roll_number" value={form.roll_number} onChange={handleInputChange} type="number" min="1" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500" />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-neutral-400 uppercase">Date of Birth</label>
                      <input required name="dob" max={getMaxDobDateStr()} value={form.dob} onChange={handleInputChange} type="date" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500 [color-scheme:dark]" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-neutral-400 uppercase">Gender</label>
                      <select name="gender" value={form.gender} onChange={handleInputChange} className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500 appearance-none">
                        <option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="space-y-1 col-span-2">
                      <label className="text-[11px] font-medium text-neutral-400 uppercase">Residential Address</label>
                      <input required name="address" value={form.address} onChange={handleInputChange} type="text" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500" />
                    </div>
                  </div>
                </div>

                <hr className="border-neutral-800" />

                <div>
                  <h3 className="text-xs font-semibold text-blue-500 uppercase tracking-widest mb-4">Family Details</h3>
                  <div className="grid grid-cols-2 gap-5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-neutral-400 uppercase">Father's Name</label>
                      <input required name="father_name" value={form.father_name} onChange={handleInputChange} type="text" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-neutral-400 uppercase">Mother's Name</label>
                      <input required name="mother_name" value={form.mother_name} onChange={handleInputChange} type="text" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-neutral-400 uppercase">Primary Contact</label>
                      <input required name="primary_contact" value={form.primary_contact} onChange={handleInputChange} type="tel" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500" />
                    </div>
                  </div>
                </div>

                <div className="pt-6 flex justify-end gap-3">
                  <button type="button" onClick={() => { setIsEnrollModalOpen(false); setIsEditModalOpen(false); }} className="px-5 py-2 text-sm text-neutral-400 hover:text-white">Cancel</button>
                  <button type="submit" disabled={isSubmitting} className="bg-white text-black px-8 py-2.5 rounded-md text-sm font-medium disabled:opacity-50">
                    {isSubmitting ? 'Syncing...' : isEditModalOpen ? 'Save Modifications' : 'Provision Accounts'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- 360 TRACKER SLIDE-OUT DRAWER --- */}
      <AnimatePresence>
        {selectedTrackerStudent && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[55] flex justify-end bg-black/60 backdrop-blur-sm">
            <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 300, damping: 30 }} className="w-full max-w-md bg-[#0a0a0a] border-l border-neutral-800 h-full shadow-2xl flex flex-col">
              <div className="p-6 border-b border-neutral-800 flex justify-between items-start bg-neutral-900/30">
                <div className="flex gap-4 items-center">
                  <div className="w-12 h-12 rounded-full bg-neutral-800 flex items-center justify-center text-lg font-medium text-white border border-neutral-700">{selectedTrackerStudent.full_name.charAt(0)}</div>
                  <div><h2 className="text-lg font-medium text-white">{selectedTrackerStudent.full_name}</h2><p className="text-xs text-neutral-400 font-mono mt-0.5">Roll No: {selectedTrackerStudent.roll_number} | {selectedTrackerStudent.admission_number}</p></div>
                </div>
                <button onClick={() => setSelectedTrackerStudent(null)} className="text-neutral-500 hover:text-white bg-neutral-800/50 p-2 rounded-full"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
              </div>

              <div className="p-6 border-b border-neutral-800 bg-[#050505]">
                <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-widest mb-4">Log New Observation</h3>
                <form onSubmit={handleAddRemark} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1"><label className="text-[10px] uppercase text-neutral-500">Category</label><select value={remarkForm.category} onChange={e => setRemarkForm({...remarkForm, category: e.target.value})} className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-neutral-500"><option>Behavior</option><option>Uniform / Hygiene</option><option>Academic Effort</option><option>Daily Habit</option><option>Special Remark</option></select></div>
                    <div className="space-y-1"><label className="text-[10px] uppercase text-neutral-500">Sentiment</label><select value={remarkForm.sentiment} onChange={e => setRemarkForm({...remarkForm, sentiment: e.target.value})} className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-neutral-500"><option>Positive</option><option>Neutral</option><option>Negative</option></select></div>
                  </div>
                  <div className="space-y-1"><label className="text-[10px] uppercase text-neutral-500">Details</label><textarea required value={remarkForm.remark_text} onChange={e => setRemarkForm({...remarkForm, remark_text: e.target.value})} placeholder="Describe..." rows="2" className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-neutral-500 resize-none"></textarea></div>
                  <button type="submit" disabled={isRemarkSubmitting} className="w-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 py-2 rounded-lg text-xs font-medium transition-colors disabled:opacity-50">+ Submit Observation</button>
                </form>
              </div>

              <div className="flex-1 overflow-y-auto p-6 bg-neutral-900/10">
                <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-widest mb-6">360° Historical Timeline</h3>
                {isRemarkLoading ? <div className="text-center text-xs text-neutral-500 animate-pulse">Loading timeline...</div> : trackerRemarks.length === 0 ? <div className="text-center py-10"><p className="text-xs text-neutral-500">No observations logged yet.</p></div> : (
                  <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:w-0.5 before:bg-neutral-800">
                    {trackerRemarks.map((remark) => (
                      <div key={remark.id} className="relative flex items-start gap-4">
                        <div className={`mt-1.5 w-2.5 h-2.5 rounded-full z-10 shrink-0 ${remark.sentiment === 'Positive' ? 'bg-emerald-500' : remark.sentiment === 'Negative' ? 'bg-rose-500' : 'bg-blue-500'} border-2 border-[#0a0a0a] ring-2 ring-neutral-800`}></div>
                        <div className="flex-1 bg-neutral-900/40 border border-neutral-800 rounded-xl p-4">
                          <div className="flex justify-between items-start mb-2"><span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded border border-neutral-700 bg-neutral-800 text-neutral-300">{remark.category}</span><span className="text-[10px] text-neutral-500 font-mono">{new Date(remark.created_at).toLocaleDateString()}</span></div>
                          <p className="text-sm text-neutral-300 leading-relaxed mb-3">"{remark.remark_text}"</p>
                          <div className="text-[10px] text-neutral-500 border-t border-neutral-800/60 pt-2">By: {remark.teachers?.full_name}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- CLASS DIRECTORY TABLE --- */}
      <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl relative z-10">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-neutral-900/50 text-[10px] uppercase tracking-wider text-neutral-500 border-b border-neutral-800">
                <th className="px-6 py-4 w-12 text-center">
                  <input
                    type="checkbox"
                    onChange={toggleAll}
                    checked={selectedIds.length === students.length && students.length > 0}
                    className="accent-emerald-500"
                  />
                </th>
                <th className="px-2 py-4 font-medium w-16 text-center">Roll</th>
                <th className="px-6 py-4 font-medium">Student Profile</th>
                <th className="px-6 py-4 font-medium">Admission ID</th>
                <th className="px-6 py-4 font-medium">Family Hub</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/50">
              {students.map((student) => (
                <tr key={student.id} className={`hover:bg-neutral-900/30 transition-colors group ${selectedIds.includes(student.id) ? 'bg-indigo-900/10' : ''}`}>
                  <td className="px-6 py-4 text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(student.id)}
                      onChange={() => toggleSelection(student.id)}
                      className="accent-emerald-500"
                    />
                  </td>
                  <td className="px-2 py-4 text-center"><span className="text-lg font-light text-neutral-500">{student.roll_number}</span></td>
                  <td className="px-6 py-4 flex items-center gap-4">
                    <div className="w-9 h-9 rounded-full bg-neutral-800 flex items-center justify-center text-xs font-medium text-white border border-neutral-700">{student.full_name.charAt(0)}</div>
                    <div><div className="font-medium text-neutral-200 text-sm">{student.full_name}</div></div>
                  </td>
                  <td className="px-6 py-4"><span className="text-xs font-mono text-neutral-400 bg-neutral-900 px-2.5 py-1 rounded border border-neutral-800">{student.admission_number}</span></td>
                  <td className="px-6 py-4"><div className="text-xs text-neutral-300">{student.parents[0]?.father_name}</div><div className="text-[10px] text-blue-400 mt-0.5">{student.parents[0]?.contact_number}</div></td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-4 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => openEditModal(student)} className="text-blue-500 hover:text-blue-400"><FiEdit2 /></button>
                      <button onClick={() => handleDelete([student.id])} className="text-rose-500 hover:text-rose-400"><FiTrash2 /></button>
                      <div className="w-px h-4 bg-neutral-800"></div>
                      <button onClick={() => openTracker(student)} className="text-emerald-500 text-xs font-medium flex items-center gap-1"><FiActivity /> Tracker</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ClassRegistry;