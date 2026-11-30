import Link from "next/link";
import { ArrowRight, CalendarClock, Check, Zap, Shield, Globe } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

const FEATURES = [
  {
    icon: CalendarClock,
    title: "Smart Availability",
    description:
      "Configure working hours, break periods, buffer times, and minimum notice windows. Schedula computes open slots dynamically against your real bookings.",
  },
  {
    icon: Zap,
    title: "Event-Driven Notifications",
    description:
      "Every booking flows through a Kafka-powered transactional outbox. Guests receive instant email confirmations and cancellation alerts.",
  },
  {
    icon: Shield,
    title: "Double-Booking Prevention",
    description:
      "Atomic Valkey slot locks combined with PostgreSQL advisory transactions ensure two guests can never claim the same slot simultaneously.",
  },
  {
    icon: Globe,
    title: "Time-Zone Aware",
    description:
      "Hosts configure availability in their own zone. Guests see slots translated to theirs. UTC is the wire format throughout.",
  },
];

const STEPS = [
  { step: "01", title: "Create an account", body: "Register with your email, choose a unique booking username, and set your time zone." },
  { step: "02", title: "Configure availability", body: "Set your working days, hours, break periods, and how far in advance guests can book." },
  { step: "03", title: "Add appointment types", body: "Create sessions like '30-min Intro Call' or '60-min Project Review' with custom durations and locations." },
  { step: "04", title: "Share your link", body: "Send guests to /book/your-username. They pick a slot, fill in their details, and confirm instantly." },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-zinc-950 flex flex-col">
      {/* Nav */}
      <header className="border-b border-zinc-200 sticky top-0 z-40 bg-white/90 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 sm:px-8 py-4 flex items-center justify-between">
          <BrandLogo />
          <nav className="hidden sm:flex items-center gap-6 text-sm text-zinc-600">
            <Link href="#features" className="hover:text-zinc-950 transition-colors">Features</Link>
            <Link href="#how-it-works" className="hover:text-zinc-950 transition-colors">How it works</Link>
            <Link href="/book/charan" className="hover:text-zinc-950 transition-colors">Demo</Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-zinc-700 hover:text-zinc-950 transition-colors px-3 py-1.5"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 transition-colors"
            >
              Get started
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="flex-1 flex flex-col items-center justify-center text-center px-4 py-20 sm:py-28 bg-[#fafafa]">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-1.5 text-xs font-medium text-zinc-600">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Built with Aiven PostgreSQL · Valkey · Kafka
        </div>
        <h1 className="max-w-3xl text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-zinc-950 leading-tight">
          Appointment scheduling,{" "}
          <span className="text-zinc-500">without the back-and-forth</span>
        </h1>
        <p className="mt-6 max-w-xl text-base sm:text-lg text-zinc-600 leading-relaxed">
          Schedula gives every host a shareable booking page. Guests pick a slot, confirm in seconds, and receive notifications powered by an event-driven Kafka pipeline.
        </p>
        <div className="mt-10 flex flex-col sm:flex-row items-center gap-3">
          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-6 py-3 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors shadow-sm"
          >
            Create your booking page
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/book/charan"
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-6 py-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            View live demo →
          </Link>
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-4 text-xs text-zinc-500">
          {["No credit card required", "Free to get started", "Open source stack"].map((item) => (
            <span key={item} className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-emerald-500" />
              {item}
            </span>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-zinc-200 bg-white py-20 px-4">
        <div className="mx-auto max-w-6xl">
          <div className="mb-12 text-center">
            <h2 className="text-2xl sm:text-3xl font-bold text-zinc-950">
              Everything a scheduling platform needs
            </h2>
            <p className="mt-3 text-zinc-500 max-w-lg mx-auto">
              Production-grade infrastructure running behind a clean, minimal interface.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="rounded-xl border border-zinc-200 p-5 hover:border-zinc-300 transition-colors">
                  <div className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="mb-2 text-sm font-semibold text-zinc-950">{f.title}</h3>
                  <p className="text-sm text-zinc-500 leading-relaxed">{f.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-t border-zinc-200 bg-[#fafafa] py-20 px-4">
        <div className="mx-auto max-w-4xl">
          <div className="mb-12 text-center">
            <h2 className="text-2xl sm:text-3xl font-bold text-zinc-950">
              Up and running in four steps
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 gap-6">
            {STEPS.map((s) => (
              <div key={s.step} className="flex gap-4 rounded-xl border border-zinc-200 bg-white p-5">
                <span className="shrink-0 font-mono text-xs font-bold text-zinc-300 pt-0.5">
                  {s.step}
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950 mb-1">{s.title}</h3>
                  <p className="text-sm text-zinc-500 leading-relaxed">{s.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-zinc-200 bg-zinc-950 py-16 px-4 text-center">
        <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4">
          Ready to share your booking page?
        </h2>
        <p className="text-zinc-400 mb-8 max-w-md mx-auto">
          Join Schedula today. Free setup, no credit card, and a live Aiven-powered backend from day one.
        </p>
        <Link
          href="/register"
          className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-zinc-950 hover:bg-zinc-100 transition-colors"
        >
          Get started free
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-200 bg-white py-8 px-4">
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandLogo size="sm" />
          <p className="text-xs text-zinc-400">
            Built with Next.js 16 · Aiven PostgreSQL · Aiven Valkey · Aiven Kafka
          </p>
          <div className="flex items-center gap-4 text-xs text-zinc-500">
            <Link href="/login" className="hover:text-zinc-950">Sign in</Link>
            <Link href="/register" className="hover:text-zinc-950">Register</Link>
            <Link href="/book/charan" className="hover:text-zinc-950">Demo</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
