import { useState } from 'react';


import { Heading } from './components/EditorialMotion';
import ClinicalArt from './components/ClinicalArt';
import HospitalNetwork from './components/HospitalNetwork';
import testimonials from './data/testimonials.json';
import plans from './data/plans.json';
import { benefitText } from './data/benefitText';
import './home.css';



const membershipSteps = [
  ['Choose your plan', 'Compare benefits, annual prices and who each plan covers.', 'choose'],
  ['Sign in to the portal', 'Use the mobile number you registered with.', 'activate'],
  ['Book your care', 'Check your available benefits and arrange a consultation or other covered service.', 'book'],
];
const entryPlan = plans.find(plan => plan.planCode === 'wellnessfirst');

function Icon({ type }) {
  const paths = {
    phone: 'M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a14 14 0 0 1-7-7l2-2-2-5Z',
    test: 'm9 3 6 0m-5 0v7l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3M8 15h8',
    support: 'M4 14v-3a8 8 0 0 1 16 0v3M4 11H3v6h4v-6H4Zm16 0h1v6h-4v-6h3Zm0 6a4 4 0 0 1-4 4h-3',
    arrow: 'M4 12h15m-6-6 6 6-6 6',
    left: 'M20 12H5m6-6-6 6 6 6',
    check: 'm5 12 4 4L19 6',
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[type]} /></svg>;
}

export function HomeLink({ href, children }) {
  return <a href={href} className="clinic-link">
    <span>{children}</span><Icon type="arrow" />
  </a>;
}

function Hero() {
  return <section className="clinic-intro frame" aria-labelledby="clinic-home-title">
    <div className="clinic-hero">
      <div className="clinic-masthead">
        <h1 id="clinic-home-title">A year of outpatient care</h1>
        <p>Doctor consultations, health checkups and wellness support for you and your family.</p>
        <p className="clinic-hero-price">From <strong>{entryPlan.price}</strong> + GST / year</p>
        <div className="clinic-hero-actions"><HomeLink href="/plans">View plans</HomeLink><a className="clinic-hero-secondary" href="/services">See services</a></div>
      </div>
      <picture className="clinic-hero-art">
        <source media="(max-width: 680px)" srcSet="/clinic/consult-photo-760.webp" />
        <img src="/clinic/consult-photo.webp" width="1440" height="960" fetchPriority="high" decoding="async"
          alt="A doctor and patient during an outpatient appointment." />
      </picture>
    </div>
  </section>;
}

function About() {
  return <section className="clinic-frame clinic-section clinic-about" id="about" aria-labelledby="clinic-about-title">
    <div className="clinic-about-copy">
      <h2 id="clinic-about-title">A simpler way to look after your health.</h2>
      <p>SehatFirstPro brings consultations, diagnostics and wellness support together in annual memberships for individuals and families.</p>
      <HomeLink href="/plans">See membership options</HomeLink>
    </div>
    <div className="clinic-about-picture">
      <img src="/clinic/visit.webp" alt="A doctor checking an older patient’s blood pressure." width="1440" height="600" loading="eager" decoding="async" />
      <ClinicalArt className="clinic-about-inset" name="family" />
    </div>
  </section>;
}

function CareIndex({ services }) {
  const priority = { tele: 0, video: 1, clinic: 2, mental: 3 };
  const orderedServices = [...services].sort((a, b) => (priority[a.art] ?? 4) - (priority[b.art] ?? 4));
  return <section className="clinic-frame clinic-section home-care" id="care" aria-labelledby="clinic-care-title">
      <div className="home-section-heading">
        <div><Heading id="clinic-care-title">Healthcare services</Heading><p>Care for your everyday health.</p></div>
        <HomeLink href="/services">See all services</HomeLink>
      </div>
        <ul className="home-care-grid">
          {orderedServices.map(service => <li key={service.url}>
            <a href={service.url} className="home-care-card">
              <picture>
                <img src={'/medical/' + service.art + '.webp'}
                  srcSet={'/medical/' + service.art + '-phone.webp 520w, /medical/' + service.art + '.webp 900w'}
                  sizes="(max-width: 680px) 112px, (max-width: 1000px) 44vw, 22vw"
                  alt="" width="900" height="600" loading="lazy" decoding="async" />
              </picture>
              <div className="home-care-copy"><h3>{service.title}</h3><p>{service.description}</p><span className="home-care-action" aria-hidden="true">Explore service<Icon type="arrow" /></span></div>
            </a>
          </li>)}
        </ul>
  </section>;
}

