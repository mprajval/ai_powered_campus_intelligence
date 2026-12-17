import { useEffect, useMemo, useState } from "react";
import { CampusApiService } from "../services/campusApi";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  Code2,
  Compass,
  Crown,
  Database,
  Download,
  GraduationCap,
  Lightbulb,
  RefreshCw,
  Rocket,
  Shield,
  Sparkles,
  Target,
  Trophy,
  TrendingUp,
  Cloud,
  BookOpen,
  Zap,
} from "lucide-react";

type CareerId =
  | "ai"
  | "fullstack"
  | "data"
  | "cybersecurity"
  | "cloud"
  | "mobile";

type Scores = Record<CareerId, number>;

type Option = {
  label: string;
  description: string;
  scores: Partial<Scores>;
};

type Question = {
  id: number;
  section: string;
  title: string;
  subtitle: string;
  options: Option[];
};

const careers: Record<
  CareerId,
  {
    name: string;
    tagline: string;
    description: string;
    icon: typeof Brain;
    skills: string[];
    technologies: string[];
    projects: string[];
    strengths: string[];
    improvements: string[];
    color: string;
  }
> = {
  ai: {
    name: "AI / ML Engineer",
    tagline: "Build intelligent systems",
    description:
      "Explore machine learning, intelligent automation and systems that learn from data.",
    icon: Brain,
    skills: ["Python", "Mathematics", "Machine Learning", "Deep Learning"],
    technologies: ["Python", "NumPy", "Pandas", "Scikit-learn", "TensorFlow"],
    projects: ["Student performance predictor", "Image classification system", "AI-powered chatbot"],
    strengths: ["Analytical thinking", "Curiosity", "Problem solving"],
    improvements: ["Mathematical foundations", "Model evaluation", "Practical ML projects"],
    color: "#A78BFA",
  },
  fullstack: {
    name: "Full Stack Developer",
    tagline: "Build complete digital products",
    description:
      "Create interactive applications, powerful APIs and complete web experiences.",
    icon: Code2,
    skills: ["Programming", "Frontend", "Backend", "Database Design"],
    technologies: ["JavaScript", "TypeScript", "React", "Python", "FastAPI", "PostgreSQL"],
    projects: ["Campus management platform", "E-commerce application", "Real-time collaboration app"],
    strengths: ["Building products", "Creative thinking", "Practical coding"],
    improvements: ["System design", "API security", "Deployment"],
    color: "#38BDF8",
  },
  data: {
    name: "Data Scientist",
    tagline: "Turn data into decisions",
    description:
      "Discover patterns, analyse information and develop data-driven solutions.",
    icon: Database,
    skills: ["Statistics", "Data Analysis", "Visualisation", "Machine Learning"],
    technologies: ["Python", "SQL", "Pandas", "Power BI", "Matplotlib"],
    projects: ["Student analytics dashboard", "Sales forecasting", "Data visualisation platform"],
    strengths: ["Analytical thinking", "Pattern recognition", "Research"],
    improvements: ["Statistics", "Data storytelling", "Advanced SQL"],
    color: "#34D399",
  },
  cybersecurity: {
    name: "Cybersecurity Engineer",
    tagline: "Protect the digital world",
    description:
      "Understand vulnerabilities, protect systems and strengthen digital security.",
    icon: Shield,
    skills: ["Networking", "Linux", "Security Fundamentals", "Threat Analysis"],
    technologies: ["Python", "Linux", "Wireshark", "Networking", "Security Tools"],
    projects: ["Secure authentication system", "Network monitoring tool", "Security awareness platform"],
    strengths: ["Investigation", "Attention to detail", "Logical thinking"],
    improvements: ["Networking fundamentals", "Security protocols", "Practical labs"],
    color: "#F87171",
  },
  cloud: {
    name: "Cloud / DevOps Engineer",
    tagline: "Power scalable infrastructure",
    description:
      "Build, deploy and maintain reliable applications and cloud infrastructure.",
    icon: Cloud,
    skills: ["Linux", "Cloud Computing", "Automation", "Networking"],
    technologies: ["AWS", "Docker", "Git", "Linux", "Kubernetes", "CI/CD"],
    projects: ["Automated deployment pipeline", "Cloud-hosted application", "Infrastructure monitoring"],
    strengths: ["Systems thinking", "Automation", "Troubleshooting"],
    improvements: ["Cloud architecture", "Containerisation", "Infrastructure as code"],
    color: "#60A5FA",
  },
  mobile: {
    name: "Mobile App Developer",
    tagline: "Build experiences on the move",
    description:
      "Create useful mobile applications with engaging interfaces and reliable functionality.",
    icon: Rocket,
    skills: ["Programming", "UI Design", "APIs", "Application Development"],
    technologies: ["React Native", "JavaScript", "TypeScript", "Firebase", "REST APIs"],
    projects: ["Student companion app", "Fitness tracking app", "Campus navigation app"],
    strengths: ["Creativity", "User empathy", "Product building"],
    improvements: ["Mobile architecture", "App performance", "Testing"],
    color: "#FBBF24",
  },
};

