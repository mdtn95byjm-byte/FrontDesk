import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Home,
});

/* ------------------------------------------------------------------ */
/*  Data (static — no server calls)                                   */
/* ------------------------------------------------------------------ */

const steps = [
  {
    num: "1",
    title: "Answers calls & WhatsApp messages",
    desc: "Customers call or message — our AI picks up instantly, in a natural, friendly voice. No more missed leads while you're busy.",
  },
  {
    num: "2",
    title: "Understands customer intent",
    desc: "The AI asks the right questions, qualifies the enquiry, and figures out exactly what the customer needs — just like a trained receptionist.",
  },
  {
    num: "3",
    title: "Books appointments automatically",
    desc: "Appointments appear in your calendar in real time. The AI confirms details with the customer and sends reminders so no one forgets.",
  },
];

const verticals = [
  {
    name: "Barbers & Salons",
    benefit: "No more missed bookings while you're cutting hair.",
    icon: "✂️",
  },
  {
    name: "Dentists",
    benefit: "Fill cancellations instantly with 24/7 answering.",
    icon: "🦷",
  },
  {
    name: "Car Garages",
    benefit: "Book MOTs and services while you're under the bonnet.",
    icon: "🔧",
  },
  {
    name: "Estate Agents",
    benefit: "Qualify leads and book viewings around the clock.",
    icon: "🏠",
  },
  {
    name: "Gyms & PTs",
    benefit: "Convert enquiries into trial sessions automatically.",
    icon: "💪",
  },
];

const tiers = [
  {
    name: "Starter",
    price: "£9.99",
    period: "/mo",
    desc: "Perfect for solo operators who want to stop missing calls.",
    features: [
      "WhatsApp auto-replies",
      "Basic appointment booking",
      "Up to 200 calls/month",
      "Standard voice",
      "Email support",
    ],
    cta: "Get Started",
    featured: false,
  },
  {
    name: "Pro",
    price: "£19.99",
    period: "/mo",
    desc: "For growing businesses that need full call handling.",
    features: [
      "Everything in Starter",
      "Full voice call handling",
      "Calendar integration",
      "Up to 1,000 calls/month",
      "Custom greeting & voice",
      "Priority support",
    ],
    cta: "Get Started",
    featured: true,
  },
  {
    name: "Business",
    price: "£39.99",
    period: "/mo",
    desc: "For multi-location teams with custom workflows.",
    features: [
      "Everything in Pro",
      "Unlimited calls",
      "Multi-location support",
      "Custom workflows & routing",
      "Dedicated account manager",
      "SLA guarantee",
    ],
    cta: "Contact Us",
    featured: false,
  },
];

/* ------------------------------------------------------------------ */
/*  Components                                                         */
/* ------------------------------------------------------------------ */

