import type { Metadata } from 'next'
import { briefingMetadata } from '../../../lib/seo/pageMetadata'

// The briefing page is a client component and cannot export metadata, so this
// server layout gives each skill its own title and description in the HTML a
// crawler fetches. The investigation under it has its own layout, which wins.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  return briefingMetadata(slug)
}

export default function SkillLayout({ children }: { children: React.ReactNode }) {
  return children
}
