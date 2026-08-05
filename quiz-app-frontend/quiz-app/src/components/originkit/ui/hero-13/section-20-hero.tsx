// Delivered by Originkit · stack: nextjs · styling: tailwind
"use client";

import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import type { RootState } from "../../../../store";
import GalleryTunnel from "@/components/originkit/ui/hero-13/gallery-tunnel";
import { HeroContent } from "@/components/originkit/ui/hero-13/hero-content";

/** Asset root — flat files in package assets/. */
const A = "/originkit/hero-13";

/** Dark slabs so non-photo panels stay invisible in the tunnel. */
const TUNNEL_COLORS = ["#181818", "#1c1c1c", "#222222", "#161616"];
const DEFAULT_IMAGES: Array<{ src: string }> = [
  { src: `${A}/portraits-potrait-1.png` },
  { src: `${A}/portraits-potrait-2.png` },
  { src: `${A}/portraits-potrait-3.png` },
  { src: `${A}/portraits-potrait-4.png` },
  { src: `${A}/portraits-potrait-5.png` },
  { src: `${A}/portraits-potrait-6.png` },
]


export const Section20Hero = () => {
  const navigate = useNavigate();
  const isAuthenticated = useSelector((s: RootState) => s.auth.isAuthenticated);

  const handleExploreGallery = () => {
    navigate(isAuthenticated ? "/arena" : "/login");
  };

  const handleBookShoot = () => {
    navigate(isAuthenticated ? "/home" : "/register");
  };

  return (
    <section
      aria-label="Compete and conquer in real-time trivia battles"
      className="relative isolate flex min-h-svh w-full items-center justify-center overflow-hidden bg-[#131313]"
    >
      {/* 3D portrait tunnel */}
      <div
        aria-hidden="true"
        className="pointer-events-auto absolute inset-0 z-0"
      >
        <GalleryTunnel
          images={DEFAULT_IMAGES}
          background="#131313"
          lineColor="#B0B0B0"
          lineOpacity={0}
          grid={8}
          speed={50}
          boost={100}
          fade={100}
          label={false}
        />
      </div>

      {/* Smooth radial vignette wash behind text so copy stays readable while 3D images blend naturally */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 z-10 h-[80vh] w-[100vw] wide-lg:w-[50vw] wide-lg:h-[50vh] ipad:w-[75vw] desktop-sm:w-[85vh] desktop-sm:w-[55vw] -translate-x-1/2 -translate-y-1/2 bg-[#131313] blur-[25px]"
      />

      <div className="pointer-events-none relative z-20 flex w-full max-w-[763px] items-center justify-center py-12">
        <div className="pointer-events-auto relative flex w-full items-center justify-center">
          <HeroContent
            onExploreGallery={handleExploreGallery}
            onBookShoot={handleBookShoot}
          />
        </div>
      </div>
    </section>
  );
};
