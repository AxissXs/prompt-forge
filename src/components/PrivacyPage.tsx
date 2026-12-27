import { GlassPanel } from "./ui/GlassPanel";
import { Logo } from "./ui/Logo";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-[16px] font-[700] text-[#eaf2ff]">{title}</h2>
      <div className="space-y-2 text-[13.5px] leading-relaxed text-[#a9bedf]">{children}</div>
    </section>
  );
}

export function PrivacyPage({ onBack }: { onBack: () => void }) {
  return (
    <div className="relative min-h-screen text-[#e8f0ff]">
      <div className="mesh-bg" />
      <div className="relative z-10 mx-auto max-w-[820px] px-5 py-10">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size={36} />
            <div className="text-[13px] tracking-widest text-[#90a8d7] mono">PROMPTFORGE • PRIVACY</div>
          </div>
          <button onClick={onBack} className="rounded-full glass-soft px-4 py-[9px] text-[13px] hover:bg-white/[.06] transition">
            ← Back to app
          </button>
        </div>

        <GlassPanel className="p-6 md:p-8 space-y-7">
          <div>
            <h1 className="text-[26px] font-[700] animate-rise"><span className="text-gradient">Privacy Policy</span></h1>
            <p className="mt-1 text-[12.5px] text-[#8ea5cf]">Last updated: 2026-12-27 · Plain-language summary of what PromptForge collects and why.</p>
          </div>

          <Section title="What data we collect">
            <p>
              <strong className="text-[#d7e5ff]">Account data (only if you register):</strong> email address, username, and a
              PBKDF2-hashed password (600k iterations). Your raw password is never stored. Session tokens are stored
              SHA-256-hashed. We also store the profile fields you choose to add (display name, avatar URL, website,
              social links).
            </p>
            <p>
              <strong className="text-[#d7e5ff]">Your content:</strong> the ideas and prompt templates you save, publish,
              or share — including the form data behind generated prompts, tags, like counts, and private share links.
            </p>
            <p>
              <strong className="text-[#d7e5ff]">Technical data:</strong> failed-login attempt records (email + IP, kept
              24 hours for throttling) and basic request metadata needed to run the service securely. Bot-protection
              verification (Cloudflare Turnstile or Google reCAPTCHA, depending on deployment) processes a token in
              your browser.
            </p>
            <p>
              <strong className="text-[#d7e5ff]">On your device:</strong> without an account, everything stays in your
              browser's localStorage. AI Studio settings (API key, model) are stored only in your browser and sent
              only to the AI endpoint you configure — never to PromptForge servers.
            </p>
          </Section>

          <Section title="How your data is used">
            <p>
              To operate the service: sign-in, saving/syncing your work, publishing to Explore, private share links,
              and keeping compromised accounts out. Beyond operation, data may be used in aggregate for service
              improvement, tuning, and analytics (for example, understanding which templates are popular).
            </p>
            <p>
              You can opt out of that secondary use at any time: <strong className="text-[#d7e5ff]">Profile editor → “Data usage for
              analytics &amp; tuning”</strong>. When opted out, your ideas and templates are still saved and synced for
              your own access, but they are excluded from analytics/tuning surfaces such as the admin top-content
              lists.
            </p>
          </Section>

          <Section title="What we never do">
            <p>
              We never sell your data to third parties, and we never share your private ideas, templates, or share
              links with anyone. Content only becomes visible to others when you explicitly publish it to Explore or
              create a share link.
            </p>
          </Section>

          <Section title="Your ownership">
            <p>
              You retain full ownership of your ideas and templates. Publishing grants only the display rights needed
              to show the item in Explore (with attribution) so others can clone it — unpublishing or deleting
              removes it. By submitting code contributions you agree to MIT licensing (see the repository LICENSE),
              which does not apply to ideas you create with the app.
            </p>
          </Section>

          <Section title="Storage & processors">
            <p>
              Production data is stored in Neon (Postgres) reached from a Cloudflare Worker. Cloudflare serves the
              app and (when configured) provides Turnstile bot protection; Google reCAPTCHA is the fallback provider.
              The optional Explore cache uses an in-memory cache unless the operator configures Upstash Redis.
            </p>
          </Section>

          <Section title="Your controls">
            <p>
              Edit or remove profile fields any time in the profile editor. From the Dashboard you can change your
              password, delete individual templates/ideas, and delete your whole account (which cascades to sessions,
              templates, ideas, share links, and likes). Clearing your browser storage removes the local-only copy.
            </p>
          </Section>

          <Section title="Questions">
            <p>
              This project is open source and largely AI-written, human-reviewed. Questions or concerns can be raised
              as an issue on{" "}
              <a className="text-[#8ecbff] hover:underline" href="https://github.com/AxissXs/prompt-forge" target="_blank" rel="noreferrer">
                GitHub
              </a>
              .
            </p>
          </Section>
        </GlassPanel>

        <footer className="mt-8 text-center text-[11px] text-[#7288b1] mono">
          PromptForge — MIT licensed. Built with AI, reviewed by humans.
        </footer>
      </div>
    </div>
  );
}
