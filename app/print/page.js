"use client";
import { useState, useEffect } from "react";
import styles from "./print.module.css";

export default function PrintPage() {
    const [availableMarks, setAvailableMarks] = useState([]);
    const [meta, setMeta] = useState({});
    const [counts, setCounts] = useState({});
    const [config, setConfig] = useState({});
    const [generatedPapers, setGeneratedPapers] = useState(null); // Array of papers
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchMarks();
    }, []);

    const fetchMarks = async () => {
        try {
            const res = await fetch("/api/print");
            const contentType = res.headers.get("content-type");
            if (!contentType || !contentType.includes("application/json")) return;

            const data = await res.json();
            if (res.ok) {
                setAvailableMarks(data.marks || []);
                setMeta(data.meta || {});

                const initialCounts = {};
                const initialConfig = {};
                data.marks.forEach(m => {
                    initialCounts[m] = 0;
                    initialConfig[m] = 'none';
                });
                setCounts(initialCounts);
                setConfig(initialConfig);
            }
        } catch (error) {
            console.error("Failed to fetch marks", error);
        }
    };

    const handleCountChange = (mark, value) => {
        const val = parseInt(value) || 0;
        setCounts(prev => ({ ...prev, [mark]: val >= 0 ? val : 0 }));
    };

    const handleConfigChange = (mark, value) => {
        setConfig(prev => ({ ...prev, [mark]: value }));
    };

    const handleGenerate = async () => {
        setLoading(true);
        setGeneratedPapers(null);

        const requests = Object.entries(counts).map(([mark, count]) => ({
            mark: parseInt(mark),
            count: count
        })).filter(r => r.count > 0);

        if (requests.length === 0) {
            alert("Please select at least one question.");
            setLoading(false);
            return;
        }

        try {
            // Hardcoded variations = 2 as per user request
            const res = await fetch("/api/print", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ requests, variations: 2 })
            });

            const data = await res.json();

            if (res.ok && data.papers) {
                // Process each paper
                const processed = data.papers.map(paper => {
                    return paper.map(section => ({
                        ...section,
                        mode: config[section.mark] || 'none'
                    }));
                });
                setGeneratedPapers(processed);
            } else {
                alert("Error: " + (data.error || "Unknown error"));
            }
        } catch (error) {
            console.error("Error generating paper", error);
            alert("Failed to generate paper");
        } finally {
            setLoading(false);
        }
    };

    const getPartLabel = (index) => String.fromCharCode(65 + index);

    // Render function for a single paper
    const renderPaper = (paper, paperIndex) => {
        let qCounter = 1;

        // Calculate totals for this paper
        let currentTotalMarks = 0;
        paper.forEach(p => {
            const { questions, mark, mode } = p;
            const count = questions.length;
            if (mode === 'all_or') {
                currentTotalMarks += (Math.ceil(count / 2) * mark);
            } else if (mode === 'last_or') {
                if (count >= 2) currentTotalMarks += ((count - 1) * mark);
                else currentTotalMarks += (count * mark);
            } else {
                currentTotalMarks += (count * mark);
            }
        });


        const renderQuestions = (section) => {
            const { questions, mark, mode } = section;
            const rows = [];

            const renderRow = (qNum, text, m, isOrBefore = false) => (
                <tr key={`q-${qNum}`}>
                    <td className={styles.colQNo}>
                        {isOrBefore && (
                            <div style={{ textAlign: 'center', fontWeight: 'bold', marginBottom: '5px' }}>OR</div>
                        )}
                        {qNum}
                    </td>
                    <td className={styles.colContent}>{text}</td>
                    <td className={styles.colMarks}>{m}</td>
                </tr>
            );

            if (mode === 'all_or') {
                for (let i = 0; i < questions.length; i++) {
                    const isOr = (i % 2 !== 0);
                    rows.push(renderRow(qCounter++, questions[i], mark, isOr));
                }
            } else if (mode === 'last_or') {
                const lastIndex = questions.length - 1;
                for (let i = 0; i < questions.length; i++) {
                    const isOr = (i === lastIndex && i > 0);
                    rows.push(renderRow(qCounter++, questions[i], mark, isOr));
                }
            } else {
                for (let i = 0; i < questions.length; i++) {
                    rows.push(renderRow(qCounter++, questions[i], mark, false));
                }
            }
            return rows;
        };

        return (
            <div className={styles.paperPreview} key={paperIndex}>
                {/* Only show header actions on the FIRST paper if on screen, 
                 but actually we put actions outside. 
                 Inside here, it's just the paper content. 
             */}

                <div className={styles.qpHeader}>
                    <div className={styles.topRow}>
                        <span>QP CODE: BT0325MATCRMN-{paperIndex + 1}</span>
                        <span>Set: {paperIndex === 0 ? 'A' : 'B'}</span>
                    </div>

                    <div className={styles.institutionBox}>
                        <h2 className={styles.instName}>NEHRU COLLEGE OF ENGINEERING AND RESEARCH CENTRE</h2>
                        <p className={styles.instSub}>(AN AUTONOMOUS INSTITUTION)</p>
                        <p className={styles.examName}>BTech Degree S3 (Regular) Examination October 2025</p>
                    </div>

                    <div className={styles.courseRow}>
                        Course Name : GENERATED QUESTION PAPER (SET {paperIndex + 1})
                    </div>

                    <div className={styles.infoRow}>
                        <span>Max. Marks: {currentTotalMarks}</span>
                        <span>Duration: 3 Hrs</span>
                    </div>
                </div>

                {paper.map((section, idx) => (
                    <div key={idx} className={styles.sectionContainer}>
                        <div className={styles.partHeader}>
                            <span className={styles.partTitle}>PART {getPartLabel(idx)}</span>
                            <span className={styles.partInstruction}>
                                Answer all questions. Each question carries {section.mark} marks.
                            </span>
                        </div>

                        <table className={styles.qTable}>
                            <tbody>
                                {renderQuestions(section)}
                            </tbody>
                        </table>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div className={styles.container}>
            {generatedPapers ? (
                <>
                    <div className={styles.actionsBar} style={{ maxWidth: '210mm' }}>
                        <button className={styles.backButton} onClick={() => setGeneratedPapers(null)}>
                            &larr; Back to Selection
                        </button>
                        <button
                            className={styles.printButton}
                            style={{ marginTop: 0, fontSize: '1rem', padding: '10px 20px' }}
                            onClick={() => window.print()}
                        >
                            Print / PDF (All Sets)
                        </button>
                    </div>

                    {/* Iterate and Render All Papers */}
                    {generatedPapers.map((p, i) => renderPaper(p, i))}
                </>
            ) : (
                <>
                    <h1 className={styles.title}>Generate Question Paper</h1>

                    <div className={styles.grid}>
                        {availableMarks.map((mark) => (
                            <div key={mark} className={styles.markCard}>
                                <div className={styles.markNumber}>{mark}</div>
                                <div className={styles.inputLabel}>
                                    Avail: {meta[mark] || 0}
                                </div>
                                <input
                                    type="number"
                                    className={styles.countInput}
                                    min="0"
                                    max={meta[mark]}
                                    value={counts[mark] || ""}
                                    placeholder="0"
                                    onChange={(e) => handleCountChange(mark, e.target.value)}
                                />

                                <select
                                    className={styles.countInput}
                                    style={{ marginTop: '10px', fontSize: '0.9rem', padding: '5px' }}
                                    value={config[mark] || 'none'}
                                    onChange={(e) => handleConfigChange(mark, e.target.value)}
                                >
                                    <option value="none">Normal (Compulsory)</option>
                                    <option value="last_or">Last Pair as OR</option>
                                    <option value="all_or">All as OR Pairs</option>
                                </select>
                            </div>
                        ))}
                    </div>

                    <button
                        className={styles.printButton}
                        onClick={handleGenerate}
                        disabled={loading}
                    >
                        {loading ? "Generating..." : "Generate 2 Sets"}
                    </button>
                </>
            )}
        </div>
    );
}
