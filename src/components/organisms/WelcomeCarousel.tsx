import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Play, Info, ChevronLeft, ChevronRight } from 'lucide-react';
import type { CarouselSlide } from '@/services/services';
import { URL_PATHS } from '@/services/api';

interface WelcomeCarouselProps {
  slides: CarouselSlide[];
  onAction: (slide: CarouselSlide) => void;
}

export const WelcomeCarousel: React.FC<WelcomeCarouselProps> = ({
  slides,
  onAction,
}) => {
  const baseUrl = URL_PATHS.HOST === '/' ? '' : URL_PATHS.HOST;

  const getFullUrl = (url?: string) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return `${baseUrl}${url}`;
  };

  const [activeIndex, setActiveIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const nextSlide = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const prevSlide = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  // Autoplay functionality
  useEffect(() => {
    if (slides.length <= 1 || isFocused) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(nextSlide, 6000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [slides.length, nextSlide, isFocused]);

  if (!slides || slides.length === 0) return null;

  const currentSlide = slides[activeIndex];

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onAction(currentSlide);
    } else if (e.key === 'ArrowLeft' && slides.length > 1) {
      e.preventDefault();
      prevSlide();
    } else if (e.key === 'ArrowRight' && slides.length > 1) {
      e.preventDefault();
      nextSlide();
    }
  };

  return (
    <div
      className={`relative mb-8 h-[240px] w-full overflow-hidden rounded-3xl border transition-all duration-300 sm:h-[340px] md:h-[400px] ${
        isFocused
          ? 'scale-[1.005] border-blue-500 shadow-[0_0_25px_rgba(59,130,246,0.4)]'
          : 'border-gray-800 shadow-2xl'
      }`}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      onClick={() => onAction(currentSlide)}
      data-focusable="true"
      data-control="welcome-carousel"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      {/* Background Slides */}
      {slides.map((slide, idx) => {
        const isActive = idx === activeIndex;
        return (
          <div
            key={slide.id || idx}
            className={`absolute inset-0 transition-all duration-1000 ease-in-out ${
              isActive
                ? 'scale-100 opacity-100'
                : 'pointer-events-none scale-105 opacity-0'
            }`}
          >
            {/* Slide Backdrop */}
            <div className="absolute inset-0">
              {(() => {
                const desktopSrc = getFullUrl(
                  slide.imageUrl || slide.tabletImageUrl || slide.mobileImageUrl
                );
                const portraitSrc = getFullUrl(slide.mobileImageUrl);
                const isPortraitFallback =
                  Boolean(portraitSrc) && desktopSrc === portraitSrc;

                if (isPortraitFallback) {
                  return (
                    <>
                      <img
                        src={desktopSrc}
                        alt=""
                        aria-hidden="true"
                        className="h-full w-full scale-110 object-cover object-center opacity-40 blur-2xl"
                      />
                      <div className="absolute inset-y-4 right-8 hidden aspect-[2/3] overflow-hidden rounded-2xl border border-white/15 shadow-2xl sm:block md:right-14">
                        <img
                          src={desktopSrc}
                          alt={slide.title || 'Carousel slide image'}
                          className="h-full w-full object-cover object-center"
                        />
                      </div>
                    </>
                  );
                }

                return (
                  <picture>
                    {slide.mobileImageUrl && (
                      <source
                        srcSet={portraitSrc}
                        media="(max-width: 640px)"
                      />
                    )}
                    {slide.tabletImageUrl && (
                      <source
                        srcSet={getFullUrl(slide.tabletImageUrl)}
                        media="(max-width: 1024px)"
                      />
                    )}
                    <img
                      src={desktopSrc}
                      alt={slide.title || 'Carousel slide image'}
                      className="h-full w-full object-cover object-center"
                    />
                  </picture>
                );
              })()}
              {(slide.title ||
                slide.description ||
                slide.actionType !== 'none') && (
                <>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/15 to-transparent" />
                </>
              )}
            </div>
          </div>
        );
      })}

      {/* Content Container */}
      {(currentSlide.title ||
        currentSlide.description ||
        currentSlide.actionType !== 'none') && (
        <div className="absolute bottom-0 left-0 right-0 z-10 flex max-w-2xl flex-col justify-end p-6 text-left sm:p-10 md:p-12">
          {(currentSlide.badge || currentSlide.mediaType) && (
            <span
              className={`mb-2 inline-block self-start rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-widest shadow-md backdrop-blur-sm ${
                currentSlide.badge === 'Continue Watching'
                  ? 'border-emerald-400/40 bg-emerald-600/80 text-emerald-50'
                  : currentSlide.badge === 'AI Spotlight'
                    ? 'border-indigo-400/40 bg-indigo-600/80 text-indigo-50'
                    : 'border-blue-500/40 bg-blue-600/80 text-blue-100'
              }`}
              style={{ textShadow: '0 1px 2px rgba(0, 0, 0, 0.8)' }}
            >
              {currentSlide.badge ||
                `Featured ${
                  currentSlide.mediaType === 'tv'
                    ? 'TV Channel'
                    : currentSlide.mediaType
                }`}
            </span>
          )}
          {currentSlide.title && (
            <h1
              className="line-clamp-2 text-2xl font-black tracking-tight text-white sm:text-4xl md:text-5xl"
              style={{
                textShadow:
                  '0 2px 8px rgba(0, 0, 0, 0.95), 0 4px 24px rgba(0, 0, 0, 0.95)',
              }}
            >
              {currentSlide.title}
            </h1>
          )}
          {currentSlide.description && (
            <p
              className="mt-2 line-clamp-2 text-xs font-semibold text-gray-100 sm:mt-4 sm:text-sm md:line-clamp-3 md:text-base"
              style={{
                textShadow:
                  '0 2px 8px rgba(0, 0, 0, 0.95), 0 4px 20px rgba(0, 0, 0, 0.95)',
              }}
            >
              {currentSlide.description}
            </p>
          )}

          {/* Buttons / Controls */}
          <div className="mt-4 flex items-center gap-4 sm:mt-6">
            {currentSlide.actionType !== 'none' && (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onAction(currentSlide);
                  }}
                  tabIndex={-1}
                  className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-lg transition-all duration-300 ${
                    isFocused
                      ? 'scale-105 bg-blue-600 shadow-blue-500/20 ring-2 ring-white'
                      : 'bg-blue-600/90 shadow-blue-600/10 hover:bg-blue-600'
                  }`}
                >
                  {currentSlide.actionType === 'play' ? (
                    <>
                      <Play size={14} fill="currentColor" />
                      <span>Watch Now</span>
                    </>
                  ) : (
                    <>
                      <Info size={14} />
                      <span>More Info</span>
                    </>
                  )}
                </button>
                {currentSlide.isAuto && currentSlide.mediaId && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onAction({
                        ...currentSlide,
                        actionType:
                          currentSlide.actionType === 'play' ? 'details' : 'play',
                      });
                    }}
                    tabIndex={-1}
                    className="flex items-center gap-2 rounded-xl border border-white/25 bg-black/50 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg transition-all duration-300 hover:bg-black/75"
                  >
                    {currentSlide.actionType === 'play' ? (
                      <>
                        <Info size={14} />
                        <span>Details</span>
                      </>
                    ) : (
                      <>
                        <Play size={14} fill="currentColor" />
                        <span>Play Now</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Dots Indicator */}
            {slides.length > 1 && (
              <div className="ml-2 flex items-center gap-1.5">
                {slides.map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      idx === activeIndex
                        ? 'w-6 bg-blue-500 shadow-sm'
                        : 'w-2 bg-gray-400/80 shadow-sm'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {/* Side-edge Hero Slide Navigation Arrows */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              prevSlide();
            }}
            tabIndex={-1}
            aria-label="Previous slide"
            className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/50 text-gray-300 transition-all duration-200 hover:border-white/40 hover:bg-black/80 hover:text-white"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              nextSlide();
            }}
            tabIndex={-1}
            aria-label="Next slide"
            className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/50 text-gray-300 transition-all duration-200 hover:border-white/40 hover:bg-black/80 hover:text-white"
          >
            <ChevronRight size={18} />
          </button>
        </>
      )}

      {typeof currentSlide.progressPercent === 'number' &&
        currentSlide.progressPercent > 0 && (
          <div className="absolute bottom-0 left-0 right-0 z-20 h-1 bg-white/15">
            <div
              className="h-full bg-emerald-400 transition-all duration-300"
              style={{ width: `${currentSlide.progressPercent}%` }}
            />
          </div>
        )}
    </div>
  );
};
