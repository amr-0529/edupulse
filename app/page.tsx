import Link from "next/link";
import { Brand } from "@/components/Brand";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LandingNavigation, GuidanceTopics } from "@/components/LandingInteractions";
import s from "./landing.module.css";

const steps = [
  ["01", "Tell your story.", "Create your account, verify your email, and share your background, interests, and goals."],
  ["02", "Find your connection.", "Explore mentor profiles and send a connection request to someone whose experience fits your goals."],
  ["03", "Move forward together.", "Once connected, exchange messages and request an available session. Your mentor confirms the time."],
];

const mentorPoints = [
  ["Guide in your area of expertise", "Bring your own perspective to the questions you know well."],
  ["Make time on your terms", "Publish your availability and review incoming session requests."],
  ["Start with a conversation", "A specific question and an honest answer can be a useful beginning."],
];

const questions = [
  ["Who is EduPulse for?", "EduPulse connects students looking for guidance with professionals willing to share their experience. Students can explore mentors around their interests and goals."],
  ["How do I connect with a mentor?", "Create and verify your account, complete your profile, and explore mentor profiles. Send a connection request explaining what you would like guidance with."],
  ["Can I book a session straight away?", "Your mentor must accept your connection request first. Then you can request one of their available times. A requested session still needs the mentor’s confirmation."],
  ["How do I become a mentor?", "Register as a mentor and complete your professional profile. Mentor profiles go through administrator review before approval."],
  ["Does mentorship guarantee a job?", "No. Mentoring provides guidance and perspective. Employment, internships, and academic outcomes are not guaranteed."],
];

