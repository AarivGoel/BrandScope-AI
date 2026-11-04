import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import HeroSection from '@/components/landing/HeroSection'
import FeaturesSection from '@/components/landing/FeaturesSection'
import AboutSection from '@/components/landing/AboutSection'
import ModulesSection from '@/components/landing/ModulesSection'
import MentorSection from '@/components/landing/MentorSection'
import FAQSection from '@/components/landing/FAQSection'
import ContactSection from '@/components/landing/ContactSection'

export default function Home() {
  return (
    <>
      <Navbar />
      <HeroSection />
      <AboutSection />
      <FeaturesSection />
      <ModulesSection />
      <MentorSection />
      <FAQSection />
      <ContactSection />
      <Footer />
    </>
  )
}
