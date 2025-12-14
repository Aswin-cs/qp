"use client";
import { useState, useEffect } from "react";
import styles from "./print.module.css";

export default function PrintPage() {
    const [availableMarks, setAvailableMarks] = useState([]);
    const [meta, setMeta] = useState({}); // Stores total counts per mark
    const [counts, setCounts] = useState({});
    const [paper, setPaper] = useState(null);
    const [loading, setLoading] = useState(false);
    const [totalMarks, setTotalMarks] = useState(0);

    useEffect(() => {
        fetchMarks();
    }, []);

    const fetchMarks = async () => {
        try {
            const res = await fetch("/api/print");

            const contentType = res.headers.get("content-type");
            if (!contentType || !contentType.includes("application/json")) {
                console.error("Received non-JSON response:", await res.text());
                return;
            }

            const data = await res.json();
            if (res.ok) {
                setAvailableMarks(data.marks || []);
                setMeta(data.meta || {});

                const initialCounts = {};
                data.marks.forEach(m => initialCounts[m] = 0);
                setCounts(initialCounts);
            } else {
                console.error("API returned an error:", data.error || "Unknown error");
            }
        } catch (error) {
            console.error("Failed to fetch marks", error);
        }
    };

    const handleCountChange = (mark, value) => {
        const val = parseInt(value) || 0;
        // Optional: Limit to total available in DB
        const maxAvailable = meta[mark] || 999;

        // Allow user to type, but maybe warn or clamp? 
        // The user's request implies they might select 8 when DB has 8.
        // Let's just store the value. Validation happening in backend or implied.
        setCounts(prev => ({
            ...prev,
            [mark]: val >= 0 ? val : 0
        }));
    };

    const handleGenerate = async () => {
        setLoading(true);
        setPaper(null);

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
            const res = await fetch("/api/print", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ requests })
            });

            const data = await res.json();
            if (res.ok) {
                setPaper(data.paper);

                // Calculate total marks logic
                // If hasOrOption is true, we display (N-1) questions effectively for scoring?
                // Wait, "separate 7 questions and that any 1 question with 'or'".
                // This implies the student answers 7 questions total?
                // Usually: Q1-Q6 (compulsory) + Q7 (Choice A or B). Total answers = 7.
                // So marks = 7 * markValue.

                let total = 0;
                data.paper.forEach(p => {
                    const visibleCount = p.hasOrOption ? p.questions.length - 1 : p.questions.length;
                    total += (p.mark * visibleCount);
                });
                setTotalMarks(total);

            } else {
                alert("Error: " + data.error);
            }
        } catch (error) {
            console.error("Error generating paper", error);
            alert("Failed to generate paper");
        } finally {
            setLoading(false);
        }
    };

    const getPartLabel = (index) => String.fromCharCode(65 + index);
    let qCounter = 1;

    // Render logic for question rows
    const renderQuestions = (section) => {
        const { questions, mark, hasOrOption } = section;
        const rows = [];

        // If hasOrOption is true, we treat the LAST TWO items as an OR pair.
        // Example: 8 questions. hasOrOption=true.
        // Indices 0 to 5 (6 items) are distinct.
        // Index 6 and 7 are the Pair.

        const limit = hasOrOption ? questions.length - 2 : questions.length;

        // 1. Render normal questions
        for (let i = 0; i < limit; i++) {
            rows.push(
                <tr key={`q-${i}`}>
                    <td className={styles.colQNo}>{qCounter++}</td>
                    <td className={styles.colContent}>{questions[i]}</td>
                    <td className={styles.colMarks}>{mark}</td>
                </tr>
            );
        }

        // 2. Render OR pair if applicable
        if (hasOrOption && questions.length >= 2) {
            const qA = questions[questions.length - 2];
            const qB = questions[questions.length - 1];
            const currentNum = qCounter++; // One number for the pair? 
            // Usually: 
            // 7) Question A
            //      OR
            //    Question B

            rows.push(
                <tr key={`q-or-pair`}>
                    <td className={styles.colQNo}>{currentNum}</td>
                    <td className={styles.colContent}>
                        <div>{qA}</div>
                        <div style={{ textAlign: 'center', fontWeight: 'bold', margin: '10px 0' }}>OR</div>
                        <div>{qB}</div>
                    </td>
                    <td className={styles.colMarks}>{mark}</td>
                </tr>
            );
        }
        // Handle the edge case where only 1 remaining question meant to be OR? 
        // API ensures hasOrOption is only true if total > 1. 

        return rows;
    };

    return (
        <div className={styles.container}>
            {paper ? (
                <div className={styles.paperPreview}>
                    <div className={styles.actionsBar}>
                        <button className={styles.backButton} onClick={() => setPaper(null)}>
                            &larr; Back to Selection
                        </button>
                        <button
                            className={styles.printButton}
                            style={{ marginTop: 0, fontSize: '1rem', padding: '10px 20px' }}
                            onClick={() => window.print()}
                        >
                            Print / PDF
                        </button>
                    </div>

                    <div className={styles.qpHeader}>
                        <div className={styles.topRow}>
                            <span>QP CODE: BT0325MATCRMN</span>
                            <span>Total Pages: 02</span>
                        </div>

                        <div className={styles.institutionBox}>
                            <h2 className={styles.instName}>NEHRU COLLEGE OF ENGINEERING AND RESEARCH CENTRE</h2>
                            <p className={styles.instSub}>(AN AUTONOMOUS INSTITUTION)</p>
                            <p className={styles.examName}>BTech Degree S3 (Regular) Examination October 2025</p>
                        </div>

                        <div className={styles.courseRow}>
                            Course Name : GENERATED QUESTION PAPER
                        </div>

                        <div className={styles.infoRow}>
                            <span>Max. Marks: {totalMarks}</span>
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
            ) : (
                <>
                    <h1 className={styles.title}>Generate Question Paper</h1>

                    <div className={styles.grid}>
                        {availableMarks.map((mark) => (
                            <div key={mark} className={styles.markCard}>
                                <div className={styles.markNumber}>{mark}</div>
                                <div className={styles.inputLabel}>
                                    Avail: {meta[mark] || 0} {/* Helpful hint for User */}
                                    <br />
                                    Questions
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
                            </div>
                        ))}
                    </div>

                    <button
                        className={styles.printButton}
                        onClick={handleGenerate}
                        disabled={loading}
                    >
                        {loading ? "Generating..." : "Generate Paper"}
                    </button>
                </>
            )}
        </div>
    );
}