export default function Home() {
  return (
    <div className={s.landing}>
      <a href="#landing-main" className={s.skip}>Skip to content</a>

      <header className={s.header} id="landing-header">
        <div className={`${s.wrap} ${s.headerInner}`}>
          <Brand />
          <LandingNavigation />
          <div className={s.headerActions}>
            <span className={s.themeControl}><ThemeToggle /></span>
            <Link href="/login" className={s.desktopLink}>Log in</Link>
            <Link href="/register" className={`${s.button} ${s.desktopLink}`}>Get started</Link>
          </div>
        </div>
      </header>

      <main id="landing-main" tabIndex={-1}>
        <div className={s.wrap}>
          <section className={s.hero} aria-labelledby="hero-title">
            <div className={s.heroCopy}>
              <p className={s.eyebrow}>The space between learning &amp; what’s next</p>
              <h1 id="hero-title">Big questions. Real guidance. <em>Your next step.</em></h1>
              <p className={s.intro}>You’re building your future. Connect with a professional who can help you find direction, work through challenges, and move forward with confidence.</p>

              <div className={s.actions}>
                <Link href="/register?role=student" className={s.button}>Find your mentor</Link>
                <Link href="/register?role=mentor" className={`${s.button} ${s.outline}`}>Become a mentor</Link>
              </div>

              <p className={s.heroFoot}>
                <span aria-hidden="true">✓</span> Mentor profiles reviewed before approval
              </p>
            </div>

            <aside className={s.stage} aria-labelledby="journey-overview-title">
              <div className={s.stageHead}>
                <span>Purposeful connections</span>
                <span>Student–professional mentoring</span>
              </div>

              <div className={s.preview}>
                <div className={s.previewHeader}>
                  <Brand />
                  <span className={s.pill}>Guidance that fits your goals</span>
                </div>

                <div className={s.previewBody}>
                  <p className={s.eyebrow}>Your mentoring journey</p>
                  <h2 id="journey-overview-title">A clear path forward.</h2>

                  <div className={s.learningNote}>
                    <span aria-hidden="true">1</span>
                    <div>
                      <strong>Explore approved mentors</strong>
                      <p>Find relevant experience, skills and areas of guidance.</p>
                    </div>
                  </div>

                  <div className={s.learningNote}>
                    <span aria-hidden="true">2</span>
                    <div>
                      <strong>Build a connection</strong>
                      <p>Introduce yourself and send a connection request.</p>
                    </div>
                  </div>

                  <div className={s.learningNote}>
                    <span aria-hidden="true">3</span>
                    <div>
                      <strong>Make time for progress</strong>
                      <p>Once connected, message your mentor and request an available session.</p>
                    </div>
                  </div>

                  <div className={s.session}>
                    <p className={s.sessionCaption}>Your goals. Their experience.</p>
                    <h3>Guidance starts with a connection.</h3>
                    <p>Session requests are confirmed by your mentor. Choose the support that matters to you.</p>
                    <div className={s.sessionBottom}>
                      <a href="#how-it-works" className={s.previewLink}>How EduPulse works</a>
                    </div>
                  </div>
                </div>
              </div>

              <p className={s.stageFoot}>Profiles, conversations and sessions in one place.</p>
            </aside>
          </section>

          <div className={s.guidanceStrip}>
            <p>Support for the questions that move you forward.</p>
            <span>Career direction</span>
            <span>Project feedback</span>
            <span>Industry insights</span>
          </div>

          <section className={s.section} id="guidance" tabIndex={-1} aria-labelledby="guidance-title">
            <div className={s.sectionIntro}>
              <div>
                <p className={s.eyebrow}>Start with what matters to you</p>
                <h2 className={s.title} id="guidance-title">You don’t need every answer. Just a place to start.</h2>
              </div>
              <p>Explore how mentoring can support your next step.</p>
            </div>
            <GuidanceTopics />
          </section>

          <section className={`${s.section} ${s.journey}`} id="how-it-works" tabIndex={-1} aria-labelledby="journey-title">
            <div className={s.journeyHeading}>
              <p className={s.eyebrow}>Simple steps. Meaningful connections.</p>
              <h2 className={s.title} id="journey-title">From “where do I start?” to “here’s my next step.”</h2>
              <p>A clear path from introducing yourself to having a useful conversation.</p>
            </div>

            <div className={s.journeyGrid}>
              {steps.map(([number, title, description]) => (
                <article className={s.journeyItem} key={number}>
                  <span className={s.stepNumber} aria-hidden="true">{number}</span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </section>
        </div>

        <section className={s.mentorBand} id="for-mentors" tabIndex={-1} aria-labelledby="mentor-title">
          <div className={`${s.wrap} ${s.mentorInner}`}>
            <div>
              <p className={s.eyebrow}>For the people who’ve been there</p>
              <h2 id="mentor-title">Your experience could be someone else’s <em>turning point.</em></h2>
              <p className={s.mentorDescription}>Share what you’ve learned. Help a student see the possibilities beyond their coursework.</p>
              <Link href="/register?role=mentor" className={`${s.button} ${s.lime}`}>Join as a mentor</Link>
            </div>

            <div className={s.mentorPoints}>
              {mentorPoints.map(([title, description]) => (
                <article key={title}>
                  <span aria-hidden="true">✓</span>
                  <div><h3>{title}</h3><p>{description}</p></div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <div className={s.wrap}>
          <section className={`${s.section} ${s.faqSection}`} id="questions" tabIndex={-1} aria-labelledby="faq-title">
            <div>
              <p className={s.eyebrow}>A little more clarity</p>
              <h2 className={s.title} id="faq-title">Before you take the next step.</h2>
              <p>A few things to know about getting started with EduPulse.</p>
            </div>

            <div className={s.faq}>
              {questions.map(([question, answer]) => (
                <details key={question}><summary>{question}</summary><p>{answer}</p></details>
              ))}
            </div>
          </section>

          <section className={s.finalCta} aria-labelledby="cta-title">
            <div>
              <h2 id="cta-title">Your next chapter can start with a conversation.</h2>
              <p>Bring your questions. Find someone to learn from.</p>
            </div>
            <Link href="/register?role=student" className={s.button}>Find your mentor</Link>
          </section>
        </div>
      </main>

      <footer className={s.footer}>
        <div className={s.wrap}>
          <div className={s.footerMain}>
            <div>
              <Brand />
              <p>Connecting academic learning with professional experience, one conversation at a time.</p>
            </div>
            <nav className={s.footerLinks} aria-label="Footer navigation">
              <a href="#how-it-works">How it works</a>
              <a href="#for-mentors">For mentors</a>
              <a href="#questions">Questions</a>
              <Link href="/login">Log in</Link>
            </nav>
          </div>

          <div className={s.footerBottom}>
            <span>EduPulse · Student–Professional Mentoring Platform</span>
            <span>Group 70 · The Open University of Sri Lanka</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
