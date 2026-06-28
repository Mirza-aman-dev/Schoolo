import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { FiAward, FiFileText, FiDownload, FiArrowLeft, FiCpu, FiCheckCircle, FiLoader } from 'react-icons/fi';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const GROQ_API_KEY = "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";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const TermResultsView = ({ studentId, schoolId }) => {
    const [isLoading, setIsLoading] = useState(true);
    const [terms, setTerms] = useState([]);
    const [records, setRecords] = useState([]);
    const [studentData, setStudentData] = useState(null);
    const [selectedTerm, setSelectedTerm] = useState(null);
    const [matrix, setMatrix] = useState(null);
    const [aiSummary, setAiSummary] = useState(null);
    const [isGeneratingAI, setIsGeneratingAI] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const pdfRef = useRef(null);

    useEffect(() => {
        if (studentId && schoolId) fetchResultsData();
    }, [studentId, schoolId]);

    const fetchResultsData = async () => {
        setIsLoading(true);
        try {
            // Fetch student info
            const { data: student } = await supabase
                .from('students')
                .select('*, classes(class_name)')
                .eq('id', studentId)
                .single();
            setStudentData(student);

            // Fetch published terms
            const { data: pubTerms } = await supabase
                .from('academic_terms')
                .select('*')
                .eq('school_id', schoolId)
                .eq('is_published', true)
                .order('created_at', { ascending: false });

            // Filter terms that apply to this student's class
            const applicableTerms = (pubTerms || []).filter(t => t.applicable_classes.includes(student.class_id));
            setTerms(applicableTerms);

            // Fetch all term evaluation records for this student
            const termNames = applicableTerms.map(t => t.term_name);
            if (termNames.length > 0) {
                const { data: recs } = await supabase
                    .from('academic_records')
                    .select('*')
                    .eq('student_id', studentId)
                    .eq('school_id', schoolId)
                    .in('assessment_type', termNames)
                    .ilike('remarks', '%Term Evaluation via System%');
                setRecords(recs || []);
            }
        } catch (error) {
            console.error("Error fetching results:", error);
        }
        setIsLoading(false);
    };

    const getTermAggregate = (termName) => {
        const termRecs = records.filter(r => r.assessment_type === termName);
        if (termRecs.length === 0) return 0;
        let earned = 0;
        let possible = 0;
        termRecs.forEach(r => {
            earned += parseFloat(r.score_obtained || 0);
            possible += parseFloat(r.total_score || 0);
        });
        return possible > 0 ? ((earned / possible) * 100).toFixed(1) : 0;
    };

    const openTermDetails = (term) => {
        const termRecs = records.filter(r => r.assessment_type === term.term_name);

        // Group by subject
        const subjectsMap = {};
        termRecs.forEach(rec => {
            // title format: "Subject - FieldName"
            const parts = rec.title.split('-');
            if (parts.length < 2) return;
            const subj = parts[0].trim();
            const field = parts.slice(1).join('-').trim().replace(/\s+/g, ' ');

            if (!subjectsMap[subj]) subjectsMap[subj] = { subject: subj, fields: {}, totalObtained: 0, totalMax: 0 };

            const obtained = parseFloat(rec.score_obtained || 0);
            const max = parseFloat(rec.total_score || 0);

            subjectsMap[subj].fields[field] = { obtained, max };
            subjectsMap[subj].totalObtained += obtained;
            subjectsMap[subj].totalMax += max;
        });

        // Convert to array and calculate percentage
        let overallObtained = 0;
        let overallMax = 0;
        const subjectsData = Object.values(subjectsMap).map(s => {
            overallObtained += s.totalObtained;
            overallMax += s.totalMax;
            return {
                ...s,
                percentage: s.totalMax > 0 ? ((s.totalObtained / s.totalMax) * 100).toFixed(1) : 0
            };
        });

        const overallPercentage = overallMax > 0 ? ((overallObtained / overallMax) * 100).toFixed(1) : 0;

        const builtMatrix = {
            fields: term.evaluation_fields.map(f => f.name.trim().replace(/\s+/g, ' ')),
            subjects: subjectsData,
            overallObtained,
            overallMax,
            overallPercentage
        };

        setMatrix(builtMatrix);
        setSelectedTerm(term);
        setAiSummary(null);
        generateAISummary(builtMatrix, term.term_name);
    };

    const generateAISummary = async (matrixData, termName) => {
        setIsGeneratingAI(true);
        try {
            const prompt = `
            You are a highly encouraging, professional Head Master AI assistant.
            Generate a concise, 3-paragraph report card summary for a student named ${studentData?.full_name} for their ${termName}.
            
            Data:
            Overall Percentage: ${matrixData.overallPercentage}%
            Subject Performance:
            ${matrixData.subjects.map(s => `- ${s.subject}: ${s.percentage}% (${s.totalObtained}/${s.totalMax})`).join('\n')}
            
            Requirements:
            1. Paragraph 1: Express appreciation and give an overview of their total performance.
            2. Paragraph 2: Highlight their strongest subject(s).
            3. Paragraph 3: Suggest an improvement message specifying which subject(s) or areas they should focus/study more on.
            
            Keep it strictly under 150 words. Do NOT include greetings like "Good morning". Just output the paragraphs.
            `;

            const res = await fetch(GROQ_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": `Bearer ${GROQ_API_KEY}` },
                body: JSON.stringify({
                    model: "llama-3.3-70b-versatile",
                    messages: [{ role: "user", content: prompt }],
                    temperature: 0.6,
                    max_tokens: 300
                })
            });

            if (res.ok) {
                const data = await res.json();
                setAiSummary(data.choices[0].message.content.trim());
            }
        } catch (error) {
            console.error("AI Gen Error:", error);
            setAiSummary("An error occurred while generating the AI summary. Please consult your teachers directly for detailed feedback.");
        }
        setIsGeneratingAI(false);
    };

    const handleDownloadPDF = () => {
        if (!matrix || !selectedTerm || !studentData) return;

        setIsDownloading(true);
        setTimeout(() => {
            try {
                const doc = new jsPDF();

                // Header
                doc.setFontSize(22);
                doc.setTextColor(30, 64, 175); // Indigo 800
                doc.text("Term Report Card", 105, 20, { align: "center" });

                doc.setFontSize(14);
                doc.setTextColor(0, 0, 0);
                doc.text(selectedTerm.term_name, 105, 30, { align: "center" });

                // Student Info
                doc.setFontSize(11);
                doc.text(`Student Name: ${studentData.full_name}`, 14, 45);
                doc.text(`Roll Number: ${studentData.roll_number}`, 14, 52);
                doc.text(`Class: ${studentData.classes?.class_name}`, 14, 59);

                // Table Data
                const head = [["Subject", ...matrix.fields, "Total", "Percentage"]];
                const body = matrix.subjects.map(subj => {
                    const row = [subj.subject];
                    matrix.fields.forEach(field => {
                        const marks = subj.fields[field];
                        row.push(marks ? `${marks.obtained}/${marks.max}` : "-");
                    });
                    row.push(`${subj.totalObtained}/${subj.totalMax}`);
                    row.push(`${subj.percentage}%`);
                    return row;
                });

                // Overall Row
                const foot = [
                    ["OVERALL", ...matrix.fields.map(() => ""), `${matrix.overallObtained}/${matrix.overallMax}`, `${matrix.overallPercentage}%`]
                ];

                autoTable(doc, {
                    startY: 70,
                    head: head,
                    body: body,
                    foot: foot,
                    theme: 'grid',
                    headStyles: { fillColor: [79, 70, 229] }, // Indigo 600
                    footStyles: { fillColor: [15, 23, 42], textColor: 255 }
                });

                // AI Summary Section
                let finalY = doc.lastAutoTable.finalY + 15;
                doc.setFontSize(12);
                doc.setTextColor(16, 185, 129); // Emerald 500
                doc.text("AI Performance Summary", 14, finalY);

                doc.setFontSize(10);
                doc.setTextColor(50, 50, 50);
                const splitText = doc.splitTextToSize(aiSummary || "Summary generating...", 180);
                doc.text(splitText, 14, finalY + 8);

                // Sparkle Icon text equivalent
                doc.setFontSize(8);
                doc.setTextColor(150, 150, 150);
                doc.text("Generated by Schoolo AI", 14, finalY + 8 + (splitText.length * 5) + 5);

                doc.save(`${studentData.full_name}_${selectedTerm.term_name}_Report.pdf`);
            } catch (error) {
                console.error("PDF Generation Error:", error);
                alert("An error occurred while generating the PDF.");
            } finally {
                setIsDownloading(false);
            }
        }, 50);
    };

    if (isLoading) return <div className="p-12 text-center text-neutral-500 animate-pulse">Compiling Results Data...</div>;

    if (selectedTerm && matrix) {
        return (
            <div className="max-w-6xl mx-auto space-y-6 pb-12 font-sans">
                <button onClick={() => setSelectedTerm(null)} className="flex items-center gap-2 text-neutral-400 hover:text-white transition-colors mb-4">
                    <FiArrowLeft /> Back to Results Overview
                </button>

                <div className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 blur-[100px] pointer-events-none"></div>

                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 relative z-10">
                        <div>
                            <h2 className="text-2xl font-light text-white flex items-center gap-3">
                                {selectedTerm.term_name} <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-900 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest"><FiCheckCircle className="inline w-3 h-3 mr-1" /> Published</span>
                            </h2>
                            <p className="text-neutral-400 text-sm mt-1">{studentData.full_name} • Roll No: {studentData.roll_number} • Class: {studentData.classes?.class_name}</p>
                        </div>
                        <button onClick={handleDownloadPDF} disabled={isDownloading} className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(79,70,229,0.3)] disabled:opacity-70 disabled:cursor-not-allowed">
                            {isDownloading ? (
                                <>
                                    <FiLoader className="animate-spin" /> Processing...
                                </>
                            ) : (
                                <>
                                    <FiDownload /> Download PDF
                                </>
                            )}
                        </button>
                    </div>

                    <div className="overflow-x-auto relative z-10">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr>
                                    <th className="p-4 border-b border-neutral-800 text-xs uppercase tracking-widest font-bold text-neutral-500 bg-neutral-900/50">Subject</th>
                                    {matrix.fields.map(f => (
                                        <th key={f} className="p-4 border-b border-neutral-800 text-xs uppercase tracking-widest font-bold text-neutral-500 bg-neutral-900/50">{f}</th>
                                    ))}
                                    <th className="p-4 border-b border-neutral-800 text-xs uppercase tracking-widest font-bold text-indigo-400 bg-indigo-950/20">Total</th>
                                    <th className="p-4 border-b border-neutral-800 text-xs uppercase tracking-widest font-bold text-emerald-400 bg-emerald-950/20">%</th>
                                </tr>
                            </thead>
                            <tbody>
                                {matrix.subjects.map(s => (
                                    <tr key={s.subject} className="hover:bg-neutral-900/30 transition-colors border-b border-neutral-800/50">
                                        <td className="p-4 font-medium text-white">{s.subject}</td>
                                        {matrix.fields.map(f => {
                                            const marks = s.fields[f];
                                            return (
                                                <td key={f} className="p-4 text-sm text-neutral-300 font-mono">
                                                    {marks ? `${marks.obtained}/${marks.max}` : <span className="text-neutral-600">-</span>}
                                                </td>
                                            );
                                        })}
                                        <td className="p-4 text-sm text-indigo-300 font-bold font-mono bg-indigo-950/10">{s.totalObtained}/{s.totalMax}</td>
                                        <td className="p-4 text-sm text-emerald-300 font-bold font-mono bg-emerald-950/10">{s.percentage}%</td>
                                    </tr>
                                ))}
                                <tr className="bg-neutral-900 border-t-2 border-neutral-700">
                                    <td className="p-4 font-bold text-white uppercase tracking-widest text-sm">Overall Aggregate</td>
                                    {matrix.fields.map(f => <td key={f} className="p-4"></td>)}
                                    <td className="p-4 text-base text-indigo-400 font-bold font-mono">{matrix.overallObtained}/{matrix.overallMax}</td>
                                    <td className="p-4 text-base text-emerald-400 font-bold font-mono">{matrix.overallPercentage}%</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {/* AI Summarizer Block */}
                    <div className="mt-8 bg-gradient-to-br from-indigo-950/40 to-neutral-900/40 border border-indigo-900/50 rounded-2xl p-6 relative">
                        <div className="flex items-center gap-2 mb-4 text-indigo-400">
                            <FiCpu className="w-5 h-5 animate-pulse" />
                            <h3 className="text-sm font-bold uppercase tracking-widest">AI Performance Synthesis</h3>
                        </div>
                        {isGeneratingAI ? (
                            <div className="space-y-3 animate-pulse">
                                <div className="h-4 bg-neutral-800 rounded w-3/4"></div>
                                <div className="h-4 bg-neutral-800 rounded w-full"></div>
                                <div className="h-4 bg-neutral-800 rounded w-5/6"></div>
                            </div>
                        ) : (
                            <div className="text-sm text-indigo-100/80 leading-relaxed whitespace-pre-line space-y-4">
                                {aiSummary}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto space-y-8 pb-12 font-sans">
            <div className="bg-[#0a0a0a] border border-neutral-800 rounded-3xl p-8 relative overflow-hidden shadow-xl">
                <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none">
                    <FiAward className="w-64 h-64 text-indigo-500 translate-x-12 translate-y-12" />
                </div>
                <div className="relative z-10">
                    <h2 className="text-3xl font-light text-white mb-2">Academic Results</h2>
                    <p className="text-sm text-neutral-400 max-w-lg leading-relaxed">
                        Access published terminal examination results, AI-generated performance insights, and download official digital report cards.
                    </p>
                </div>
            </div>

            {terms.length === 0 ? (
                <div className="text-center py-16 bg-[#0a0a0a] border border-neutral-800/50 rounded-3xl shadow-xl">
                    <FiFileText className="w-12 h-12 text-neutral-700 mx-auto mb-4" />
                    <h3 className="text-white font-medium mb-1">No Results Published Yet</h3>
                    <p className="text-sm text-neutral-500">The Head Master has not published any terminal results for your class at this time.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {terms.map(term => {
                        const pct = getTermAggregate(term.term_name);
                        let theme = { border: 'border-emerald-900/50', bg: 'bg-emerald-500/10', text: 'text-emerald-400', progress: 'bg-emerald-500' };
                        if (pct < 50) theme = { border: 'border-rose-900/50', bg: 'bg-rose-500/10', text: 'text-rose-400', progress: 'bg-rose-500' };
                        else if (pct < 75) theme = { border: 'border-amber-900/50', bg: 'bg-amber-500/10', text: 'text-amber-400', progress: 'bg-amber-500' };
// testing
                        return (
                            <motion.div
                                key={term.id}
                                whileHover={{ scale: 1.02 }}
                                onClick={() => openTermDetails(term)}
                                className="bg-[#0a0a0a] border border-neutral-800 hover:border-indigo-500/50 rounded-3xl p-6 cursor-pointer shadow-xl relative overflow-hidden group transition-all"
                            >
                                <div className="absolute top-6 right-6 flex items-center justify-center w-12 h-12 rounded-full bg-neutral-900 border border-neutral-800 group-hover:bg-indigo-600 group-hover:border-indigo-500 transition-colors">
                                    <FiArrowLeft className="w-5 h-5 text-neutral-400 group-hover:text-white rotate-180 transition-colors" />
                                </div>
                                <h3 className="text-xl font-medium text-white mb-6 pr-14">{term.term_name}</h3>

                                <div className={`border rounded-xl p-4 flex items-center justify-between ${theme.border} ${theme.bg}`}>
                                    <span className="text-xs font-bold uppercase tracking-widest text-neutral-400">Aggregate</span>
                                    <span className={`text-2xl font-light ${theme.text}`}>{pct}%</span>
                                </div>
                            </motion.div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default TermResultsView;
