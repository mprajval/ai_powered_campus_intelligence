import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  GraduationCap,
  Pause,
  Play,
  RefreshCw,
  Rocket,
  Sparkles,
  Target,
  Trophy,
  Users,
  X,
  Zap,
} from "lucide-react";

type Stage = {
  id: number;
  year: string;
  title: string;
  subtitle: string;
  location: string;
  character: string;
  chapter: string;
  narration: string;
  story: string;
  milestones: string[];
  skills: string[];
  challenge: string;
  achievement: string;
  icon: typeof GraduationCap;
  scene: string;
};

const stages: Stage[] = [
  {
    id: 1,
    year: "FIRST YEAR",
    title: "The Beginning",
    subtitle: "Every great journey starts with a single step.",
    location: "The College Campus",
    character: "🎒",
    chapter: "CHAPTER 01 — THE BEGINNING",
    narration:
      "A new campus. New faces. A thousand possibilities. The journey of an engineer begins with curiosity.",
    story:
      "You walk through the college gates for the first time. You don't know exactly what lies ahead, but you know that something extraordinary could begin here.",
    milestones: [
      "Discover engineering and computer science",
      "Build programming fundamentals",
      "Learn C or Python basics",
      "Understand mathematics and logic",
      "Make friends and join student communities",
    ],
    skills: ["Programming basics", "Logical thinking", "Communication", "Time management"],
    challenge: "Find your direction in a completely new environment.",
    achievement: "You have taken the first step towards becoming an engineer.",
    icon: GraduationCap,
    scene: "campus",
  },
  {
    id: 2,
    year: "SECOND YEAR",
    title: "The Awakening",
    subtitle: "Curiosity becomes knowledge. Knowledge becomes skill.",
    location: "The Coding Lab",
    character: "💻",
    chapter: "CHAPTER 02 — THE AWAKENING",
    narration:
      "The screen lights up. The first program runs. Every error becomes a lesson, and every solved problem builds confidence.",
    story:
      "You move beyond basic syntax. Data structures, algorithms, databases and web development introduce you to the real world of software.",
    milestones: [
      "Build strong programming fundamentals",
      "Learn Data Structures and Algorithms",
      "Understand DBMS and computer networks",
      "Explore web or app development",
      "Build your first useful project",
    ],
    skills: ["Python or Java", "DSA", "SQL", "Git and GitHub", "Web development"],
    challenge: "Stay consistent when concepts become difficult.",
    achievement: "You are no longer just learning code. You are learning to solve problems.",
    icon: Code2,
    scene: "coding",
  },
  {
    id: 3,
    year: "THIRD YEAR",
    title: "The Transformation",
    subtitle: "The learner becomes a builder.",
    location: "The Innovation Lab",
    character: "🚀",
    chapter: "CHAPTER 03 — THE TRANSFORMATION",
    narration:
      "Ideas turn into prototypes. Teams become stronger. Hackathons, internships and projects turn knowledge into experience.",
    story:
      "You begin building things that solve real problems. You collaborate, experiment, fail, improve and learn how technology works beyond the classroom.",
    milestones: [
      "Choose a technical specialisation",
      "Build substantial portfolio projects",
      "Participate in hackathons",
      "Apply for internships",
      "Contribute to GitHub and teamwork",
    ],
    skills: ["Specialisation", "Project development", "APIs", "Teamwork", "Problem solving"],
    challenge: "Turn theoretical knowledge into working solutions.",
    achievement: "You have become a creator, not just a learner.",
    icon: Rocket,
    scene: "innovation",
  },
  {
    id: 4,
    year: "FINAL YEAR",
    title: "The Final Battle",
    subtitle: "Preparation meets opportunity.",
    location: "The Placement Arena",
    character: "🎓",
    chapter: "CHAPTER 04 — THE FINAL BATTLE",
    narration:
      "The final year arrives. Every concept, project and late-night practice session becomes part of your preparation.",
    story:
      "You refine your resume, practise aptitude, solve interview problems and explain your projects. Graduation is near, and new opportunities await.",
    milestones: [
      "Strengthen DSA and core CS subjects",
      "Prepare aptitude and reasoning",
      "Complete resume and portfolio",
      "Practise technical and HR interviews",
      "Apply for placements and graduate",
    ],
    skills: ["Interview preparation", "Communication", "DSA", "Resume writing", "Technical fundamentals"],
    challenge: "Handle uncertainty and perform under pressure.",
    achievement: "You are ready to step beyond the college gates.",
    icon: Trophy,
    scene: "placement",
  },
  {
    id: 5,
    year: "FIRST JOB",
    title: "The Rise",
    subtitle: "From academic projects to real-world impact.",
    location: "The Technology Workplace",
    character: "👨‍💻",
    chapter: "CHAPTER 05 — THE RISE",
    narration:
      "The first day at work. New responsibilities. Real users. Real systems. Your engineering journey enters a new chapter.",
    story:
      "You work with experienced teams, understand production systems, write maintainable code and discover that learning never truly stops.",
    milestones: [
      "Understand professional workflows",
      "Work with real codebases",
      "Collaborate with engineering teams",
      "Improve code quality and system design",
      "Build professional confidence",
    ],
    skills: ["Professional communication", "System design", "Testing", "Collaboration", "Continuous learning"],
    challenge: "Adapt to real-world responsibilities and expectations.",
    achievement: "You have entered the professional world of engineering.",
    icon: BriefcaseBusiness,
    scene: "workplace",
  },
  {
    id: 6,
    year: "THE FUTURE",
    title: "Beyond Limits",
    subtitle: "An engineer does not stop evolving.",
    location: "The Innovation Skyline",
    character: "👑",
    chapter: "CHAPTER 06 — BEYOND LIMITS",
    narration:
      "The journey that began with curiosity has become a lifetime of possibilities. Now you can build, lead, innovate and create opportunities for others.",
    story:
      "You explore leadership, entrepreneurship, research, advanced technology or new ventures. The path is yours to create.",
    milestones: [
      "Develop leadership abilities",
      "Explore entrepreneurship and innovation",
      "Mentor other learners",
      "Keep learning emerging technologies",
      "Create solutions with meaningful impact",
    ],
    skills: ["Leadership", "Innovation", "Strategic thinking", "Entrepreneurship", "Mentorship"],
    challenge: "Keep growing when there is no predefined path.",
    achievement: "You understand that becoming an engineer is a journey, not a destination.",
    icon: Award,
    scene: "future",
  },
];

