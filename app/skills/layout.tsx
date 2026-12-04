import { skillsIndexMetadata } from '../../lib/seo/pageMetadata'

// A client page, so its metadata lives here. Built once at build time; the
// briefing count in the description comes from the registry.
export const metadata = skillsIndexMetadata()

export default function SkillsLayout({ children }: { children: React.ReactNode }) {
  return children
}
