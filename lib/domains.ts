
import type { MandatoryKey } from "@/schema/briefField";

export type DomainPackId = "web" | "uiux" | "mobile" | "retainers";

export interface DomainFieldDef {
  key: MandatoryKey;
  label: string;
  description: string;
  question: string;
}

export interface DomainPack {
  id: DomainPackId;
  name: string;
  shortLabel: string;
  summary: string;
  fields: Record<MandatoryKey, DomainFieldDef>;
}

export const DOMAIN_PACKS: DomainPack[] = [
  {
    id: "web",
    name: "Websites",
    shortLabel: "Web",
    summary: "Marketing sites, landing pages, portfolios, and web builds.",
    fields: {
      pages: {
        key: "pages",
        label: "Pages & screens",
        description: "Which pages, sections, or views are included in scope.",
        question: "Which exact pages or screens should be included in the site?",
      },
      features: {
        key: "features",
        label: "Features",
        description: "Functional requirements such as forms, booking, search, or cart.",
        question: "What specific features or interactive functions do you need at launch?",
      },
      content_owner: {
        key: "content_owner",
        label: "Content owner",
        description: "Who is responsible for delivering copy, photos, and assets.",
        question: "Who will provide the final copy, photos, and brand assets, and by when?",
      },
      timeline: {
        key: "timeline",
        label: "Timeline",
        description: "Target launch date, deadline, or delivery milestones.",
        question: "What is your exact target launch date or deadline (including year)?",
      },
      revisions: {
        key: "revisions",
        label: "Revisions",
        description: "Number of included change rounds before extra billing.",
        question: "How many rounds of revisions should be included in this scope?",
      },
      definition_of_done: {
        key: "definition_of_done",
        label: "Definition of done",
        description: "Acceptance criteria and sign-off conditions to finish the project.",
        question: "What criteria will confirm the project is complete and ready for sign-off?",
      },
    },
  },
  {
    id: "uiux",
    name: "UI/UX Design",
    shortLabel: "UI/UX",
    summary: "Product design, Figma systems, redesigns, and interactive prototypes.",
    fields: {
      pages: {
        key: "pages",
        label: "Key flows & screens",
        description: "Exact user journeys, flows, and unique screen count in Figma.",
        question: "Which exact user flows and how many unique screens need to be designed?",
      },
      features: {
        key: "features",
        label: "Design deliverables",
        description: "Design system, components, prototype, dark mode, or handoff specs.",
        question: "Do you need a component library, clickable prototype, or dev handoff specs?",
      },
      content_owner: {
        key: "content_owner",
        label: "Brand & UX inputs",
        description: "Who owns brand guidelines, user research, and real UI copy.",
        question: "Who will share brand guidelines, existing screens, and final copy?",
      },
      timeline: {
        key: "timeline",
        label: "Review milestones",
        description: "Wireframe review, visual polish, and final Figma handoff dates.",
        question: "When do you need wireframes vs. final high-fidelity designs delivered?",
      },
      revisions: {
        key: "revisions",
        label: "Feedback rounds",
        description: "Number of structured design iteration rounds included.",
        question: "How many consolidated feedback rounds should be included per milestone?",
      },
      definition_of_done: {
        key: "definition_of_done",
        label: "Handoff sign-off",
        description: "Final approval condition before dev handoff closes.",
        question: "What confirms design sign-off (e.g. written Figma approval by stakeholder)?",
      },
    },
  },
  {
    id: "mobile",
    name: "Mobile Apps",
    shortLabel: "Mobile",
    summary: "iOS, Android, React Native, and Flutter app builds.",
    fields: {
      pages: {
        key: "pages",
        label: "App screens & tabs",
        description: "Core tabs, onboarding, settings, and target platforms (iOS/Android).",
        question: "Which platforms (iOS, Android, both) and core app screens are in v1?",
      },
      features: {
        key: "features",
        label: "Native features",
        description: "Auth, push notifications, offline sync, maps, payments, or camera.",
        question: "Which native capabilities or API integrations are required for v1?",
      },
      content_owner: {
        key: "content_owner",
        label: "API & store accounts",
        description: "Who provides backend APIs, Apple/Google developer accounts, and copy.",
        question: "Who will supply backend endpoints, store credentials, and app store copy?",
      },
      timeline: {
        key: "timeline",
        label: "Beta & store date",
        description: "TestFlight/internal beta date and public store submission target.",
        question: "What is your target TestFlight/beta date and public launch deadline?",
      },
      revisions: {
        key: "revisions",
        label: "QA & polish rounds",
        description: "Included bugfix/polish cycles during beta testing.",
        question: "How many beta QA/polish rounds should be included before submission?",
      },
      definition_of_done: {
        key: "definition_of_done",
        label: "Release criteria",
        description: "Submission approval, crash-free threshold, or written acceptance.",
        question: "Is done defined as App Store/Play submission or written beta sign-off?",
      },
    },
  },
  {
    id: "retainers",
    name: "Retainers",
    shortLabel: "Retainers",
    summary: "Monthly design, engineering, or advisory support agreements.",
    fields: {
      pages: {
        key: "pages",
        label: "Monthly areas covered",
        description: "Sites, products, or channels covered under the monthly retainer.",
        question: "Which exact products, pages, or channels are covered each month?",
      },
      features: {
        key: "features",
        label: "Included work types",
        description: "Sprint tasks, bugfixes, design tweaks, QA, or priority support.",
        question: "What types of requests are in scope (and what counts as out-of-scope)?",
      },
      content_owner: {
        key: "content_owner",
        label: "Single point of contact",
        description: "Client stakeholder authorized to prioritize and approve monthly tasks.",
        question: "Who will prioritize tickets and approve deliverables each cycle?",
      },
      timeline: {
        key: "timeline",
        label: "Cycle & SLA",
        description: "Billing cadence, minimum term, and expected turnaround window.",
        question: "What start date, minimum term, and turnaround SLA are you expecting?",
      },
      revisions: {
        key: "revisions",
        label: "Hours & rollover cap",
        description: "Included hours/requests per month and whether unused time rolls over.",
        question: "How many monthly hours/requests are included, and is there rollover?",
      },
      definition_of_done: {
        key: "definition_of_done",
        label: "Monthly closeout",
        description: "Reporting cadence and cancellation notice required to close cleanly.",
        question: "What monthly summary/reporting format and cancellation notice works for you?",
      },
    },
  },
];

export function getDomainPack(id: DomainPackId): DomainPack {
  return DOMAIN_PACKS.find((p) => p.id === id) ?? DOMAIN_PACKS[0];
}
