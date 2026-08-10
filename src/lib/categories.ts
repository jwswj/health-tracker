import {
  Heart,
  Activity,
  Pill,
  Droplets,
  Zap,
  Shield,
  CircleDot,
  Scissors,
  Battery,
  FlaskConical,
  Flame,
  Sun,
  HeartPulse,
  Dna,
  MoonStar,
  Dumbbell,
  type LucideIcon,
} from "lucide-react";

export type BiomarkerCategory = {
  slug: string;
  name: string;
  description: string;
  icon: LucideIcon;
  color: string;
};

export const categories: BiomarkerCategory[] = [
  {
    slug: "heart-health",
    name: "Heart Health",
    description:
      "Measures of blood pressure and cholesterols for assessing heart disease risk.",
    icon: Heart,
    color: "text-red-500",
  },
  {
    slug: "advanced-heart",
    name: "Advanced Heart Markers",
    description:
      "Advanced heart-specific biomarkers used to predict future heart disease risk.",
    icon: Heart,
    color: "text-rose-600",
  },
  {
    slug: "metabolic-health",
    name: "Metabolic Health",
    description:
      "Glucose levels and early metabolic markers identifying diabetes risk.",
    icon: Activity,
    color: "text-orange-500",
  },
  {
    slug: "liver-health",
    name: "Liver Health",
    description:
      "Biomarkers that indicate liver health and function, critical in metabolic processes.",
    icon: Pill,
    color: "text-amber-600",
  },
  {
    slug: "kidney-function",
    name: "Kidney Function",
    description:
      "Biomarkers indicating kidney function and electrolyte balance.",
    icon: Droplets,
    color: "text-blue-500",
  },
  {
    slug: "thyroid-function",
    name: "Thyroid Function",
    description:
      "Thyroid hormonal function profile, vital for metabolism, energy levels, and well-being.",
    icon: Zap,
    color: "text-purple-500",
  },
  {
    slug: "iron-levels",
    name: "Iron Levels",
    description:
      "Measures of iron levels, vital for energy and healthy red blood cells.",
    icon: FlaskConical,
    color: "text-slate-600",
  },
  {
    slug: "white-blood-cells",
    name: "White Blood Cells",
    description:
      "Analysis of white blood cells which impact immune function and detect infection.",
    icon: Shield,
    color: "text-green-500",
  },
  {
    slug: "red-blood-cells",
    name: "Red Blood Cells",
    description:
      "Biomarkers examining red blood cell health for oxygen transportation.",
    icon: CircleDot,
    color: "text-red-400",
  },
  {
    slug: "blood-clotting",
    name: "Blood Clotting",
    description:
      "Measures of blood clotting ability, indicating various synthetic body functions.",
    icon: Scissors,
    color: "text-pink-500",
  },
  {
    slug: "electrolytes",
    name: "Blood Electrolytes",
    description:
      "Measures of salts and minerals vital for organ function and fluid balance.",
    icon: Battery,
    color: "text-cyan-500",
  },
  {
    slug: "hormonal",
    name: "Hormonal",
    description: "Hormonal biomarkers for assessing endocrine system function.",
    icon: Flame,
    color: "text-fuchsia-500",
  },
  {
    slug: "inflammation",
    name: "Inflammation",
    description: "Markers of systemic inflammation and immune response.",
    icon: Flame,
    color: "text-orange-600",
  },
  {
    slug: "vitamins",
    name: "Vitamins",
    description: "Essential vitamin levels for overall health and function.",
    icon: Sun,
    color: "text-yellow-500",
  },
  {
    slug: "cardiorespiratory-fitness",
    name: "Cardiorespiratory Fitness",
    description:
      "Performance and recovery markers including VO2 max, thresholds, heart rate, and HRV.",
    icon: HeartPulse,
    color: "text-rose-700",
  },
  {
    slug: "body-composition",
    name: "Body Composition",
    description:
      "DEXA-derived lean/fat compartments, visceral adiposity, and bone density markers.",
    icon: Dna,
    color: "text-emerald-700",
  },
  {
    slug: "sleep-recovery",
    name: "Sleep & Recovery",
    description:
      "Sleep architecture and overnight recovery signals from wearables.",
    icon: MoonStar,
    color: "text-indigo-600",
  },
  {
    slug: "strength-stability",
    name: "Strength & Stability",
    description:
      "Functional strength and balance tests linked to resilience and healthy aging.",
    icon: Dumbbell,
    color: "text-amber-700",
  },
];

export function getCategoryBySlug(slug: string): BiomarkerCategory | undefined {
  return categories.find((c) => c.slug === slug);
}
