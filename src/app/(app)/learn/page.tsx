import type { Metadata } from "next";
import { ExternalLink, GraduationCap, ShieldAlert } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDay } from "@/lib/dates";
import { SAFETY_NOTICE } from "@/content/resources";
import { PageHeader, SectionHeading } from "@/components/ui/display";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export const metadata: Metadata = { title: "Learning Center" };

export default async function LearnPage() {
  await requireUser();
  const resources = await db.educationalResource.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  const categories = Array.from(new Set(resources.map((resource) => resource.category)));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Education"
        title="Learning Center"
        description="Trusted, source-linked references. External pages open in a new tab with no tracking, and every link records the date it was last verified."
      />

      <Alert tone="medical" title="Educational references are not clearance">
        <AlertDescription>{SAFETY_NOTICE}</AlertDescription>
      </Alert>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5">
          {categories.map((category) => (
            <Card key={category}>
              <CardHeader>
                <SectionHeading title={category} description={`${resources.filter((resource) => resource.category === category).length} resources`} />
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {resources
                  .filter((resource) => resource.category === category)
                  .map((resource) => (
                    <a
                      key={resource.id}
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-start justify-between gap-3 rounded-md border border-line bg-elevated p-3.5 transition-colors hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground group-hover:text-accent">{resource.name}</p>
                        <p className="mt-1 text-xs leading-relaxed text-muted">{resource.description}</p>
                        <p className="mt-1.5 text-[11px] text-muted-2">
                          {resource.organization}, last verified {formatDay(resource.lastVerified)}
                        </p>
                      </div>
                      <ExternalLink className="mt-0.5 size-4 shrink-0 text-muted group-hover:text-accent" aria-hidden="true" />
                      <span className="sr-only">Opens in a new tab</span>
                    </a>
                  ))}
              </CardContent>
            </Card>
          ))}

          <Card>
            <CardHeader>
              <SectionHeading title="How this program applies the evidence" description="Internal explanations, no external claims." />
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  title: "Volume",
                  body: "Start at roughly 8-10 hard sets per muscle group per week and add only when performance and recovery support it. More is not automatically better.",
                },
                {
                  title: "Effort",
                  body: "Most sets finish with 1-3 reps in reserve. Training to failure is a tool with a fatigue cost, not a default.",
                },
                {
                  title: "Progression",
                  body: "With fixed dumbbells, reps, tempo, range of motion and band tension are legitimate overload levers. One variable at a time.",
                },
                {
                  title: "Recovery",
                  body: "Sleep, soreness and energy gate the plan. A lower-readiness day means less volume, not more discipline.",
                },
                {
                  title: "Rehabilitation",
                  body: "Medical clearance and clinician limits override every programming principle in this app.",
                },
                {
                  title: "Photography and anatomy",
                  body: "Movement visuals here are original schematics. Anatomical charts are region maps, not medical illustrations.",
                },
              ].map((item) => (
                <div key={item.title} className="rounded-md border border-line bg-elevated p-3">
                  <p className="text-xs font-semibold text-foreground">{item.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">{item.body}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <SectionHeading title="How to use a reference" />
            </CardHeader>
            <CardContent>
              <ol className="flex list-decimal flex-col gap-2 pl-4 text-[11px] leading-relaxed text-muted">
                <li>Check the movement in the library first for setup and safety notes.</li>
                <li>Open a demonstration from ACE or NHS for a visual check, especially before loading a new pattern.</li>
                <li>Use the position stands for programming principles, not for an individual medical decision.</li>
                <li>Bring questions about your arm to your clinician, not to an app.</li>
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionHeading title="Attribution" />
            </CardHeader>
            <CardContent>
              <p className="text-[11px] leading-relaxed text-muted">
                External content remains the property of its publisher. Links are provided for education; no
                third-party images or videos are hosted or embedded in this application. Last-verified dates are stored
                in the local database and can be updated as you check them.
              </p>
            </CardContent>
          </Card>

          <div className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center gap-2">
              <GraduationCap className="size-4 text-accent" />
              <p className="label">Reminder</p>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              A perfect program you cannot recover from is worse than an average program you can repeat. Consistency
              beats sophistication.
            </p>
          </div>

          <div className="rounded-card border border-warn/30 bg-warn/5 p-4">
            <div className="flex items-center gap-2 text-warn">
              <ShieldAlert className="size-4" />
              <p className="label text-warn">Symptoms</p>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              New or worsening pain, swelling, weakness, numbness or tingling means stop the affected exercise and seek
              appropriate clinical guidance.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
