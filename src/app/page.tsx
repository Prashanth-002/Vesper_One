import { Hero } from "@/components/sections/Hero";
import { Story } from "@/components/sections/Story";
import { Exploded } from "@/components/sections/Exploded";
import { CameraSection } from "@/components/sections/CameraSection";
import { Features } from "@/components/sections/Features";
import { Contact } from "@/components/sections/Contact";

/**
 * One page, six movements.
 *
 * The 3D canvas lives in the layout (fixed, behind everything), so sections
 * here are pure DOM. Each carries `data-scene-section`, which is what binds it
 * to a window of the camera shot list - see lib/scene/journey.ts.
 */
export default function Home() {
  return (
    <>
      <Hero />
      <Story />
      <Exploded />
      <CameraSection />
      <Features />
      <Contact />
    </>
  );
}