const currentStageStorage = "campusiq-engineer-evolution-stage";

type CinematicExperienceProps = {
  stage: Stage;
  stageIndex: number;
  progress: number;
  isPlaying: boolean;
  fullscreenUnavailable: boolean;
  onPrevious: () => void;
  onTogglePlayback: () => void;
  onNext: () => void;
  onRestart: () => void;
  onExit: () => void;
};

function CinematicExperience({
  stage,
  stageIndex,
  progress,
  isPlaying,
  fullscreenUnavailable,
  onPrevious,
  onTogglePlayback,
  onNext,
  onRestart,
  onExit,
}: CinematicExperienceProps) {
  const [controlsVisible, setControlsVisible] = useState(true);
  const controlsTimer = useRef<number | null>(null);

  const revealControls = () => {
    setControlsVisible(true);
    if (controlsTimer.current !== null) {
      window.clearTimeout(controlsTimer.current);
    }
    controlsTimer.current = window.setTimeout(
      () => setControlsVisible(false),
      4000
    );
  };

  useEffect(() => {
    revealControls();
    return () => {
      if (controlsTimer.current !== null) {
        window.clearTimeout(controlsTimer.current);
      }
    };
  }, []);

  return (
    <div
      className="ee-cinematic"
      role="dialog"
      aria-modal="true"
      aria-label="Engineer Evolution cinematic experience"
      onPointerMove={revealControls}
      onClick={revealControls}
      onFocusCapture={revealControls}
    >
      <div className="ee-cinematic-scene">
        <AnimatePresence mode="sync">
          <motion.div
            className={`ee-cinematic-environment ee-cinematic-environment-${stage.scene}`}
            key={stage.scene}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.03 }}
            transition={{ duration: 1.1, ease: "easeInOut" }}
          />
        </AnimatePresence>
        <div className="ee-cinematic-light" />
        <div className="ee-cinematic-horizon" />
        <div className="ee-cinematic-particles" aria-hidden="true">
          {Array.from({ length: 14 }, (_, index) => (
            <motion.span
              key={index}
              style={{
                left: `${5 + ((index * 19) % 90)}%`,
                top: `${12 + ((index * 23) % 70)}%`,
              }}
              animate={{
                y: [0, -18 - (index % 4) * 7, 0],
                opacity: [0.12, 0.8, 0.12],
                scale: [0.7, 1.15, 0.7],
              }}
              transition={{
                duration: 3 + (index % 3),
                repeat: Infinity,
                delay: index * 0.1,
              }}
            />
          ))}
        </div>

        <div className="ee-cinematic-topbar">
          <div className="ee-cinematic-brand">
            <Sparkles size={17} />
            <span>ENGINEER EVOLUTION</span>
          </div>
          <div className="ee-cinematic-progress">
            <span aria-live="polite">
              CHAPTER 0{stage.id} <i>/</i> 06
            </span>
            <div
              className="ee-cinematic-progress-track"
              role="progressbar"
              aria-label="Journey progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
            >
              <span style={{ width: `${progress}%` }} />
            </div>
          </div>
          <button
            className="ee-cinematic-exit"
            type="button"
            onClick={onExit}
            aria-label="Exit journey"
          >
            <X size={17} />
            <span>EXIT JOURNEY</span>
          </button>
        </div>

        <AnimatePresence mode="sync">
          <motion.div
            className="ee-cinematic-story"
            key={stage.id}
            initial={{ opacity: 0, y: 30, scale: 1.03 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.98 }}
            transition={{ duration: 0.8, ease: "easeInOut" }}
          >
            <span className="ee-cinematic-chapter">{stage.chapter}</span>
            <h1>{stage.title}</h1>
            <p>{stage.subtitle}</p>
          </motion.div>
        </AnimatePresence>

        <div className="ee-cinematic-character-position">
          <motion.div
            className="ee-cinematic-character"
            aria-label="The engineer in making"
            animate={{ y: [0, -12, 0], rotate: [0, 1, 0, -1, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <div className="ee-cinematic-character-aura" />
            <span aria-hidden="true">🧑‍💻</span>
            <small>THE ENGINEER IN MAKING</small>
          </motion.div>
        </div>

        <AnimatePresence mode="sync">
          <motion.blockquote
            className="ee-cinematic-caption"
            key={`caption-${stage.id}`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.55 }}
          >
            {stage.narration}
          </motion.blockquote>
        </AnimatePresence>

        {fullscreenUnavailable && (
          <div className="ee-fullscreen-notice" role="status">
            Fullscreen is unavailable. Your cinematic journey continues here.
          </div>
        )}

        <motion.nav
          className="ee-cinematic-controls"
          aria-label="Cinematic playback controls"
          initial={{ opacity: 0, y: 12 }}
          animate={{
            opacity: controlsVisible ? 1 : 0,
            y: controlsVisible ? 0 : 8,
          }}
          transition={{ duration: 0.25 }}
          style={{ pointerEvents: controlsVisible ? "auto" : "none" }}
        >
          <button
            type="button"
            className="ee-cinematic-control"
            onClick={onPrevious}
            disabled={stageIndex === 0}
            aria-label="Previous chapter"
            title="Previous chapter"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            className="ee-cinematic-control ee-cinematic-play"
            onClick={onTogglePlayback}
            aria-label={isPlaying ? "Pause journey" : "Resume journey"}
          >
            {isPlaying ? <Pause size={18} /> : <Play size={18} />}
            <span>{isPlaying ? "PAUSE" : "RESUME"}</span>
          </button>
          <button
            type="button"
            className="ee-cinematic-control"
            onClick={onNext}
            disabled={stageIndex === stages.length - 1}
            aria-label="Next chapter"
            title="Next chapter"
          >
            <ChevronRight size={20} />
          </button>
          <button
            type="button"
            className="ee-cinematic-control ee-cinematic-restart"
            onClick={onRestart}
            aria-label="Restart journey"
          >
            <RefreshCw size={17} />
            <span>RESTART</span>
          </button>
        </motion.nav>
      </div>
    </div>
  );
}

