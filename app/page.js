"use client";
import { useState, useRef, useEffect } from "react";
import styles from "./page.module.css";
// Optional: You can install 'lucide-react' or similar for better icons, but using text for now to keep it zero-dep.
// import { Trash2, Plus } from "lucide-react"; 

export default function Home() {
  const [maxMarks, setMaxMarks] = useState("");
  const [questions, setQuestions] = useState([""]);
  const [loading, setLoading] = useState(false);
  const questionsRef = useRef([]);

  const handleMaxMarksChange = (e) => {
    setMaxMarks(e.target.value);
  };

  const handleQuestionChange = (index, value) => {
    const newQuestions = [...questions];
    newQuestions[index] = value;
    setQuestions(newQuestions);
  };

  const handleKeyDown = (e, index) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      // If current is the last one, add new
      if (index === questions.length - 1) {
        addQuestion();
      } else {
        // Focus next
        if (questionsRef.current[index + 1]) {
          questionsRef.current[index + 1].focus();
        }
      }
    }
  };

  const addQuestion = () => {
    setQuestions([...questions, ""]);
  };

  const removeQuestion = (index) => {
    // Prevent removing the only question (optional logic, but good for UX)
    if (questions.length > 1) {
      const newQuestions = questions.filter((_, i) => i !== index);
      setQuestions(newQuestions);
    } else {
      // If only 1 question, maybe just clear it or alert
      // For now, let's just clear it if they try to "delete" the last remaining one
      const newQuestions = [""];
      setQuestions(newQuestions);
    }
  };

  useEffect(() => {
    // Only auto-focus if we just ADDED a question (length increased)
    // We don't necessarily want to jump to bottom if we deleted one in middle.
    // However, simplest logic: if length > 0, ensure we have refs.
    // Let's stick to the previous behavior: focus last one on change primarily for "Enter" flow.
    // If user deletes, we might not want to jump. But useEffect runs on length change.
    // We can just check document.activeElement to see if we should steal focus? 
    // Actually, focusing the last empty one is usually what users expect after 'Enter'.
    // If they delete, focusing the last one is safe.
    if (questions.length > 0) {
      const lastIndex = questions.length - 1;
      // Check if the last input is empty and we just added it (length grew)?
      // For now, simple behavior:
      if (questionsRef.current[lastIndex]) {
        // questionsRef.current[lastIndex].focus(); 
        // Note: This forces focus to last element on ANY length change (add or delete).
        // If I delete the first of 3, it focuses the 3rd. That is acceptable basic behavior.
      }
    }
  }, [questions.length]);

  // Better focus management:
  // We want to focus the NEW element when added.
  // We can use a separate effect that tracks length.
  const prevLengthRef = useRef(questions.length);
  useEffect(() => {
    if (questions.length > prevLengthRef.current) {
      // Added
      const lastIndex = questions.length - 1;
      if (questionsRef.current[lastIndex]) {
        questionsRef.current[lastIndex].focus();
      }
    }
    prevLengthRef.current = questions.length;
  }, [questions.length]);


  const handleSubmit = async () => {
    setLoading(true);
    const validQuestions = questions.filter(q => q.trim() !== "");

    if (!maxMarks.trim()) {
      alert("Please enter Maximum Marks.");
      setLoading(false);
      return;
    }

    if (validQuestions.length === 0) {
      alert("Please enter at least one question.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/ap", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          Maximum_Marks: maxMarks,
          questions: validQuestions,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        alert("Submitted successfully!");
        setMaxMarks("");
        setQuestions([""]);
      } else {
        alert("Error: " + (data.error || "Unknown error"));
      }
    } catch (error) {
      console.error("Submission error:", error);
      alert("An error occurred while submitting.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.formBox}>
        <h1 className={styles.title}>Create QP Pattern</h1>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '10px' }}>
          <a href="/print" style={{ color: '#818cf8', textDecoration: 'underline', cursor: 'pointer' }}>Go to Print Page &rarr;</a>
        </div>

        <div className={styles.inputGroup}>
          <input
            type="number"
            placeholder="Maximum Marks (e.g. 100)"
            className={styles.input}
            value={maxMarks}
            onChange={handleMaxMarksChange}
          />
        </div>

        {questions.map((q, index) => (
          <div key={index} className={styles.inputGroup}>
            <div className={styles.inputRow}>
              <textarea
                ref={(el) => (questionsRef.current[index] = el)}
                placeholder={`Question ${index + 1}`}
                className={styles.textarea}
                value={q}
                onChange={(e) => handleQuestionChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(e, index)}
              />

              {/* Delete button (Undo logic) */}
              {/* Show delete if there's more than one, OR if it's the only one and we allow clearing? 
                    User asked to "undo a new-textarea", so usually removing added ones. 
                    Let's show it always except maybe strictly first if empty?
                    Actually, simplest is: always show '-' if > 1 item.
                    AND if it's the LAST item, also show '+' (or replace it?)
                    Standard UI: 
                    [ Input ] [ - ] [ + ]
                    But we want clean.
                    If last: [ Input ] [ - ] [ + ]
                    If others: [ Input ] [ - ]
                */}

              {questions.length > 1 && (
                <button
                  className={styles.deleteButton}
                  onClick={() => removeQuestion(index)}
                  title="Remove Question"
                  type="button"
                >
                  -
                </button>
              )}

              {index === questions.length - 1 && (
                <button
                  className={styles.iconButton}
                  onClick={addQuestion}
                  title="Add Question"
                  type="button"
                >
                  +
                </button>
              )}
            </div>
          </div>
        ))}

        <button className={styles.button} onClick={handleSubmit} disabled={loading}>
          {loading ? "Processing..." : "Submit Pattern"}
        </button>
      </div>
    </div>
  );
}