function WhyChoose() {
  const plan = entryPlan;
  return <section className="clinic-section home-reasons" aria-labelledby="clinic-why-title">
    <div className="clinic-frame home-reasons-inner">
      <div className="membership-note">
        <h2 id="clinic-why-title">Know what <span>{plan.price}</span> includes</h2>
        <p>{plan.name} is a one-year membership. {plan.eligibility} Price excludes GST.</p>
        <p>Family memberships and plans with health checkups are also available.</p>
        <HomeLink href={'/plans/' + plan.planCode}>View {plan.name}</HomeLink>
      </div>
      <table className="membership-allowances">
        <caption>{plan.name} annual benefits</caption>
        <thead><tr><th scope="col">Benefit</th><th scope="col">Included</th></tr></thead>
        <tbody>{plan.benefits.map(benefit => {
          const [, quantity, label] = benefitText(benefit).match(/^(\d+)\s+(.+)$/);
          const serviceLabel = quantity === '1' ? label.replace(/\bcheckups\b/, 'checkup') : label;
          return <tr key={benefit}><th scope="row">{serviceLabel.charAt(0).toUpperCase() + serviceLabel.slice(1)}</th><td>{quantity}</td></tr>;
        })}</tbody>
      </table>
      <p className="membership-help">Need help comparing plans? <a href="tel:+919425005087">Call +91 9425005087<Icon type="arrow" /></a></p>
    </div>
  </section>;
}

function Journey() {
  return <section className="clinic-frame clinic-section clinic-journey" aria-labelledby="clinic-journey-title">
    <div className="clinic-section-header">
      <h2 id="clinic-journey-title">From plan to appointment</h2>
      <HomeLink href="/plans">Compare plans</HomeLink>
    </div>
    <ol className="clinic-step-list" aria-label="Membership steps">
      {membershipSteps.map(([title, copy, art], index) =>
        <li key={art} className="clinic-step">
          <div className="clinic-step-image"><ClinicalArt name={art} /></div>
          <div className="clinic-step-copy">
            <span className="clinic-step-number" aria-hidden="true">0{index + 1}</span>
            <div><h3>{title}</h3><p>{copy}</p></div>
          </div>
        </li>)}
    </ol>
  </section>;
}

function MemberStories() {
  const [quote, setQuote] = useState(0);
  const testimonial = testimonials[quote];

  function changeQuote(direction) {
    setQuote(current => (current + direction + testimonials.length) % testimonials.length);
  }

  return <section className="clinic-frame clinic-section member-stories" aria-labelledby="clinic-quote-title">
    <div className="member-story-heading">
      <h2 id="clinic-quote-title">What our members say</h2>
      <span className="member-story-position" aria-hidden="true">{quote + 1} / {testimonials.length}</span>
    </div>
    <div className="member-story-reading">
      <div aria-live="polite" aria-atomic="true">
        <figure key={testimonial.id}>
          <blockquote>“{testimonial.review.trim()}”</blockquote>
          <figcaption><img src={testimonial.image} width="56" height="56" alt="" loading="lazy" decoding="async" /><span>{testimonial.name}</span></figcaption>
        </figure>
      </div>
      <div className="member-story-controls" role="group" aria-label="Browse member stories">
        <button type="button" aria-label="Previous testimonial" onClick={() => changeQuote(-1)}><Icon type="left" /><span>Previous</span></button>
        <button type="button" aria-label="Next testimonial" onClick={() => changeQuote(1)}><span>Next</span><Icon type="arrow" /></button>
      </div>
    </div>
  </section>;
}

export default function Home({ services }) {
  return <div className="clinic-home">
    <Hero />
    <CareIndex services={services} />
    <HospitalNetwork />
    <About />
    <WhyChoose />
    <Journey />
    <MemberStories />
  </div>;
}
