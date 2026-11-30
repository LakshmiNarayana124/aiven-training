import Link from "next/link";
import { Calendar, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-10">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <Calendar className="w-5 h-5 text-white" />
          </div>
          <span className="text-white font-semibold text-xl tracking-tight">
            Schedula
          </span>
        </div>

        {/* 404 */}
        <p className="text-blue-500 font-mono text-sm font-semibold uppercase tracking-widest mb-4">
          404
        </p>
        <h1 className="text-4xl font-bold text-white mb-3">Page not found</h1>
        <p className="text-zinc-400 text-base mb-10">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
          If you&apos;re trying to book an appointment, check that you have the
          correct booking link.
        </p>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to home
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-medium rounded-lg transition-colors border border-zinc-700"
          >
            Sign in to dashboard
          </Link>
        </div>

        {/* Help text */}
        <p className="mt-10 text-zinc-600 text-sm">
          Looking for someone&apos;s booking page? Try{" "}
          <code className="text-zinc-400 bg-zinc-900 px-1.5 py-0.5 rounded text-xs">
            /book/their-username
          </code>
        </p>
      </div>
    </div>
  );
}