const questions: Question[] = [
  {
    id: 1,
    section: "Interest Discovery",
    title: "What excites you the most?",
    subtitle: "Choose the activity you would enjoy exploring.",
    options: [
      { label: "Building intelligent systems", description: "AI, ML and automation", scores: { ai: 3, data: 1 } },
      { label: "Creating websites and applications", description: "Frontend and backend development", scores: { fullstack: 3, mobile: 2 } },
      { label: "Finding patterns in information", description: "Analytics and data discovery", scores: { data: 3, ai: 1 } },
      { label: "Protecting digital systems", description: "Security and ethical hacking", scores: { cybersecurity: 3, cloud: 1 } },
      { label: "Building cloud infrastructure", description: "Deployment and scalable systems", scores: { cloud: 3, cybersecurity: 1 } },
      { label: "Developing mobile experiences", description: "Apps and interactive products", scores: { mobile: 3, fullstack: 1 } },
    ],
  },
  {
    id: 2,
    section: "Interest Discovery",
    title: "Which project would you choose?",
    subtitle: "Imagine you have a free weekend to build something.",
    options: [
      { label: "An AI assistant", description: "A system that answers questions intelligently", scores: { ai: 3, fullstack: 1 } },
      { label: "A complete web platform", description: "Login, dashboard, database and APIs", scores: { fullstack: 3, cloud: 1 } },
      { label: "A data insights dashboard", description: "Discover trends from a large dataset", scores: { data: 3, ai: 1 } },
      { label: "A security monitoring tool", description: "Identify suspicious network activity", scores: { cybersecurity: 3, cloud: 1 } },
      { label: "An automated deployment system", description: "Deploy applications reliably", scores: { cloud: 3, fullstack: 1 } },
      { label: "A useful smartphone application", description: "Solve an everyday problem through an app", scores: { mobile: 3, fullstack: 1 } },
    ],
  },
  {
    id: 3,
    section: "Interest Discovery",
    title: "Which technology would you love to explore?",
    subtitle: "Choose the area that attracts your curiosity.",
    options: [
      { label: "Machine Learning and neural networks", description: "Intelligent algorithms", scores: { ai: 3, data: 1 } },
      { label: "React and modern web frameworks", description: "Interactive web products", scores: { fullstack: 3, mobile: 1 } },
      { label: "SQL and data visualisation", description: "Working with information", scores: { data: 3, fullstack: 1 } },
      { label: "Network security and cryptography", description: "Digital protection", scores: { cybersecurity: 3 } },
      { label: "Cloud platforms and containers", description: "Infrastructure and automation", scores: { cloud: 3 } },
      { label: "Mobile frameworks", description: "Android and iOS development", scores: { mobile: 3 } },
    ],
  },
  {
    id: 4,
    section: "Technical Strengths",
    title: "Which activity feels most natural to you?",
    subtitle: "Think about how you approach technical challenges.",
    options: [
      { label: "Finding logical patterns", description: "Reasoning through complex problems", scores: { ai: 2, data: 2, cybersecurity: 1 } },
      { label: "Writing code to build features", description: "Turning ideas into working software", scores: { fullstack: 3, mobile: 2 } },
      { label: "Analysing numbers and results", description: "Understanding what data reveals", scores: { data: 3, ai: 1 } },
      { label: "Investigating how systems work", description: "Finding weaknesses and root causes", scores: { cybersecurity: 3, cloud: 1 } },
      { label: "Configuring and automating systems", description: "Making infrastructure reliable", scores: { cloud: 3 } },
    ],
  },
  {
    id: 5,
    section: "Technical Strengths",
    title: "How comfortable are you with mathematics?",
    subtitle: "There is no wrong answer. Choose honestly.",
    options: [
      { label: "I enjoy advanced mathematical concepts", description: "I like equations, models and abstraction", scores: { ai: 3, data: 2 } },
      { label: "I am comfortable with logical mathematics", description: "I can work with programming logic", scores: { fullstack: 2, cybersecurity: 2, cloud: 1 } },
      { label: "I prefer practical coding over mathematics", description: "I learn best by building", scores: { fullstack: 3, mobile: 3 } },
      { label: "I am still developing my mathematics", description: "I am willing to improve gradually", scores: { mobile: 1, fullstack: 1, cybersecurity: 1 } },
    ],
  },
  {
    id: 6,
    section: "Technical Strengths",
    title: "When your code fails, what do you do first?",
    subtitle: "Choose the approach that best describes you.",
    options: [
      { label: "Study the logic and algorithm", description: "Understand why the result is incorrect", scores: { ai: 2, data: 2, fullstack: 1 } },
      { label: "Inspect the application and API", description: "Trace how components communicate", scores: { fullstack: 3, mobile: 2 } },
      { label: "Inspect the data and output", description: "Look for inconsistencies and patterns", scores: { data: 3, ai: 1 } },
      { label: "Investigate permissions and vulnerabilities", description: "Look for security problems", scores: { cybersecurity: 3 } },
      { label: "Inspect the environment and logs", description: "Check services and infrastructure", scores: { cloud: 3 } },
    ],
  },
  {
    id: 7,
    section: "Working Style",
    title: "What kind of work environment do you prefer?",
    subtitle: "Imagine your ideal technical workday.",
    options: [
      { label: "Researching new technologies", description: "Experimenting and discovering", scores: { ai: 3, data: 1 } },
      { label: "Building features with a team", description: "Creating products together", scores: { fullstack: 3, mobile: 2 } },
      { label: "Exploring datasets and reports", description: "Finding useful insights", scores: { data: 3 } },
      { label: "Investigating and securing systems", description: "Solving security challenges", scores: { cybersecurity: 3 } },
      { label: "Managing systems and automation", description: "Improving reliability and deployment", scores: { cloud: 3 } },
    ],
  },
  {
    id: 8,
    section: "Working Style",
    title: "Which responsibility would you enjoy?",
    subtitle: "Choose the responsibility that sounds most rewarding.",
    options: [
      { label: "Training intelligent models", description: "Improving model performance", scores: { ai: 3, data: 1 } },
      { label: "Designing complete application features", description: "Creating user-facing functionality", scores: { fullstack: 3, mobile: 2 } },
      { label: "Preparing meaningful reports", description: "Communicating data insights", scores: { data: 3 } },
      { label: "Performing security assessments", description: "Testing and improving security", scores: { cybersecurity: 3 } },
      { label: "Keeping applications available", description: "Monitoring and automating infrastructure", scores: { cloud: 3 } },
    ],
  },
  {
    id: 9,
    section: "Working Style",
    title: "How do you prefer to learn a new technology?",
    subtitle: "Select your most natural learning approach.",
    options: [
      { label: "Understand the theory first", description: "Read concepts and experiment", scores: { ai: 2, data: 2 } },
      { label: "Build a small working application", description: "Learn through implementation", scores: { fullstack: 2, mobile: 2 } },
      { label: "Study examples and analyse results", description: "Compare information and patterns", scores: { data: 3 } },
      { label: "Experiment in a controlled lab", description: "Test security and system behaviour", scores: { cybersecurity: 3, cloud: 1 } },
      { label: "Follow deployment and automation tutorials", description: "Learn by operating systems", scores: { cloud: 3 } },
    ],
  },
  {
    id: 10,
    section: "Career Ambitions",
    title: "What would make you proud five years from now?",
    subtitle: "Think about the impact you want to create.",
    options: [
      { label: "Creating intelligent products", description: "Developing AI-driven solutions", scores: { ai: 3 } },
      { label: "Launching a successful software product", description: "Building applications used by people", scores: { fullstack: 3, mobile: 2 } },
      { label: "Helping organisations make better decisions", description: "Using data to solve business problems", scores: { data: 3 } },
      { label: "Protecting important digital systems", description: "Improving digital safety", scores: { cybersecurity: 3 } },
      { label: "Building reliable global infrastructure", description: "Powering applications at scale", scores: { cloud: 3 } },
    ],
  },
  {
    id: 11,
    section: "Career Ambitions",
    title: "Which achievement matters most to you?",
    subtitle: "Choose what motivates you.",
    options: [
      { label: "Publishing an intelligent AI project", description: "Demonstrating advanced problem solving", scores: { ai: 3 } },
      { label: "Building a product from scratch", description: "Taking an idea to a working application", scores: { fullstack: 3, mobile: 2 } },
      { label: "Discovering an important data insight", description: "Finding something others overlooked", scores: { data: 3 } },
      { label: "Finding and fixing a critical vulnerability", description: "Making technology safer", scores: { cybersecurity: 3 } },
      { label: "Deploying a scalable application", description: "Making a system reliable in production", scores: { cloud: 3 } },
    ],
  },
  {
    id: 12,
    section: "Career Ambitions",
    title: "How do you want to start your career?",
    subtitle: "Choose the direction you would like to explore first.",
    options: [
      { label: "AI and machine learning projects", description: "Build a foundation in intelligent systems", scores: { ai: 3, data: 1 } },
      { label: "Software development internships", description: "Create and ship applications", scores: { fullstack: 3, mobile: 2 } },
      { label: "Data analytics projects", description: "Build analytical and reporting skills", scores: { data: 3 } },
      { label: "Security labs and certifications", description: "Practise security fundamentals", scores: { cybersecurity: 3 } },
      { label: "Cloud and DevOps projects", description: "Learn deployment and infrastructure", scores: { cloud: 3 } },
      { label: "Mobile application internships", description: "Develop mobile products", scores: { mobile: 3 } },
    ],
  },
];

