import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  BriefcaseBusiness,
  CheckCircle2,
  Crown,
  GraduationCap,
  Layers,
  Rocket,
  Shield,
  Sparkles,
  Target,
  TrendingUp,
  XCircle,
  Clock3,
  BookOpen,
  Code2,
  Trophy,
  Compass,
  RefreshCw,
} from "lucide-react";

type CareerPath = "zero" | "hero" | null;

const heroFeatures = [
  { icon: Target, title: "Clear Career Path", description: "Discover the career that matches your interests and strengths." },
  { icon: Code2, title: "Real Skills & Projects", description: "Build practical skills through guided learning and projects." },
  { icon: BriefcaseBusiness, title: "Internships & Jobs", description: "Prepare for internships, interviews and job opportunities." },
  { icon: TrendingUp, title: "Higher Opportunities", description: "Track your progress and develop industry-relevant abilities." },
  { icon: Crown, title: "Become Industry Ready", description: "Turn your learning into a career-ready portfolio." },
];

const zeroFeatures = [
  { icon: Target, title: "No Clear Goal", description: "You may not know which career direction to follow yet." },
  { icon: Clock3, title: "Procrastination", description: "Learning and preparation keep getting postponed." },
  { icon: XCircle, title: "Missed Opportunities", description: "You may overlook internships, projects and opportunities." },
  { icon: TrendingUp, title: "Stagnant Growth", description: "Without a plan, it becomes difficult to measure progress." },
  { icon: Shield, title: "Average Results", description: "Your potential may remain unexplored without consistent action." },
];

const heroSteps = [
  { number: "01", title: "Discover Yourself", description: "Identify your interests, strengths and preferred career direction.", icon: Compass },
  { number: "02", title: "Choose Your Career", description: "Explore software development, AI, data science, cybersecurity and more.", icon: Target },
  { number: "03", title: "Build Your Skills", description: "Follow a structured roadmap and practise essential technologies.", icon: Brain },
  { number: "04", title: "Create Real Projects", description: "Build projects that demonstrate your practical abilities.", icon: Code2 },
  { number: "05", title: "Become Placement Ready", description: "Prepare your resume, DSA, aptitude and interview skills.", icon: Trophy },
];

