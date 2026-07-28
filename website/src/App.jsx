import { useEffect } from 'react'

// Change this one value when your Chrome Web Store / direct download link is ready.
const DOWNLOAD_URL = 'https://chromewebstore.google.com/detail/jofjkajchleffpaieoemelamfapddnbk?utm_source=item-share-cb'
const image = (name) => `${import.meta.env.BASE_URL}images/${name}`
const logo = image('Noteflix.png')
// Put your second product screenshot in public/images, then update this path if needed.
const youtubeWorkspace = image('panel.png')
const notesWorkspace = image('all-notes.png')

function DownloadButton({ inverse = false }) {
  return <a className={`download ${inverse ? 'download--inverse' : ''}`} href={DOWNLOAD_URL} target="_blank" rel="noreferrer">
    <span>Download for Chrome</span><span className="arrow">↗</span>
  </a>
}

function BrowserCard() {
  return <div className="browser-card reveal">
    <div className="browser-bar"><i/><i/><i/><span>noteflix.app / your ideas, in motion</span></div>
    <div className="browser-body">
      <p className="eyebrow">Your intelligent sidekick</p>
      <h2>Never lose a<br />note-taking moment.</h2>
      <div className="mini-lines"><b/><b/><b/></div>
      <div className="cursor">✦</div>
    </div>
  </div>
}

function Laptop({ className = '', image, alt }) {
  return <div className={`laptop ${className} reveal`}>
    <div className="laptop-screen"><img src={image} alt={alt} /></div>
    <div className="laptop-base" />
  </div>
}

export default function App() {
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add('is-visible')
    }), { threshold: 0.12 })
    document.querySelectorAll('.reveal').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let frame
    const updateScrollMotion = () => {
      const root = document.documentElement
      const top = window.scrollY
      const height = document.documentElement.scrollHeight - window.innerHeight
      root.style.setProperty('--scroll-y', `${top}px`)
      root.style.setProperty('--scroll-progress', `${Math.min(top / height, 1)}`)
      root.style.setProperty('--orb-one-y', `${top * -0.12}px`)
      root.style.setProperty('--orb-two-y', `${top * -0.075}px`)
      root.style.setProperty('--orb-three-y', `${top * -0.16}px`)
      frame = undefined
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(updateScrollMotion) }
    updateScrollMotion()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  return <main>
    <div className="scroll-progress" aria-hidden="true"/>
    <div className="orb orb-one"/><div className="orb orb-two"/><div className="orb orb-three"/>
    <nav className="nav"><a href="#top" className="brand"><img src={logo} alt=""/>Noteflix</a><div className="nav-links"><a href="#how-it-works">How it works</a><a href="#features">Features</a><DownloadButton /></div></nav>

    <section id="top" className="hero">
      <div className="hero-logo"><img src={logo} alt="Noteflix icon"/></div>
      <p className="hero-kicker">THE YOUTUBE NOTE-TAKING EXTENSION</p>
      <h1>Let your ideas<br /><em>play on.</em></h1>
      <p className="hero-copy">Capture the thought before it disappears. Noteflix keeps every spark connected to the video that inspired it.</p>
      <DownloadButton />
      <a className="scroll-cue" href="#how-it-works"><span/>Explore the flow</a>
    </section>

    <section id="how-it-works" className="intro section-grid">
      <BrowserCard />
      <div className="copy-block reveal">
        <p className="eyebrow">Made for moving minds</p>
        <h2>Great ideas don’t wait<br />for the right tab.</h2>
        <p>With the Noteflix extension, capture thoughts the second they appear — without breaking your flow.</p>
        <p>Save key points, quick reminders, quotes, and links while you browse. Your notes stay organized, effortless to revisit, and ready when inspiration returns.</p>
        <a href="#features" className="text-link">See how it works <span>↓</span></a>
      </div>
    </section>

    <section id="features" className="feature feature--first">
      <div className="feature-copy reveal"><p className="eyebrow">01 — Seamless</p><h2>Built right into<br />YouTube.</h2><p>Noteflix fits naturally into your YouTube experience. One click installs the extension, then it’s there exactly when you need it — without disrupting the video you’re watching.</p><p>No switching tabs. No losing focus. Just watch, note, and keep going.</p></div>
      <Laptop className="laptop--right" image={youtubeWorkspace} alt="Noteflix working alongside a YouTube video" />
    </section>

    <section className="feature feature--reverse">
      <Laptop className="laptop--left" image={notesWorkspace} alt="Noteflix notes library" />
      <div className="feature-copy reveal"><p className="eyebrow">02 — Organized</p><h2>All your notes<br />in one place.</h2><p>Keep every idea connected directly to the videos it came from. Whether it was a helpful tutorial, an important lecture point, or a quote worth saving, Noteflix makes it easy to find again.</p><p>Open your notes, revisit the video, and pick up exactly where you left off.</p></div>
    </section>

    <section className="quote reveal"><span>“</span><p>Capture it now.<br /><strong>Build on it later.</strong></p></section>

    <footer className="footer">
      <div className="footer-copy reveal"><p className="eyebrow">Ready when you are</p><h2>Start learning without<br /><em>interruptions.</em></h2><p className="footer-note">A tiny extension for the moments that make a big difference.</p></div>
      <div className="footer-cta reveal"><img src={logo} alt="Noteflix"/><DownloadButton inverse /></div>
      <a className="back-top" href="#top">↑ Back to top</a>
    </footer>
  </main>
}
