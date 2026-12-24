import { Sparkles } from "lucide-react";
import SectionHeading from "@/components/ui/SectionHeading";
import SkillMap from "@/components/sections/SkillMap";

export default function Skills() {
  return (
    <section id="skills" className="mx-auto max-w-6xl px-6 py-16">
      <SectionHeading
        icon={Sparkles}
        eyebrow="Capabilities"
        title="Skills & Tech Stack"
        description="Production-tested tools, language frameworks, and development environments."
      />
      <SkillMap />
    </section>
  );
}