function CareerHubPage() {
  const navigate = useNavigate();
  const [selectedPath, setSelectedPath] = useState<CareerPath>(null);

  const features = selectedPath === "hero" ? heroFeatures : zeroFeatures;

  return (
    <div className="career-hub">
      <AnimatePresence mode="wait">
        {!selectedPath ? (
          <motion.main
            key="choice"
            className="career-choice-screen"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.45 }}
          >
            <div className="career-background-glow career-red-glow" />
            <div className="career-background-glow career-blue-glow" />

            <header className="career-intro">
              <div className="career-eyebrow">
                <Rocket size={16} />
                CAREER HUB
              </div>

              <h1>
                CHOOSE <span>YOUR PATH</span>
              </h1>

              <p className="career-subtitle">
                Your career journey starts with a single decision.
              </p>

              <p className="career-description">
                Will you stay in the comfort of today, or step into the
                world of growth and success?
              </p>
            </header>

            <div className="career-world-stage">

              {/* ZERO WORLD */}

              <section className="career-world career-zero-world">
                <div className="career-portal career-zero-portal">
                  <div className="career-portal-inner">
                    <span className="career-portal-small">THE</span>
                    <h2>ZERO</h2>
                    <span className="career-portal-world">WORLD</span>
                  </div>
                </div>

                <div className="career-world-features">
                  {zeroFeatures.map((feature, index) => {
                    const Icon = feature.icon;
                    return (
                      <motion.div
                        className="career-feature career-zero-feature"
                        key={feature.title}
                        initial={{ opacity: 0, x: -25 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.2 + index * 0.1 }}
                      >
                        <Icon size={18} />
                        <span>{feature.title}</span>
                      </motion.div>
                    );
                  })}
                </div>

                <div className="career-lost-student">
                  <span>◉</span>
                  <small>WITHOUT DIRECTION</small>
                </div>

                <button
                  className="career-choice-button career-zero-button"
                  onClick={() => setSelectedPath("zero")}
                >
                  <span>🔴</span>
                  CHOOSE ZERO
                  <ArrowRight size={20} />
                </button>

                <p className="career-world-caption career-zero-caption">
                  Stay in the comfort zone...
                </p>
              </section>

              {/* CENTRAL SHERU BHAI */}

              <section className="career-sheru-center">
                <div className="career-sheru-aura" />

                <motion.div
                  className="career-sheru-character"
                  animate={{ y: [0, -10, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                >
                  <div className="career-sheru-crown">
                    <Crown size={22} />
                  </div>

                  <div className="career-sheru-face">🦁</div>

                  <div className="career-sheru-name">
                    SHERU BHAI
                  </div>

                  <div className="career-sheru-badge">
                    YOUR CAREER GUIDE
                  </div>
                </motion.div>

                <div className="career-pill-choice">
                  <span className="career-red-pill">🔴</span>
                  <span className="career-pill-text">ONE DECISION</span>
                  <span className="career-blue-pill">🔵</span>
                </div>

                <div className="career-sheru-quote">
                  "Your future is built by the choices you make today."
                </div>
              </section>

              {/* HERO WORLD */}

              <section className="career-world career-hero-world">
                <div className="career-portal career-hero-portal">
                  <div className="career-portal-inner">
                    <span className="career-portal-small">THE</span>
                    <h2>HERO</h2>
                    <span className="career-portal-world">WORLD</span>
                    <span className="career-hero-stars">✦ ✦ ✦</span>
                  </div>
                </div>

                <div className="career-world-features career-hero-features">
                  {heroFeatures.map((feature, index) => {
                    const Icon = feature.icon;
                    return (
                      <motion.div
                        className="career-feature career-hero-feature"
                        key={feature.title}
                        initial={{ opacity: 0, x: 25 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.2 + index * 0.1 }}
                      >
                        <Icon size={18} />
                        <span>{feature.title}</span>
                      </motion.div>
                    );
                  })}
                </div>

                <div className="career-hero-destination">
                  <GraduationCap size={34} />
                  <small>YOUR FUTURE STARTS HERE</small>
                </div>

                <button
                  className="career-choice-button career-hero-button"
                  onClick={() => setSelectedPath("hero")}
                >
                  <span>🔵</span>
                  CHOOSE HERO
                  <ArrowRight size={20} />
                </button>

                <p className="career-world-caption career-hero-caption">
                  Step into the path of growth, skills and success!
                </p>
              </section>
            </div>

            <div className="career-bottom-message">
              <Sparkles size={15} />
              THE CHOICE IS YOURS. THE JOURNEY STARTS NOW.
              <Sparkles size={15} />
            </div>
            <section className="career-evolution-entry">
              <div>
                <span>ENGINEER EVOLUTION</span>
                <p>Explore the journey from engineering student to technology professional.</p>
              </div>
              <button
                type="button"
                onClick={() => navigate("/engineer-evolution")}
              >
                <Sparkles size={16} />
                Explore Engineer Evolution
              </button>
            </section>
          </motion.main>
        ) : (
          <motion.main
            key={selectedPath}
            className={`career-selected-screen career-${selectedPath}-selected`}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
          >
            <div className="career-selected-glow" />

            <button
              className="career-back-button"
              onClick={() => setSelectedPath(null)}
            >
              <ArrowLeft size={17} />
              Change My Path
            </button>

            <div className="career-selected-heading">
              <span className="career-eyebrow">
                <Sparkles size={15} />
                CAMPUSIQ CAREER JOURNEY
              </span>

              {selectedPath === "hero" ? (
                <>
                  <h1>WELCOME TO <span>HERO WORLD</span></h1>
                  <p>Your journey from beginner to career-ready starts here.</p>
                </>
              ) : (
                <>
                  <h1>WELCOME TO <span>ZERO WORLD</span></h1>
                  <p>This is a chance to recognise what is holding you back.</p>
                </>
              )}
            </div>

            {selectedPath === "hero" ? (
              <>
                <div className="career-hero-welcome">
                  <div className="career-welcome-lion">🦁</div>
                  <div>
                    <h2>Ready to become a Hero?</h2>
                    <p>
                      Sheru Bhai will guide you through every step.
                      No confusion. No random learning. Just a structured journey.
                    </p>
                  </div>
                </div>

                <h2 className="career-roadmap-title">
                  YOUR ZERO-TO-HERO ROADMAP
                </h2>

                <div className="career-roadmap">
                  {heroSteps.map((step, index) => {
                    const Icon = step.icon;
                    return (
                      <motion.div
                        className="career-roadmap-step"
                        key={step.number}
                        initial={{ opacity: 0, y: 18 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.12 }}
                      >
                        <div className="career-step-icon">
                          <Icon size={23} />
                        </div>
                        <div className="career-step-number">{step.number}</div>
                        <div className="career-step-content">
                          <h3>{step.title}</h3>
                          <p>{step.description}</p>
                        </div>
                        <CheckCircle2 size={19} className="career-step-check" />
                      </motion.div>
                    );
                  })}
                </div>

                <div className="career-next-action">
                  <div>
                    <h3>First mission: Discover your career path</h3>
                    <p>Start by identifying the career you want to pursue.</p>
                  </div>
                  <button onClick={() => navigate("/career/assessment")}>
                    START MY JOURNEY <ArrowRight size={17} />
                  </button>
                </div>
              </>
            ) : (
              <div className="career-zero-reflection">
                <div className="career-zero-icon">🧭</div>
                <h2>Every Hero Starts Somewhere.</h2>
                <p>
                  Not knowing your direction today does not mean you have
                  failed. You can learn, grow and change your path.
                </p>
                <div className="career-zero-realisation">
                  <Sparkles size={20} />
                  <span>
                    Your current situation does not define your future.
                    Your next decision can change it.
                  </span>
                </div>
                <button onClick={() => setSelectedPath("hero")}>
                  CHANGE MY PATH — ENTER HERO WORLD
                  <ArrowRight size={18} />
                </button>
              </div>
            )}

            <div className="career-switch-footer">
              <RefreshCw size={14} />
              You can change your path whenever you are ready.
            </div>
          </motion.main>
        )}
      </AnimatePresence>
    </div>
  );
}

export default CareerHubPage;
