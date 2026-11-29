/**
 * Examination Question Bank & Import/Export Manager
 */
const DEFAULT_QUESTIONS = [
  {
    topic: "Physics",
    question: "What is the approximate speed of light in a vacuum?",
    options: ["3 × 10⁶ m/s", "3 × 10⁸ m/s", "3 × 10⁵ km/h", "1.5 × 10⁸ m/s"],
    correct: 1
  },
  {
    topic: "Astronomy",
    question: "Which planet in our solar system has the most prominent ring system?",
    options: ["Jupiter", "Uranus", "Saturn", "Neptune"],
    correct: 2
  },
  {
    topic: "Chemistry",
    question: "What is the chemical symbol for Gold?",
    options: ["Gd", "Ag", "Go", "Au"],
    correct: 3
  },
  {
    topic: "Biology",
    question: "Which organelle is known as the powerhouse of the cell?",
    options: ["Mitochondrion", "Ribosome", "Golgi apparatus", "Lysosome"],
    correct: 0
  },
  {
    topic: "Computer Science",
    question: "In binary, what decimal number does 1010 represent?",
    options: ["8", "10", "12", "14"],
    correct: 1
  },
  {
    topic: "Mathematics",
    question: "What is the derivative of sin(x) with respect to x?",
    options: ["-cos(x)", "tan(x)", "cos(x)", "-sin(x)"],
    correct: 2
  },
  {
    topic: "Earth Science",
    question: "Which gas makes up approximately 78% of Earth's atmosphere?",
    options: ["Oxygen", "Carbon Dioxide", "Argon", "Nitrogen"],
    correct: 3
  },
  {
    topic: "Physics",
    question: "What is the SI unit of electrical resistance?",
    options: ["Ohm (Ω)", "Watt (W)", "Volt (V)", "Ampere (A)"],
    correct: 0
  },
  {
    topic: "Astronomy",
    question: "What is the name of the galaxy closest in size and proximity (major spiral) to the Milky Way?",
    options: ["Triangulum", "Andromeda", "Sombrero", "Whirlpool"],
    correct: 1
  },
  {
    topic: "Chemistry",
    question: "What is the pH value of pure neutral water at 25°C?",
    options: ["0", "5", "7", "14"],
    correct: 2
  },
  {
    topic: "Mathematics",
    question: "What is the sum of the interior angles of any triangle?",
    options: ["90°", "120°", "360°", "180°"],
    correct: 3
  },
  {
    topic: "Computer Science",
    question: "Which data structure operates on a Last-In, First-Out (LIFO) principle?",
    options: ["Stack", "Queue", "Linked List", "Hash Table"],
    correct: 0
  },
  {
    topic: "Biology",
    question: "Which pigment gives green plants their color and absorbs light for photosynthesis?",
    options: ["Carotene", "Chlorophyll", "Hemoglobin", "Melanin"],
    correct: 1
  },
  {
    topic: "Physics",
    question: "According to Newton's Second Law, Force equals mass multiplied by what?",
    options: ["Velocity", "Momentum", "Acceleration", "Displacement"],
    correct: 2
  },
  {
    topic: "General Knowledge",
    question: "Which layer of the Earth lies directly beneath the crust?",
    options: ["Inner Core", "Outer Core", "Lithosphere", "Mantle"],
    correct: 3
  }
];

const STORAGE_KEY = 'one_mark_earth_defender_questions_v1';

class QuestionManager {
  constructor() {
    this.questions = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      // Fallback if storage is blocked
    }
    return DEFAULT_QUESTIONS.map(q => ({ ...q, options: [...q.options] }));
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.questions));
    } catch (e) {
      // Ignore storage errors in restricted environments
    }
  }

  getAll() {
    return this.questions;
  }

  getShuffledDeck() {
    const copy = this.questions.map(q => ({ ...q, options: [...q.options] }));
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  addQuestion(q) {
    if (!q || !q.question || !Array.isArray(q.options) || q.options.length !== 4) {
      throw new Error('Invalid question format.');
    }
    const clean = {
      topic: (q.topic || 'Custom Exam').trim(),
      question: q.question.trim(),
      options: q.options.map(o => String(o).trim()),
      correct: Math.min(3, Math.max(0, Number(q.correct) || 0))
    };
    this.questions.push(clean);
    this.save();
    return clean;
  }

  deleteQuestion(index) {
    if (this.questions.length <= 1) {
      throw new Error('At least 1 question must remain in the bank.');
    }
    this.questions.splice(index, 1);
    this.save();
  }

  resetDefault() {
    this.questions = DEFAULT_QUESTIONS.map(q => ({ ...q, options: [...q.options] }));
    this.save();
  }

  importFromText(rawText, replace = false) {
    const text = rawText.trim();
    if (!text) throw new Error('Input is empty.');

    let imported = [];
    if (text.startsWith('[') || text.startsWith('{')) {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      imported = arr.map((item, idx) => {
        const opts = item.options || [item.a, item.b, item.c, item.d];
        if (!item.question || !Array.isArray(opts) || opts.length !== 4) {
          throw new Error(`Invalid JSON item at index ${idx}`);
        }
        let corr = item.correct;
        if (typeof corr === 'string') {
          corr = ['A', 'B', 'C', 'D'].indexOf(corr.trim().toUpperCase());
        }
        if (corr < 0 || corr > 3 || Number.isNaN(Number(corr))) {
          throw new Error(`Invalid correct answer at index ${idx}`);
        }
        return {
          topic: String(item.topic || 'Imported').trim(),
          question: String(item.question).trim(),
          options: opts.map(o => String(o).trim()),
          correct: Number(corr)
        };
      });
    } else {
      // Parse CSV lines: Question,OptionA,OptionB,OptionC,OptionD,CorrectLetter(A-D),Topic
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      for (let i = 0; i < lines.length; i++) {
        const cols = this.parseCSVLine(lines[i]);
        if (i === 0 && cols[0].toLowerCase() === 'question') continue;
        if (cols.length < 6) {
          throw new Error(`CSV line ${i + 1} needs at least 6 columns.`);
        }
        const letter = cols[5].trim().toUpperCase();
        let corr = ['A', 'B', 'C', 'D'].indexOf(letter);
        if (corr === -1 && ['0', '1', '2', '3'].includes(letter)) corr = Number(letter);
        if (corr === -1) {
          throw new Error(`CSV line ${i + 1}: Correct answer must be A, B, C, or D.`);
        }
        imported.push({
          question: cols[0],
          options: [cols[1], cols[2], cols[3], cols[4]],
          correct: corr,
          topic: cols[6] || 'Imported'
        });
      }
    }

    if (imported.length === 0) {
      throw new Error('No valid questions found.');
    }

    if (replace) {
      this.questions = imported;
    } else {
      this.questions = this.questions.concat(imported);
    }
    this.save();
    return imported.length;
  }

  parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  }
}

window.QuestionManager = QuestionManager;
