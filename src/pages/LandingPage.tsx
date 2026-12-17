import { LandingHero } from '../components/sections/landing-hero'
import { FeatureGrid } from '../components/sections/feature-grid'

export function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <LandingHero />
      <FeatureGrid />
    </div>
  )
}
