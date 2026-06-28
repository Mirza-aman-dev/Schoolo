import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase'; // Adjust path if needed
import { useAuth } from '../../context/AuthContext'; // NEW: Import Auth Context

// 1. Password Generator
const generateSecurePassword = () => {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
  return Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
};

const SuperAdminDashboard = () => {
  const { logout } = useAuth(); // NEW: Destructure logout function

  const [schools, setSchools] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [actionMessage, setActionMessage] = useState(null);

  // Registration Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingId, setIsGeneratingId] = useState(false); 
  
  const [formData, setFormData] = useState({
    school_name: '',
    school_id: '',
    principal_name: '',
    email_id: '',
    contact_number: '',
    address: ''
  });

  const [newCredentials, setNewCredentials] = useState(null);

  useEffect(() => {
    fetchSchools();
  }, []);

  // 2. Asynchronous Unique ID Generator with Database Check
  const generateUniqueSchoolId = async () => {
    let isUnique = false;
    let newId = '';

    while (!isUnique) {
      const randomNums = Math.floor(10000 + Math.random() * 90000); 
      newId = `SL${randomNums}`;

      const { data } = await supabase
        .from('schools')
        .select('school_id')
        .eq('school_id', newId)
        .maybeSingle(); 

      if (!data) {
        isUnique = true;
      }
    }
    
    return newId;
  };

  const handleOpenModal = async () => {
    setIsModalOpen(true); 
    setIsGeneratingId(true);
    setFormData(prev => ({ ...prev, school_id: 'Verifying uniqueness...' })); 
    
    const uniqueId = await generateUniqueSchoolId();
    
    setFormData(prev => ({ ...prev, school_id: uniqueId }));
    setIsGeneratingId(false);
  };

  const fetchSchools = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from('schools')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error) setSchools(data);
    setIsLoading(false);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const { data: schoolData, error: schoolError } = await supabase
      .from('schools')
      .insert([{
          school_name: formData.school_name,
          school_id: formData.school_id,
          principal_name: formData.principal_name,
          email_id: formData.email_id,
          contact_number: formData.contact_number,
          address: formData.address,
          status: 'Active'
      }]).select();

    if (schoolError) {
      alert(`School Registration failed: ${schoolError.message}`);
      setIsSubmitting(false);
      return;
    }

    const generatedUsername = `${formData.school_id.toLowerCase()}@schoolo.com`;
    const generatedPassword = generateSecurePassword();

    const { error: principalError } = await supabase
      .from('principals')
      .insert([{
          school_id: formData.school_id,
          username: generatedUsername,
          access_password: generatedPassword
      }]);

    if (principalError) {
      alert(`School created, but failed to create Principal Auth: ${principalError.message}`);
    } else {
      setSchools([schoolData[0], ...schools]);
      setNewCredentials({
        schoolName: formData.school_name,
        username: generatedUsername,
        password: generatedPassword
      });
      setIsModalOpen(false);
      setFormData({ school_name: '', school_id: '', principal_name: '', email_id: '', contact_number: '', address: '' });
      showToast("School provisioned successfully.");
    }
    
    setIsSubmitting(false);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure? This deletes the school and revokes principal access.")) return;
    setProcessingId(id);
    const { error } = await supabase.from('schools').delete().eq('id', id);
    if (!error) {
      setSchools(schools.filter(s => s.id !== id));
      showToast("School infrastructure destroyed.");
    }
    setProcessingId(null);
  };

  const showToast = (message) => {
    setActionMessage(message);
    setTimeout(() => setActionMessage(null), 3000);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    showToast("Copied to clipboard");
  };

  return (
    <div className="min-h-screen bg-[#050505] text-neutral-200 font-sans p-8 relative">
      
      {/* Header */}
      <header className="flex justify-between items-center mb-10">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-white">Schoolo <span className="font-semibold text-neutral-500">Super Admin</span></h1>
          <p className="text-sm text-neutral-500 mt-1">Global ecosystem overview and management.</p>
        </div>
        
        {/* ACTION BUTTONS WRAPPER */}
        <div className="flex items-center gap-4">
          {/* NEW: Sign Out Button */}
          <button 
            onClick={logout} 
            className="text-neutral-500 hover:text-white text-sm font-medium transition-colors flex items-center gap-2"
            title="End Session"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
            Sign Out
          </button>
          
          <button onClick={handleOpenModal} className="bg-white text-black px-5 py-2.5 rounded-md text-sm font-medium hover:bg-neutral-200 transition-colors flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
            Register New School
          </button>
        </div>
      </header>

      {/* Floating Action Toast */}
      {actionMessage && (
        <div className="fixed top-8 left-1/2 transform -translate-x-1/2 bg-neutral-800 text-white px-6 py-3 rounded-full text-sm shadow-2xl z-50 flex items-center gap-3 border border-neutral-700">
           <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
          {actionMessage}
        </div>
      )}

      {/* --- CREDENTIALS HAND-OFF MODAL --- */}
      {newCredentials && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md transition-opacity">
          <div className="bg-[#0a0a0a] border border-emerald-900/50 rounded-2xl w-full max-w-md shadow-2xl shadow-emerald-900/20 overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-1 bg-emerald-500"></div>
            <div className="p-8 text-center">
              <div className="w-16 h-16 bg-emerald-950/30 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-900/50">
                <svg className="w-8 h-8 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              </div>
              <h2 className="text-xl font-medium text-white mb-1">Provisioning Complete</h2>
              <p className="text-sm text-neutral-400 mb-6">{newCredentials.schoolName} is now live. Please share these credentials securely with the Principal.</p>
              
              <div className="space-y-3 mb-8">
                <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-3 flex justify-between items-center group">
                  <div className="text-left">
                    <span className="text-[10px] uppercase tracking-widest text-neutral-500 block mb-1">Username</span>
                    <span className="text-sm font-mono text-white">{newCredentials.username}</span>
                  </div>
                  <button onClick={() => copyToClipboard(newCredentials.username)} className="text-neutral-500 hover:text-white p-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                  </button>
                </div>
                <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-3 flex justify-between items-center group">
                  <div className="text-left">
                    <span className="text-[10px] uppercase tracking-widest text-neutral-500 block mb-1">Temporary Password</span>
                    <span className="text-sm font-mono text-emerald-400">{newCredentials.password}</span>
                  </div>
                  <button onClick={() => copyToClipboard(newCredentials.password)} className="text-neutral-500 hover:text-white p-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                  </button>
                </div>
              </div>

              <button onClick={() => setNewCredentials(null)} className="w-full bg-white text-black py-3 rounded-lg text-sm font-medium hover:bg-neutral-200 transition-colors">
                I have saved these credentials
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- REGISTRATION MODAL --- */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm transition-opacity duration-300">
          <div className="bg-[#0a0a0a] border border-neutral-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/30">
              <h2 className="text-lg font-medium text-white">Register New School</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-neutral-500 hover:text-white transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
              </button>
            </div>

            <form onSubmit={handleRegisterSubmit} className="p-6">
              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">School Name</label>
                  <input required name="school_name" value={formData.school_name} onChange={handleInputChange} type="text" placeholder="e.g. Greenwood High" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500 transition-colors placeholder:text-neutral-600" />
                </div>

                <div className="space-y-1 relative group">
                  <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider flex justify-between">
                    Unique School ID 
                    {isGeneratingId ? (
                      <span className="text-[9px] text-yellow-500 font-normal flex items-center gap-1">
                        <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                        Checking DB...
                      </span>
                    ) : (
                      <span className="text-[9px] text-emerald-500 font-normal">DB Verified Unique</span>
                    )}
                  </label>
                  <input required readOnly name="school_id" value={formData.school_id} type="text" className="w-full bg-black border border-neutral-800 text-neutral-400 rounded-lg px-4 py-2.5 text-sm font-mono cursor-not-allowed focus:outline-none" />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Principal Name</label>
                  <input required name="principal_name" value={formData.principal_name} onChange={handleInputChange} type="text" placeholder="e.g. Dr. Sarah Connor" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500 transition-colors placeholder:text-neutral-600" />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Official Email</label>
                  <input required name="email_id" value={formData.email_id} onChange={handleInputChange} type="email" placeholder="e.g. admin@greenwood.edu" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500 transition-colors placeholder:text-neutral-600" />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Contact Number</label>
                  <input required name="contact_number" value={formData.contact_number} onChange={handleInputChange} type="tel" placeholder="e.g. +1 234 567 8900" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500 transition-colors placeholder:text-neutral-600" />
                </div>

                <div className="space-y-1 col-span-2">
                  <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Full Address</label>
                  <textarea required name="address" value={formData.address} onChange={handleInputChange} rows="2" placeholder="e.g. 123 Education Lane" className="w-full bg-neutral-900/50 border border-neutral-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-500 transition-colors placeholder:text-neutral-600 resize-none"></textarea>
                </div>
              </div>

              <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-neutral-800">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2 text-sm font-medium text-neutral-400 hover:text-white transition-colors">Cancel</button>
                <button type="submit" disabled={isSubmitting || isGeneratingId} className="bg-white text-black px-6 py-2 rounded-md text-sm font-medium hover:bg-neutral-200 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                  {isSubmitting ? 'Provisioning Environment...' : 'Provision School & Generate Auth'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Main Table */}
      <div className="bg-[#0a0a0a] border border-neutral-800 rounded-xl overflow-hidden shadow-2xl">
        <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-neutral-900/50 text-xs uppercase tracking-wider text-neutral-500 border-b border-neutral-800">
                <th className="px-6 py-4 font-medium">School / ID</th>
                <th className="px-6 py-4 font-medium">Principal & Contact</th>
                <th className="px-6 py-4 font-medium">Location</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/50">
              {isLoading ? (
                <tr><td colSpan="4" className="px-6 py-12 text-center text-neutral-500 text-sm">Loading ecosystem data...</td></tr>
              ) : schools.length === 0 ? (
                <tr><td colSpan="4" className="px-6 py-12 text-center text-neutral-500 text-sm">No schools registered yet.</td></tr>
              ) : (
                schools.map((school) => (
                  <tr key={school.id} className="hover:bg-neutral-900/30 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="font-medium text-neutral-200">{school.school_name}</div>
                      <div className="text-xs text-emerald-500 font-mono mt-1">{school.school_id}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-neutral-300">{school.principal_name}</div>
                      <div className="text-xs text-neutral-500 mt-1">{school.email_id}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-neutral-400 max-w-xs truncate">{school.address}</td>
                    <td className="px-6 py-4 text-right">
                      {processingId === school.id ? (
                        <span className="text-xs text-neutral-400">Processing...</span>
                      ) : (
                        <button onClick={() => handleDelete(school.id)} className="text-neutral-500 hover:text-rose-500 transition-colors p-1 opacity-0 group-hover:opacity-100" title="Destroy Instance">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
        </table>
      </div>
    </div>
  );
};

export default SuperAdminDashboard;