function EngineerEvolutionPage() {
  const [stageIndex, setStageIndex] = useState(() => {
    try {
      const stored = localStorage.getItem(currentStageStorage);
      const index = stored === null ? 0 : Number(stored);
      return Number.isInteger(index) && index >= 0 && index < stages.length
        ? index
        : 0;
    } catch {
      return 0;
    }
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [cinematicMode, setCinematicMode] = useState(false);
  const [fullscreenUnavailable, setFullscreenUnavailable] = useState(false);
  const [playbackVersion, setPlaybackVersion] = useState(0);
  const [showDetails, setShowDetails] = useState(false);
  const [showMilestones, setShowMilestones] = useState(false);

  const stage = stages[stageIndex];
  const progress = ((stageIndex + 1) / stages.length) * 100;

  useEffect(() => {
    try {
      localStorage.setItem(currentStageStorage, String(stageIndex));
    } catch {
      // The journey remains usable without browser storage.
    }
  }, [stageIndex]);

  useEffect(() => {
    if (!isPlaying) return;

    const timer = window.setTimeout(() => {
      if (stageIndex >= stages.length - 2) {
        setStageIndex(stages.length - 1);
        setIsPlaying(false);
      } else {
        setStageIndex(stageIndex + 1);
      }
    }, 9000);

    return () => window.clearTimeout(timer);
  }, [isPlaying, playbackVersion, stageIndex]);

  useEffect(() => {
    if (!cinematicMode) return;

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsPlaying(false);
        setCinematicMode(false);
      }
    };
    const handleFullscreenError = () => setFullscreenUnavailable(true);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        exitJourney();
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("fullscreenerror", handleFullscreenError);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("fullscreenerror", handleFullscreenError);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [cinematicMode]);

  useEffect(() => {
    if (!cinematicMode) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousDocumentOverflow = document.documentElement.style.overflow;
    const appRoot = document.getElementById("root");
    const previousAriaHidden = appRoot?.getAttribute("aria-hidden") ?? null;
    const previouslyInert = appRoot?.hasAttribute("inert") ?? false;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    appRoot?.setAttribute("inert", "");
    appRoot?.setAttribute("aria-hidden", "true");

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousDocumentOverflow;
      if (appRoot) {
        if (previouslyInert) {
          appRoot.setAttribute("inert", "");
        } else {
          appRoot.removeAttribute("inert");
        }
        if (previousAriaHidden === null) {
          appRoot.removeAttribute("aria-hidden");
        } else {
          appRoot.setAttribute("aria-hidden", previousAriaHidden);
        }
      }
    };
  }, [cinematicMode]);

  const selectStage = (index: number) => {
    setStageIndex(Math.max(0, Math.min(stages.length - 1, index)));
    setShowDetails(false);
    setShowMilestones(false);
  };

  const resetJourney = () => {
    setIsPlaying(false);
    selectStage(0);
  };

  const startJourney = () => {
    setFullscreenUnavailable(false);
    if (typeof document.documentElement.requestFullscreen === "function") {
      try {
        void document.documentElement
          .requestFullscreen()
          .catch(() => setFullscreenUnavailable(true));
      } catch {
        setFullscreenUnavailable(true);
      }
    } else {
      setFullscreenUnavailable(true);
    }
    selectStage(0);
    setPlaybackVersion((version) => version + 1);
    setIsPlaying(true);
    setCinematicMode(true);
  };

  const exitJourney = () => {
    setIsPlaying(false);
    setCinematicMode(false);
    if (document.fullscreenElement) {
      try {
        void document
          .exitFullscreen()
          .catch(() => setFullscreenUnavailable(true));
      } catch {
        setFullscreenUnavailable(true);
      }
    }
  };

  const restartCinematicJourney = () => {
    selectStage(0);
    setPlaybackVersion((version) => version + 1);
    setIsPlaying(true);
  };

  const Icon = stage.icon;

  const journeyLabel = useMemo(
    () => `${stageIndex + 1} of ${stages.length} chapters`,
    [stageIndex]
  );

  return (
    <>
    <main className="ee-page">
      <header className="ee-topbar">
        <div className="ee-brand">
          <div className="ee-brand-icon"><Sparkles size={19} /></div>
          <div>
            <span>CAMPUSIQ EXPERIENCE</span>
            <strong>ENGINEER EVOLUTION</strong>
          </div>
        </div>
        <div className="ee-topbar-right">
          <span className="ee-film-label">A CINEMATIC JOURNEY</span>
          <span className="ee-chapter-count">{journeyLabel}</span>
        </div>
      </header>

      <section className="ee-intro">
        <span className="ee-kicker"><Zap size={14} /> THE MAKING OF AN ENGINEER</span>
        <h1>Every engineer has a <span>story.</span></h1>
        <p>
          From the first day of college to building the future.
          Experience the journey, one chapter at a time.
        </p>
        <button
          className="ee-start-journey"
          type="button"
          onClick={startJourney}
        >
          <Play size={17} fill="currentColor" />
          START JOURNEY
          <ArrowRight size={17} />
        </button>
      </section>

      <section className="ee-cinema">
        <div className={`ee-scene ee-scene-${stage.scene}`}>
          <div className="ee-sky-glow" />
          <div className="ee-stars ee-stars-one" />
          <div className="ee-stars ee-stars-two" />
          <div className="ee-moon" />

          <div className="ee-scene-heading">
            <span>{stage.chapter}</span>
            <strong>{stage.location}</strong>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              className="ee-scene-art"
              key={stage.id}
              initial={{ opacity: 0, scale: 1.08, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -12 }}
              transition={{ duration: 0.8, ease: "easeInOut" }}
            >
              <div className="ee-scene-orbit ee-orbit-one" />
              <div className="ee-scene-orbit ee-orbit-two" />
              <div className="ee-scene-platform">
                <div className="ee-platform-light" />
              </div>
              <motion.div
                className="ee-character"
                animate={{
                  y: [0, -8, 0],
                  rotate: [0, 1, 0, -1, 0],
                }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              >
                <div className="ee-character-aura" />
                <div className="ee-character-emoji">{stage.character}</div>
                <div className="ee-character-caption">THE ENGINEER IN MAKING</div>
              </motion.div>

              <div className="ee-scene-particles">
                {Array.from({ length: 12 }, (_, i) => (
                  <motion.span
                    key={i}
                    className="ee-particle"
                    style={{
                      left: `${8 + ((i * 17) % 85)}%`,
                      top: `${15 + ((i * 23) % 65)}%`,
                    }}
                    animate={{
                      y: [0, -25 - (i % 4) * 8, 0],
                      opacity: [0.2, 1, 0.2],
                      scale: [0.7, 1.2, 0.7],
                    }}
                    transition={{
                      duration: 2.5 + (i % 3),
                      repeat: Infinity,
                      delay: i * 0.12,
                    }}
                  />
                ))}
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="ee-scene-footer">
            <span>{stage.year}</span>
            <span>CHAPTER 0{stage.id}</span>
          </div>
          <div className="ee-scene-vignette" />
        </div>

        <div className="ee-cinema-controls">
          <button
            className="ee-control-button"
            onClick={() => selectStage(stageIndex - 1)}
            disabled={stageIndex === 0}
            aria-label="Previous chapter"
          >
            <ChevronLeft size={19} />
          </button>

          <button
            className="ee-play-button"
            onClick={() => {
              if (stageIndex === stages.length - 1 && !isPlaying) {
                selectStage(0);
              }
              setIsPlaying((value) => !value);
            }}
          >
            {isPlaying ? <Pause size={18} /> : <Play size={18} />}
            {isPlaying ? "PAUSE JOURNEY" : "PLAY CINEMATIC JOURNEY"}
          </button>

          <button
            className="ee-control-button"
            onClick={() => {
              setIsPlaying(false);
              selectStage(stageIndex + 1);
            }}
            disabled={stageIndex === stages.length - 1}
            aria-label="Next chapter"
          >
            <ChevronRight size={19} />
          </button>
        </div>

        <div className="ee-progress-wrap">
          <div className="ee-progress-labels">
            <span>JOURNEY PROGRESS</span>
            <strong>{Math.round(progress)}%</strong>
          </div>
          <div className="ee-progress-track">
            <motion.div
              className="ee-progress-fill"
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
        </div>
      </section>

      <section className="ee-story">
        <div className="ee-story-main">
          <div className="ee-story-kicker">
            <span>0{stage.id}</span>
            <span>{stage.year}</span>
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={stage.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35 }}
            >
              <h2>{stage.title}</h2>
              <h3>{stage.subtitle}</h3>
              <blockquote>“{stage.narration}”</blockquote>
              <p>{stage.story}</p>
            </motion.div>
          </AnimatePresence>

          <div className="ee-story-actions">
            <button
              className="ee-action-primary"
              onClick={() => setShowDetails((value) => !value)}
            >
              <BookOpen size={16} />
              {showDetails ? "HIDE CHAPTER DETAILS" : "EXPLORE THIS CHAPTER"}
              <ChevronDown size={15} />
            </button>
            <button
              className="ee-action-secondary"
              onClick={() => setShowMilestones((value) => !value)}
            >
              <Target size={16} />
              {showMilestones ? "HIDE MILESTONES" : "VIEW MILESTONES"}
            </button>
          </div>
        </div>

        <aside className="ee-achievement">
          <div className="ee-achievement-icon"><Icon size={25} /></div>
          <span>CHAPTER ACHIEVEMENT</span>
          <p>{stage.achievement}</p>
          <div className="ee-achievement-line" />
          <small>THE JOURNEY CONTINUES</small>
        </aside>
      </section>

      <AnimatePresence>
        {showDetails && (
          <motion.section
            className="ee-expand-panel"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div className="ee-expand-grid">
              <div>
                <span className="ee-panel-kicker">THE CHALLENGE</span>
                <h3>{stage.challenge}</h3>
              </div>
              <div>
                <span className="ee-panel-kicker">SKILLS TO DEVELOP</span>
                <div className="ee-skill-list">
                  {stage.skills.map((skill) => (
                    <span key={skill}>{skill}</span>
                  ))}
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showMilestones && (
          <motion.section
            className="ee-expand-panel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <span className="ee-panel-kicker">YOUR CHAPTER MILESTONES</span>
            <div className="ee-milestone-list">
              {stage.milestones.map((milestone, index) => (
                <div className="ee-milestone" key={milestone}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <p>{milestone}</p>
                  <CheckCircle2 size={17} />
                </div>
              ))}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <section className="ee-timeline-section">
        <div className="ee-section-heading">
          <div>
            <span className="ee-kicker">THE COMPLETE EVOLUTION</span>
            <h2>Six chapters. One journey.</h2>
          </div>
          <button className="ee-reset-button" onClick={resetJourney}>
            <RefreshCw size={14} /> Restart
          </button>
        </div>

        <div className="ee-timeline">
          {stages.map((item, index) => {
            const active = stageIndex === index;
            const completed = stageIndex > index;
            const TimelineIcon = item.icon;

            return (
              <button
                type="button"
                key={item.id}
                className={`ee-timeline-item ${active ? "active" : ""} ${completed ? "completed" : ""}`}
                onClick={() => {
                  setIsPlaying(false);
                  selectStage(index);
                }}
              >
                <span className="ee-timeline-node">
                  {completed ? <CheckCircle2 size={17} /> : <TimelineIcon size={17} />}
                </span>
                <span className="ee-timeline-text">
                  <small>{item.year}</small>
                  <strong>{item.title}</strong>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="ee-finale">
        <div className="ee-finale-glow" />
        <span className="ee-kicker"><Sparkles size={14} /> YOUR STORY IS STILL BEING WRITTEN</span>
        <h2>The degree is just the beginning.</h2>
        <p>
          An engineer is not defined only by a qualification,
          but by the problems they solve and the impact they create.
        </p>
        <div className="ee-finale-actions">
          <button className="ee-action-primary" onClick={resetJourney}>
            <RefreshCw size={16} /> EXPERIENCE AGAIN
          </button>
        </div>
      </section>

      <footer className="ee-footer">
        <span>CAMPUSIQ</span>
        <span>LEARN. BUILD. EVOLVE.</span>
      </footer>
    </main>
    {cinematicMode &&
      createPortal(
        <CinematicExperience
          stage={stage}
          stageIndex={stageIndex}
          progress={progress}
          isPlaying={isPlaying}
          fullscreenUnavailable={fullscreenUnavailable}
          onPrevious={() => selectStage(stageIndex - 1)}
          onTogglePlayback={() => setIsPlaying((playing) => !playing)}
          onNext={() => selectStage(stageIndex + 1)}
          onRestart={restartCinematicJourney}
          onExit={exitJourney}
        />,
        document.body
      )}
    </>
  );
}

export default EngineerEvolutionPage;
