import React from 'react';
import { Mic, Calendar, MapPin, Users, ArrowRight, ExternalLink, Mail, Copy, Check } from 'lucide-react';

const img = (file, ext = 'webp') => `${import.meta.env.BASE_URL}talks/${file}.${ext}`;
const SPEAK_MAILTO = 'mailto:vamsivarmapenmatsa@gmail.com?subject=Speaking%20invitation&body=Event%3A%0ADate%3A%0ALocation%3A%0AAudience%20size%3A%0ATopic%20of%20interest%3A';

const TOPICS = [
  'Agentic AI in regulated environments',
  'The harness layer: governance, safety and operational controls for AI agents',
  'From AI experiment to enterprise-scale deployment',
  'Multi-model review: a different model for the maker and the checker',
  'Observability and SRE for LLM platforms on Azure',
  'Enterprise AI adoption: ambassadors, hackathons and culture',
];

const FORMATS = ['Keynote', 'Conference talk', 'Meetup session', 'Workshop', 'Panel', 'Internal tech talk'];

const SHORT_BIO =
  'Vamsi Penmetsa is an AI Systems Architect at EPAM in Warsaw, specialising in agentic AI in regulated environments, AI platform governance, Azure, SRE/DevOps and LLM infrastructure. He opened the Engineering stage on Day 1 of WAWTech 2026 and is an EPAM AI Ambassador and Microsoft Copilot Champion.';

const LONG_BIO =
  SHORT_BIO +
  ' He has conducted 200+ technical interviews across Azure, SRE, DevOps, Python and AWS, and organised the EPAM AI Hackathon 2025. Drawing on EPAM’s work with enterprise clients, he speaks on what it takes to run AI agents where compliance is non-negotiable: guardrails that don’t kill velocity, compliance automation, and the path from proof of concept to production.';

const GALLERY = [
  { file: 'wawtech-dslr-title-wide', alt: 'Full house at WAWTech 2026 Engineering stage — The Harness Layer title slide with Vamsi Penmetsa speaker card and audience visible', caption: 'Opening the Engineering stage · 300+ in the room' },
  { file: 'wawtech-pro-stage-wide', alt: 'Wide stage view at WAWTech 2026 — Vamsi Penmetsa presenting the From LLM to Agentic AI slide with the full audience wearing headsets in the foreground', caption: 'Full house — WAWTech Engineering stage' },
  { file: 'wawtech-pro-presenting-banner', alt: 'Vamsi Penmetsa on stage at WAWTech 2026 with the WAWTech banner and speaker column beside him', caption: 'On the WAWTech Engineering stage' },
  { file: 'wawtech-pro-with-speaker-col', alt: 'Vamsi Penmetsa presenting at WAWTech 2026 beside the speaker column showing VAMSI PENMETSA · AI Systems Architect @ EPAM', caption: 'The Harness Layer · AI Systems Architect @ EPAM' },
  { file: 'wawtech-pro-llm-audience', alt: 'Vamsi Penmetsa presenting the From LLM to Agentic AI: each step adds one thing slide at WAWTech 2026 with the full audience visible', caption: 'From LLM to agentic AI: each step adds one thing' },
  { file: 'wawtech-pro-qa-portrait', alt: 'Vamsi Penmetsa engaged in conversation at the Q&A board after the WAWTech 2026 talk', caption: 'Post-talk Q&A — deep in conversation' },
  { file: 'wawtech-pro-qa-close', alt: 'Close portrait of Vamsi Penmetsa at the Q&A board, talking with attendees after the WAWTech 2026 talk', caption: 'Q&A — answering audience questions' },
  { file: 'cloudyna-room', alt: 'Audience at the Cloudyna Meetup Warszawa watching the talk', caption: 'Cloudyna Meetup Warszawa — evening session' },
];

function CopyBio({ label, text }) {
  const [copied, setCopied] = React.useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="bg-white rounded-2xl p-6 border border-gray-100">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-bold uppercase tracking-widest text-ali-blue-dark">{label}</p>
        <button onClick={copy} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border border-gray-200 hover:border-ali-orange hover:text-ali-orange transition-colors">
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <p className="text-sm text-gray-700 leading-relaxed">{text}</p>
    </div>
  );
}