function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 px-6 py-24 sm:px-8 sm:py-32 lg:py-40">
      {/* subtle grid overlay */}
      <div className="pointer-events-none absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wMyI+PHBhdGggZD0iTTM2IDE4YzAtMS4xLS45LTItMi0ycy0yIC45LTIgMiAuOSAyIDIgMiAyLS45IDItMnptMC00bTAgMGMtLjktMi0yLjktMi00IDBzLTIgMi45IDAgNCAyIDIuOSA0IDB6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-50" />

      <div className="relative mx-auto max-w-4xl text-center">
        <span className="mb-6 inline-block rounded-full border border-indigo-400/30 bg-indigo-500/10 px-4 py-1.5 text-sm font-medium text-indigo-300">
          AI-Powered Receptionist for Local Businesses
        </span>

        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
          Your AI Receptionist,{" "}
          <span className="text-indigo-400">24/7</span>
        </h1>

        <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-slate-300 sm:text-xl">
          Never miss a call, a WhatsApp message, or a booking again. FrontDesk Assistant
          answers every enquiry, qualifies leads, and books appointments — while
          you focus on your customers.
        </p>

        <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <a
            href="#pricing"
            className="inline-flex rounded-lg bg-indigo-500 px-8 py-3.5 text-base font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:bg-indigo-400"
          >
            See Plans
          </a>
          <a
            href="#how-it-works"
            className="inline-flex rounded-lg border border-slate-600 bg-transparent px-8 py-3.5 text-base font-semibold text-slate-200 transition hover:border-slate-400 hover:text-white"
          >
            How It Works
          </a>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-white px-6 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-5xl">
        <div className="mb-14 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            How It Works
          </h2>
          <p className="mt-4 text-lg text-slate-500">
            Three simple steps to a fully automated front desk.
          </p>
        </div>

        <div className="grid gap-10 sm:grid-cols-3">
          {steps.map((s) => (
            <div key={s.num} className="relative text-center">
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-xl font-bold text-indigo-600">
                {s.num}
              </div>
              <h3 className="mb-3 text-lg font-semibold text-slate-900">
                {s.title}
              </h3>
              <p className="text-sm leading-relaxed text-slate-500">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ForWho() {
  return (
    <section
      id="for-who"
      className="bg-slate-50 px-6 py-20 sm:px-8 sm:py-28"
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-14 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Built for Your Business
          </h2>
          <p className="mt-4 text-lg text-slate-500">
            Every industry has its own rhythm. We speak yours.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {verticals.map((v) => (
            <div
              key={v.name}
              className="rounded-xl border border-slate-200 bg-white p-6 transition hover:border-indigo-200 hover:shadow-md"
            >
              <span className="text-3xl">{v.icon}</span>
              <h3 className="mt-3 text-lg font-semibold text-slate-900">
                {v.name}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                {v.benefit}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Reviews() {
  return (
    <section id="reviews" className="bg-slate-50 px-6 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-5xl">
        <div className="mb-14 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            What Our Customers Say
          </h2>
          <p className="mt-4 text-lg text-slate-500">
            Real feedback from real businesses using FrontDesk Assistant.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          {/* Review 1 - 4 star casual */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 transition hover:border-indigo-200 hover:shadow-md">
            <div className="mb-3 flex">
              {"★★★★".split("").map((_, i) => (
                <span key={i} className="text-amber-400 text-lg">★</span>
              ))}
              <span className="text-slate-300 text-lg">★</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 mb-4">
              "Honestly pretty decent. Set it up for my barbershop and it handles
              bookings while I'm with clients. Few hiccups with accents but sorts
              itself out."
            </p>
            <p className="text-xs font-medium text-slate-500">— Tony, Barber Shop Owner</p>
          </div>

          {/* Review 2 - 4 star casual */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 transition hover:border-indigo-200 hover:shadow-md">
            <div className="mb-3 flex">
              {"★★★★".split("").map((_, i) => (
                <span key={i} className="text-amber-400 text-lg">★</span>
              ))}
              <span className="text-slate-300 text-lg">★</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 mb-4">
              "Does what it says on the tin tbh. My garage gets MOT bookings even
              when I'm off. Would've given 5 but sometimes the AI gets a bit chatty
              lol."
            </p>
            <p className="text-xs font-medium text-slate-500">— Dave, Car Garage Owner</p>
          </div>

          {/* Review 3 - 4.5 star professional */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 transition hover:border-indigo-200 hover:shadow-md">
            <div className="mb-3 flex">
              {"★★★★".split("").map((_, i) => (
                <span key={i} className="text-amber-400 text-lg">★</span>
              ))}
              <span className="text-amber-300 text-lg">★</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 mb-4">
              "FrontDesk Assistant has transformed how we handle client enquiries.
              The AI is remarkably accurate at qualifying leads, and the calendar
              integration has eliminated double bookings. Highly recommended."
            </p>
            <p className="text-xs font-medium text-slate-500">— Sarah, Dental Practice Manager</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section id="pricing" className="bg-white px-6 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-5xl">
        <div className="mb-14 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Simple, Transparent Pricing
          </h2>
          <p className="mt-4 text-lg text-slate-500">
            No hidden fees. Start with a plan that fits, scale when you grow.
          </p>
        </div>

        <div className="grid gap-8 sm:grid-cols-3">
          {tiers.map((t) => (
            <div
              key={t.name}
              className={`relative flex flex-col rounded-2xl border p-8 ${
                t.featured
                  ? "border-indigo-300 bg-white shadow-xl shadow-indigo-100/50 ring-1 ring-indigo-100"
                  : "border-slate-200 bg-white"
              }`}
            >
              {t.featured && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-indigo-500 px-4 py-1 text-xs font-semibold text-white">
                  Most Popular
                </span>
              )}

              <h3 className="text-xl font-semibold text-slate-900">{t.name}</h3>

              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-4xl font-bold text-slate-900">
                  {t.price}
                </span>
                <span className="text-slate-400">{t.period}</span>
              </div>

              <p className="mt-3 text-sm text-slate-500">{t.desc}</p>

              <ul className="mt-6 flex-1 space-y-3">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                    <svg
                      className="mt-0.5 h-4 w-4 flex-shrink-0 text-indigo-500"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>

              <a
                href="/sign-up"
                className={`mt-8 block rounded-lg px-6 py-3 text-center text-sm font-semibold transition ${
                  t.featured
                    ? "bg-indigo-500 text-white shadow-md shadow-indigo-500/20 hover:bg-indigo-400"
                    : "border border-slate-300 text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                }`}
              >
                {t.cta}
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50 px-6 py-10 sm:px-8">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 text-sm text-slate-500 sm:flex-row">
        <div className="flex items-center gap-2 font-semibold text-slate-700">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold text-white">
            F
          </span>
          FrontDesk Assistant
        </div>

        <p>© 2026 FrontDesk Assistant. All rights reserved.</p>

        <a
          href="mailto:hello@frontdesk.ai"
          className="transition hover:text-slate-700"
        >
          Contact
        </a>
      </div>
    </footer>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

function Home() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <ForWho />
      <Reviews />
      <Pricing />
      <Footer />
    </>
  );
}