const sections = [
  { name: "Interest Discovery", start: 0, end: 3 },
  { name: "Technical Strengths", start: 3, end: 6 },
  { name: "Working Style", start: 6, end: 9 },
  { name: "Career Ambitions", start: 9, end: 12 },
];

const initialScores = (): Scores => ({
  ai: 0,
  fullstack: 0,
  data: 0,
  cybersecurity: 0,
  cloud: 0,
  mobile: 0,
});

const STORAGE_KEY = "campusiq-career-assessment-v1";

type SavedAssessment = {
  answers: number[];
  completedAt: string;
};

function CareerAssessmentPage() {
  const [started, setStarted] = useState(false);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<number[]>(Array(12).fill(-1));
  const [resultVisible, setResultVisible] = useState(false);
  const [savedResult, setSavedResult] = useState<SavedAssessment | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;

      const parsed = JSON.parse(raw) as SavedAssessment;
      if (
        Array.isArray(parsed.answers) &&
        parsed.answers.length === 12 &&
        parsed.answers.every((v) => Number.isInteger(v) && v >= 0 && v < 6) &&
        typeof parsed.completedAt === "string"
      ) {
        setSavedResult(parsed);
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    void new CampusApiService().careerResults()
      .then((results) => {
        if (results.length > 0 && !savedResult) {
          // Backend results exist; the existing local export remains available separately.
        }
      })
      .catch(() => undefined);
  }, []);

  const scores = useMemo(() => {
    const result = initialScores();

    answers.forEach((answerIndex, questionIndex) => {
      if (answerIndex < 0) return;
      const option = questions[questionIndex]?.options[answerIndex];
      if (!option) return;

      Object.entries(option.scores).forEach(([career, points]) => {
        result[career as CareerId] += points ?? 0;
      });
    });

    return result;
  }, [answers]);

  const rankedCareers = useMemo(() => {
    const total = Object.values(scores).reduce((sum, value) => sum + value, 0);

    return (Object.keys(careers) as CareerId[])
      .map((id) => ({
        id,
        ...careers[id],
        points: scores[id],
        match: total > 0 ? Math.round((scores[id] / total) * 100) : 0,
      }))
      .sort((a, b) => b.points - a.points);
  }, [scores]);

  const answeredCount = answers.filter((value) => value >= 0).length;
  const progress = (answeredCount / questions.length) * 100;
  const question = questions[current];
  const section = sections.find(
    (item) => current >= item.start && current < item.end
  )!;

  const chooseAnswer = (index: number) => {
    setAnswers((old) => old.map((value, i) => i === current ? index : value));
  };

  const finishAssessment = () => {
    if (answeredCount !== 12) return;

    const result: SavedAssessment = {
      answers,
      completedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
    } catch {
      // Results remain available for the current session.
    }

    setSavedResult(result);
    setResultVisible(true);
    const answersByCareer = (Object.keys(careers) as CareerId[]).map((careerId) => ({
      career: careers[careerId].name,
      points: String(scores[careerId]),
    }));
    void new CampusApiService().careerAssessment(answersByCareer).catch(() => {
      // The local assessment remains available when the API is unavailable.
    });
  };

  const resetAssessment = () => {
    setAnswers(Array(12).fill(-1));
    setCurrent(0);
    setResultVisible(false);
    setStarted(true);
  };

  const exportResult = () => {
    const text = [
      "CAMPUSIQ CAREER ASSESSMENT",
      `Completed: ${new Date().toLocaleDateString()}`,
      "",
      ...rankedCareers.slice(0, 3).map((career, index) =>
        `${index + 1}. ${career.name} — ${career.match}% match indicator`
      ),
      "",
      "Note: These are rule-based indicative scores, not validated aptitude or employment predictions.",
    ].join("\n");

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "CampusIQ-Career-Assessment.txt";
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      link.remove();
      URL.revokeObjectURL(url);
    }, 1000);
  };

  if (resultVisible) {
    return (
      <div className="ca-page">
        <div className="ca-result-shell">
          <motion.div
            className="ca-result-header"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <span className="ca-eyebrow"><Trophy size={15} /> YOUR CAREER DISCOVERY REPORT</span>
            <div className="ca-result-lion">🦁</div>
            <h1>Your next chapter <span>starts here.</span></h1>
            <p>Sheru Bhai has analysed your answers. Explore your strongest career matches.</p>
          </motion.div>

          <div className="ca-results-grid">
            {rankedCareers.slice(0, 3).map((career, index) => {
              const Icon = career.icon;
              return (
                <motion.article
                  key={career.id}
                  className={`ca-career-result ca-rank-${index + 1}`}
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.12 }}
                >
                  <div className="ca-result-rank">#{index + 1} MATCH</div>
                  <div className="ca-result-career-icon" style={{ color: career.color }}>
                    <Icon size={26} />
                  </div>
                  <h2>{career.name}</h2>
                  <p>{career.tagline}</p>
                  <div className="ca-match-number">{career.match}%</div>
                  <span className="ca-match-caption">Share of scored career points</span>
                  <div className="ca-match-track">
                    <div style={{ width: `${career.match}%`, background: career.color }} />
                  </div>
                  <p className="ca-result-description">{career.description}</p>
                </motion.article>
              );
            })}
          </div>

          <section className="ca-detail-panel">
            <div className="ca-section-heading">
              <div>
                <span className="ca-eyebrow">YOUR STRONGEST MATCH</span>
                <h2>{rankedCareers[0].name}</h2>
                <p>{rankedCareers[0].description}</p>
              </div>
              <Sparkles size={25} />
            </div>

            <div className="ca-detail-columns">
              <div>
                <h3><CheckCircle2 size={17} /> Potential strengths</h3>
                {rankedCareers[0].strengths.map((item) => (
                  <div className="ca-detail-item" key={item}>{item}</div>
                ))}
              </div>
              <div>
                <h3><TrendingUp size={17} /> Areas to develop</h3>
                {rankedCareers[0].improvements.map((item) => (
                  <div className="ca-detail-item" key={item}>{item}</div>
                ))}
              </div>
            </div>
          </section>

          <section className="ca-detail-panel">
            <div className="ca-section-heading">
              <div>
                <span className="ca-eyebrow">YOUR LEARNING TOOLKIT</span>
                <h2>Technologies to explore</h2>
              </div>
              <Code2 size={23} />
            </div>
            <div className="ca-chip-list">
              {rankedCareers[0].technologies.map((item) => (
                <span className="ca-chip" key={item}>{item}</span>
              ))}
            </div>
          </section>

          <section className="ca-detail-panel">
            <div className="ca-section-heading">
              <div>
                <span className="ca-eyebrow">BUILD YOUR PORTFOLIO</span>
                <h2>Project ideas for your journey</h2>
              </div>
              <Rocket size={23} />
            </div>
            <div className="ca-project-list">
              {rankedCareers[0].projects.map((item, index) => (
                <div className="ca-project-item" key={item}>
                  <span>0{index + 1}</span>
                  <strong>{item}</strong>
                  <ChevronRight size={17} />
                </div>
              ))}
            </div>
          </section>

          <section className="ca-roadmap-panel">
            <span className="ca-eyebrow"><Crown size={15} /> SHERU BHAI'S RECOMMENDED ROADMAP</span>
            <h2>Your Zero-to-Hero starting plan</h2>
            <div className="ca-roadmap-list">
              {[
                ["Foundation", "Learn the core programming and technical fundamentals."],
                ["Skill Building", `Start learning ${rankedCareers[0].skills.slice(0, 2).join(" and ")}.`],
                ["Practical Projects", "Build two small projects and publish your work."],
                ["Portfolio", "Document your projects and create a professional portfolio."],
                ["Career Preparation", "Practise problem solving, resume writing and interviews."],
              ].map(([title, description], index) => (
                <div className="ca-roadmap-row" key={title}>
                  <div className="ca-roadmap-number">{index + 1}</div>
                  <div><strong>{title}</strong><p>{description}</p></div>
                </div>
              ))}
            </div>
          </section>

          <div className="ca-result-actions">
            <button className="ca-primary-button" onClick={exportResult}>
              <Download size={17} /> Download My Report
            </button>
            <button className="ca-secondary-button" onClick={resetAssessment}>
              <RefreshCw size={17} /> Retake Assessment
            </button>
          </div>

          <p className="ca-disclaimer">
            This is an indicative, rule-based career exploration tool. Scores represent
            the distribution of points from your selected answers. They are not
            validated aptitude scores or guarantees of career success.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="ca-page">
      <AnimatePresence mode="wait">
        {!started ? (
          <motion.main
            key="welcome"
            className="ca-welcome"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
          >
            <div className="ca-welcome-glow" />
            <div className="ca-welcome-content">
              <span className="ca-eyebrow"><Sparkles size={16} /> HERO WORLD • CAREER DISCOVERY</span>
              <div className="ca-welcome-lion">🦁</div>
              <h1>Discover your <span>future.</span></h1>
              <p>
                Every great career begins with understanding yourself.
                Answer a few questions and let Sheru Bhai help you explore your direction.
              </p>
              <div className="ca-welcome-stats">
                <div><strong>12</strong><span>Questions</span></div>
                <div><strong>4</strong><span>Assessment stages</span></div>
                <div><strong>6</strong><span>Career paths</span></div>
              </div>
              <button
                className="ca-primary-button ca-start-button"
                onClick={() => setStarted(true)}
              >
                START MY ASSESSMENT <ArrowRight size={18} />
              </button>
              {savedResult && (
                <button
                  className="ca-secondary-button"
                  onClick={() => {
                    setAnswers(savedResult.answers);
                    setStarted(true);
                    setResultVisible(true);
                  }}
                >
                  <BookOpen size={16} /> View My Previous Result
                </button>
              )}
              <span className="ca-welcome-note">
                No right or wrong answers. Just answer honestly.
              </span>
            </div>
          </motion.main>
        ) : (
          <motion.main
            key="questions"
            className="ca-question-shell"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <header className="ca-question-header">
              <button
                className="ca-exit-button"
                onClick={() => setStarted(false)}
              >
                <ArrowLeft size={17} /> Exit assessment
              </button>
              <span className="ca-eyebrow">CAMPUSIQ CAREER ASSESSMENT</span>
              <span className="ca-question-count">
                {current + 1} / {questions.length}
              </span>
            </header>

            <div className="ca-progress-track">
              <motion.div
                className="ca-progress-fill"
                animate={{ width: `${((current + 1) / questions.length) * 100}%` }}
              />
            </div>

            <div className="ca-section-tabs">
              {sections.map((item, index) => {
                const active = current >= item.start && current < item.end;
                const completed = answeredCount >= item.end;
                return (
                  <div
                    className={`ca-section-tab ${active ? "active" : ""} ${completed ? "completed" : ""}`}
                    key={item.name}
                  >
                    <span>{completed ? "✓" : `0${index + 1}`}</span>
                    <small>{item.name}</small>
                  </div>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.section
                key={current}
                className="ca-question-content"
                initial={{ opacity: 0, x: 22 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -22 }}
                transition={{ duration: 0.22 }}
              >
                <div className="ca-question-icon">
                  {current < 3 ? <Compass /> : current < 6 ? <Brain /> : current < 9 ? <Lightbulb /> : <Target />}
                </div>
                <span className="ca-eyebrow">{section.name.toUpperCase()}</span>
                <h1>{question.title}</h1>
                <p>{question.subtitle}</p>

                <div className="ca-options">
                  {question.options.map((option, index) => {
                    const selected = answers[current] === index;
                    return (
                      <button
                        type="button"
                        key={option.label}
                        className={`ca-option ${selected ? "selected" : ""}`}
                        onClick={() => chooseAnswer(index)}
                      >
                        <span className="ca-option-radio">
                          {selected && <span />}
                        </span>
                        <span className="ca-option-text">
                          <strong>{option.label}</strong>
                          <small>{option.description}</small>
                        </span>
                        <ChevronRight size={18} className="ca-option-arrow" />
                      </button>
                    );
                  })}
                </div>
              </motion.section>
            </AnimatePresence>

            <footer className="ca-question-footer">
              <button
                className="ca-secondary-button"
                disabled={current === 0}
                onClick={() => setCurrent((old) => Math.max(0, old - 1))}
              >
                <ArrowLeft size={16} /> Previous
              </button>
              <span>{answeredCount} of 12 answered</span>
              {current === 11 ? (
                <button
                  className="ca-primary-button"
                  disabled={answeredCount !== 12}
                  onClick={finishAssessment}
                >
                  VIEW MY RESULTS <Trophy size={16} />
                </button>
              ) : (
                <button
                  className="ca-primary-button"
                  disabled={answers[current] < 0}
                  onClick={() => setCurrent((old) => Math.min(11, old + 1))}
                >
                  NEXT QUESTION <ArrowRight size={16} />
                </button>
              )}
            </footer>
          </motion.main>
        )}
      </AnimatePresence>
    </div>
  );
}

export default CareerAssessmentPage;
