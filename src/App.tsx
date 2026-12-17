import Navbar from './components/Navbar'
import Hero from './components/Hero'
import HowItWorks from './components/HowItWorks'
import Examples from './components/Examples'
import RenderUpload from './components/RenderUpload'
import Pricing from './components/Pricing'
import Footer from './components/Footer'

export default function App() {
  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      <Navbar />
      <Hero />
      <HowItWorks />
      <Examples />
      <RenderUpload />
      <Pricing />
      <Footer />
    </div>
  )
}