export default function Speaking() {
  return (
    <>
      {/* Speaker strip */}
      <section id="speaking" className="py-20 bg-gradient-to-br from-ali-blue/5 via-white to-ali-orange/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <span className="inline-flex items-center gap-2 px-4 py-2 bg-ali-orange/10 text-ali-orange rounded-full text-sm font-bold mb-4">
              <Mic size={16} /> Speaking
            </span>
            <h2 className="text-4xl md:text-5xl font-serif font-bold mb-4">
              Two Talks in One Day — <span className="relative inline-block text-ali-blue-dark">
                26 November 2026
                <svg className="absolute w-full h-3 -bottom-1 left-0 text-ali-orange" viewBox="0 0 300 9" fill="none" aria-hidden="true">
                  <path d="M2 7C70 3.7 230 -2.3 298 2.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </span>
            </h2>
            <p className="text-gray-600 text-lg max-w-2xl mx-auto">WAWTech opening session and Cloudyna evening meetup, both on agentic AI in regulated environments.</p>
          </div>

          <div className="grid lg:grid-cols-2 gap-8">
            {/* WAWTech */}
            <article className="bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden flex flex-col">
              <div className="relative">
                <img src={img('wawtech-dslr-title-wide')} alt="Full house at WAWTech 2026 Engineering stage — audience in the foreground, The Harness Layer title slide and Vamsi Penmetsa speaker card on screen" width={2000} height={1500} loading="lazy" decoding="async" className="w-full h-auto max-h-[380px] object-cover object-center" />
                <span className="absolute top-4 left-4 px-3 py-1.5 bg-white/90 backdrop-blur-sm text-ali-heading text-xs font-bold rounded-full shadow-lg">Opening session · Day 1</span>
              </div>
              <div className="p-8 flex-1 flex flex-col">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ali-blue-dark font-bold mb-3">
                  <span className="inline-flex items-center gap-2"><Calendar size={16} /> 26 November 2026</span>
                  <span className="inline-flex items-center gap-2"><MapPin size={16} /> WAWTech 2026, Warsaw</span>
                </div>
                <h3 className="text-xl md:text-2xl font-serif font-bold mb-3 leading-snug">The Harness Layer — Running AI Platforms in Regulated Environments</h3>
                <p className="text-sm text-gray-700 leading-relaxed mb-4">
                  Agentic AI is easy to demo and hard to run in a regulated environment. This session is a practical playbook for adopting the harness layer: the governance, safety, and operational controls that make AI agents viable where compliance is non-negotiable. Drawing from EPAM&rsquo;s work helping enterprise clients adopt agentic AI at scale, it covers guardrails that don&rsquo;t kill velocity, compliance automation, and the path from experiment to enterprise-scale deployment. For engineers and architects who want agentic AI in production, not just in a proof of concept.
                </p>
                <p className="flex items-start gap-2 text-sm text-gray-600 mb-5">
                  <Users size={16} className="text-ali-orange flex-shrink-0 mt-0.5" />
                  <span>Opened the Engineering stage on Day 1 of the 2-day conference · <strong>300+ attendees</strong></span>
                </p>
                <a href="https://wawtech.io/2026/agenda?day=2026-11-26" target="_blank" rel="noopener noreferrer" className="mt-auto self-start inline-flex items-center gap-2 px-5 py-2.5 bg-ali-blue-dark text-white rounded-full font-bold text-sm hover:bg-ali-orange hover:gap-3 hover:shadow-lg transition-all">
                  Event page <ExternalLink size={15} />
                </a>
              </div>
            </article>

            {/* Cloudyna */}
            <article className="bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden flex flex-col">
              <div className="relative">
                <img src={img('cloudyna-speaking')} alt="Vamsi Penmetsa speaking to the audience at Cloudyna Meetup Warszawa" width={1800} height={1350} loading="lazy" decoding="async" className="w-full h-auto max-h-[380px] object-cover object-[center_30%]" />
                <span className="absolute top-4 left-4 px-3 py-1.5 bg-white/90 backdrop-blur-sm text-ali-heading text-xs font-bold rounded-full shadow-lg">Evening meetup</span>
              </div>
              <div className="p-8 flex-1 flex flex-col">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ali-orange font-bold mb-3">
                  <span className="inline-flex items-center gap-2"><Calendar size={16} /> 26 November 2026 · evening</span>
                  <span className="inline-flex items-center gap-2"><MapPin size={16} /> Cloudyna Meetup, Warszawa</span>
                </div>
                <h3 className="text-xl md:text-2xl font-serif font-bold mb-3 leading-snug">How to adopt the agentic AI harness in regulated environments?</h3>
                <p className="text-sm text-gray-700 leading-relaxed mb-4">
                  Agentic AI is easy to showcase in a demo but difficult to maintain in a regulated environment. This talk is a practical guide to implementing the harness layer: the governance, security, and operational control mechanisms that allow AI agents to operate where regulatory compliance is non-negotiable. Based on EPAM&rsquo;s experience implementing agentic AI at enterprise client scale, Vamsi covers the patterns that matter: security that doesn&rsquo;t kill the pace, compliance automation, and the path from experiment to enterprise-wide deployment. For engineers and architects who want agentic AI in production, not just a proof of concept.
                </p>
                <a href="https://www.cloudyna.net/events/meetup-warszawa-2026-11/" target="_blank" rel="noopener noreferrer" className="mt-auto self-start inline-flex items-center gap-2 px-5 py-2.5 bg-ali-orange text-white rounded-full font-bold text-sm hover:bg-ali-blue-dark hover:gap-3 hover:shadow-lg transition-all">
                  Event page <ExternalLink size={15} />
                </a>
              </div>
            </article>
          </div>
        </div>
      </section>

      <div className="section-divider mx-4" aria-hidden="true" />

      {/* Gallery */}
      <section id="gallery" className="py-20 bg-white relative overflow-hidden">
        <div className="absolute inset-0 bg-dot-pattern opacity-40 pointer-events-none" aria-hidden="true" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-serif font-bold mb-3">On Stage</h2>
            <p className="text-gray-500 text-lg">DSLR shots from WAWTech 2026 and Cloudyna Warszawa — 26 November 2026.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {GALLERY.map((g) => (
              <figure key={g.file} className="bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
                <a href={img(g.file)} target="_blank" rel="noopener noreferrer">
                  <img src={img(g.file)} alt={g.alt} loading="lazy" decoding="async" className="w-full h-52 object-cover" />
                </a>
                <figcaption className="px-4 py-3 text-xs font-medium text-gray-600 leading-snug">{g.caption}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <div className="section-divider mx-4" aria-hidden="true" />

      {/* Invite me to speak */}
      <section id="invite" className="py-20 bg-gradient-to-b from-ali-cream to-ali-yellow/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-serif font-bold mb-3">
              Invite Me <span className="relative inline-block text-ali-orange">
                to Speak
                <svg className="absolute w-full h-3 -bottom-1 left-0 text-ali-blue-dark" viewBox="0 0 150 9" fill="none" aria-hidden="true">
                  <path d="M2 7C34 3.7 118 -2.3 148 2.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </span>
            </h2>
            <p className="text-gray-600 text-lg max-w-2xl mx-auto">Practical, production-grounded sessions for engineers and architects.</p>
          </div>

          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <div className="bg-white rounded-3xl p-8 border border-gray-100 border-t-4 border-t-ali-blue-dark shadow-sm">
              <h3 className="text-xl font-serif font-bold mb-4">Topics</h3>
              <ul className="space-y-3">
                {TOPICS.map((t) => (
                  <li key={t} className="flex items-start gap-3 text-sm text-gray-700">
                    <span className="text-ali-blue-dark mt-0.5">&#10003;</span><span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-white rounded-3xl p-8 border border-gray-100 border-t-4 border-t-ali-orange shadow-sm">
              <h3 className="text-xl font-serif font-bold mb-4">Formats</h3>
              <div className="flex flex-wrap gap-2 mb-6">
                {FORMATS.map((f) => (
                  <span key={f} className="text-xs font-bold px-3 py-1.5 bg-ali-orange/15 text-ali-orange rounded-full">{f}</span>
                ))}
              </div>
              <p className="text-sm text-gray-600 leading-relaxed mb-6">Based in Warsaw, Poland.</p>
              <a href={SPEAK_MAILTO} className="inline-flex items-center gap-2 px-6 py-3 bg-ali-orange text-white rounded-full font-bold hover:bg-ali-blue-dark transition-all glow-cta">
                <Mail size={18} /> Invite me to speak <ArrowRight size={16} />
              </a>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <CopyBio label="Short bio" text={SHORT_BIO} />
            <CopyBio label="Long bio" text={LONG_BIO} />
          </div>
        </div>
      </section>
    </>
  );
}
