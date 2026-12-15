import type { Metadata } from 'next'
import { workedExampleMetadata } from '../../../../lib/seo/pageMetadata'

// Overrides the briefing layout above it: the same slug, a different page.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  return workedExampleMetadata(slug)
}

export default function WorkedExampleLayout({ children }: { children: React.ReactNode }) {
  return children
}
