import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  CloudLightning,
  CloudRain,
  Compass,
  Moon,
  SlidersHorizontal,
  Sun,
  Sunrise,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  createDesertWorld,
  type DesertWorldController,
  type TimeMood,
  type WeatherMode,
} from '../scene/desertWorld';
import { DesertAmbientAudio } from '../scene/desertAudio';

interface NightDesertBackdropProps {
  isQuietMode: boolean;
  isSanctuaryHome?: boolean;
  isCompanionView: boolean;
  onExitQuietMode: () => void;
  onOpenSupport?: () => void;
}

export function NightDesertBackdrop({
  isQuietMode,
  isSanctuaryHome = false,
  isCompanionView,
  onExitQuietMode,
  onOpenSupport,
}: NightDesertBackdropProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<DesertWorldController | null>(null);
  const audioRef = useRef<DesertAmbientAudio | null>(null);
  const returnTimerRef = useRef<number | null>(null);
  const isReturningRef = useRef(false);

  const [mood, setMood] = useState<TimeMood>('night');
  const [weather, setWeather] = useState<WeatherMode>('clear');
  const [soundOn, setSoundOn] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [isTurnedAway, setIsTurnedAway] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  // Mount Three.js 3D Desert Sanctuary once; keep React prop/state changes out of teardown
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const audio = new DesertAmbientAudio();
    audioRef.current = audio;

    const world = createDesertWorld(
      container,
      {
        isQuietMode,
        isSanctuaryHome,
        isCompanionView,
        mood,
        weather,
      },
      {
        onLightningFlash: (intensity) => {
          audioRef.current?.triggerDistantThunder(intensity);
        },
        onLookChanged: (turnedAway) => {
          setIsTurnedAway(turnedAway);
        },
      },
    );
    worldRef.current = world;

    return () => {
      if (returnTimerRef.current !== null) {
        window.clearTimeout(returnTimerRef.current);
      }
      audio.stop();
      audioRef.current = null;
      world.dispose();
      worldRef.current = null;
    };
    // Intentionally mounted once for stable WebGL lifecycle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push React view/mood/weather state into the live Three.js engine
  useEffect(() => {
    worldRef.current?.setState({
      isQuietMode,
      isSanctuaryHome,
      isCompanionView,
      mood,
      weather,
    });
  }, [isQuietMode, isSanctuaryHome, isCompanionView, mood, weather]);

  // Reset drag state and turn off sound cleanly when leaving Quiet Mode
  useEffect(() => {
    if (!isQuietMode) {
      isReturningRef.current = false;
      if (returnTimerRef.current !== null) {
        window.clearTimeout(returnTimerRef.current);
        returnTimerRef.current = null;
      }
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      setIsDragging(false);
      setIsTurnedAway(false);
      if (soundOn) {
        setSoundOn(false);
        audioRef.current?.stop();
      }
    }
  }, [isQuietMode, soundOn]);

  // Keep ambient audio crossfade synced when weather changes while sound is active
  useEffect(() => {
    if (soundOn) {
      audioRef.current?.setWeather(weather);
    }
  }, [weather, soundOn]);

  const toggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (soundOn) {
      setSoundOn(false);
      audioRef.current?.stop();
    } else {
      setSoundOn(true);
      audioRef.current?.start(weather);
    }
  };

  const selectWeather = (nextWeather: WeatherMode) => {
    setWeather(nextWeather);
    // Automatically start rain / storm sound when stepping into Rain or Storm
    if (nextWeather !== 'clear' && !soundOn) {
      setSoundOn(true);
      audioRef.current?.start(nextWeather);
    } else if (soundOn) {
      audioRef.current?.setWeather(nextWeather);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isQuietMode) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!isQuietMode || !drag.active) return;

    const totalDx = e.clientX - drag.startX;
    const totalDy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(totalDx, totalDy) >= 7) {
      drag.moved = true;
    }

    const stepX = e.clientX - drag.lastX;
    const stepY = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;

    if (drag.moved) {
      // Natural 3D look-around: drag right to turn head left, drag down to gaze up at the sky dome
      worldRef.current?.addLookDelta(stepX * 0.0044, stepY * 0.0038);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    const wasTap = !drag.moved;
    drag.active = false;
    drag.pointerId = null;
    setIsDragging(false);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}

    if (wasTap && isQuietMode && mountRef.current) {
      const rect = mountRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        worldRef.current?.handleTap(ndcX, ndcY);
      }
    }
  };

  const stopControlPropagation = (e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation();
  };

  const handleReturnClick = () => {
    if (isReturningRef.current) return;
    isReturningRef.current = true;
    // SteadyBot flares his thruster and zips up off-screen to get back to work on your pages
    worldRef.current?.triggerBotFlyOut();
    returnTimerRef.current = window.setTimeout(() => {
      returnTimerRef.current = null;
      isReturningRef.current = false;
      onExitQuietMode();
    }, 340);
  };

  return (
    <div
      aria-hidden={!isQuietMode}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`fixed inset-0 overflow-hidden bg-[#040915] select-none ${
        isQuietMode
          ? isDragging
            ? 'z-30 pointer-events-auto cursor-grabbing touch-none'
            : 'z-30 pointer-events-auto cursor-grab touch-none'
          : 'z-0 pointer-events-none'
      }`}
    >
      {/* Dedicated Three.js WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0" />

      {/* Deep midnight-tinted veil on Home & Sub-views — softly lifts away when stepping into Outside view */}
      <div
        style={{
          background: isSanctuaryHome
            ? 'linear-gradient(180deg, rgba(4, 8, 18, 0.80) 0%, rgba(5, 11, 24, 0.73) 48%, rgba(5, 11, 24, 0.64) 76%, rgba(4, 8, 18, 0.82) 100%)'
            : isCompanionView
              ? 'rgba(4, 9, 20, 0.74)'
              : 'rgba(4, 9, 20, 0.80)',
        }}
        className={`fixed inset-0 pointer-events-none transition-opacity duration-[1200ms] ease-out ${
          isQuietMode ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* Quiet Mode HUD: persistent top-right Support + fading hint + collapsible bottom dock */}
      {isQuietMode && (
        <>
          {onOpenSupport && (
            <button
              type="button"
              onPointerDown={stopControlPropagation}
              onPointerUp={stopControlPropagation}
              onClick={(e) => {
                e.stopPropagation();
                onOpenSupport();
              }}
              className="fixed top-4 right-4 z-40 px-3 py-1.5 rounded-full bg-slate-950/85 hover:bg-slate-900 border border-slate-700/70 text-[11px] font-medium text-stone-200 hover:text-teal-200 transition cursor-pointer whitespace-nowrap shadow-md"
            >
              Support
            </button>
          )}

          <div className="pointer-events-none fixed top-12 left-1/2 -translate-x-1/2 z-40 text-center px-4 w-full">
            <p className="quiet-whisper-hint text-xs tracking-wide text-teal-100/90 drop-shadow-[0_1px_6px_rgba(2,6,14,0.95)]">
              Drag to look around in 3D or up at the sky &bull; Tap Steady or the sky
            </p>
          </div>

          {/* Collapsible Quiet Mode Bottom Dock (zero backdrop-blur over WebGL) */}
          <div
            onPointerDown={stopControlPropagation}
            onPointerUp={stopControlPropagation}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[95vw]"
          >
            {dockExpanded ? (
              <div className="flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-2 rounded-2xl bg-slate-950/88 border border-slate-700/70 shadow-[0_8px_30px_rgba(2,6,14,0.75)]">
                {/* Time-of-day selector */}
                <div
                  role="group"
                  aria-label="Time of day"
                  className="flex items-center gap-0.5 p-0.5 rounded-xl bg-slate-900/90 border border-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => setMood('night')}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                      mood === 'night'
                        ? 'bg-teal-500/25 text-teal-200 border border-teal-400/40'
                        : 'text-slate-300 hover:text-slate-100 border border-transparent'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>Night</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMood('sunset')}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                      mood === 'sunset'
                        ? 'bg-amber-500/25 text-amber-200 border border-amber-400/45'
                        : 'text-slate-300 hover:text-slate-100 border border-transparent'
                    }`}
                  >
                    <Sunrise className="w-3.5 h-3.5" />
                    <span>Sunset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMood('day')}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                      mood === 'day'
                        ? 'bg-sky-500/25 text-sky-100 border border-sky-400/45'
                        : 'text-slate-300 hover:text-slate-100 border border-transparent'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>Day</span>
                  </button>
                </div>

                {/* Weather selector: Clear | Rain | Storm */}
                <div
                  role="group"
                  aria-label="Weather"
                  className="flex items-center gap-0.5 p-0.5 rounded-xl bg-slate-900/90 border border-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => selectWeather('clear')}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                      weather === 'clear'
                        ? 'bg-slate-700/60 text-slate-100 border border-slate-500/45'
                        : 'text-slate-300 hover:text-slate-100 border border-transparent'
                    }`}
                    title="Calm desert skies"
                  >
                    <Wind className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectWeather('rain')}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                      weather === 'rain'
                        ? 'bg-sky-500/25 text-sky-200 border border-sky-400/45'
                        : 'text-slate-300 hover:text-sky-200 border border-transparent'
                    }`}
                    title="Gentle rain and puddles without thunder"
                  >
                    <CloudRain className="w-3.5 h-3.5" />
                    <span>Rain</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectWeather('storm')}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                      weather === 'storm'
                        ? 'bg-indigo-500/30 text-indigo-100 border border-indigo-400/50'
                        : 'text-slate-300 hover:text-indigo-200 border border-transparent'
                    }`}
                    title="Desert thunderstorm with lightning and rolling thunder"
                  >
                    <CloudLightning className="w-3.5 h-3.5" />
                    <span>Storm</span>
                  </button>
                </div>

                {/* Ambient Sound toggle */}
                <button
                  type="button"
                  onClick={toggleSound}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer whitespace-nowrap border ${
                    soundOn
                      ? 'bg-teal-500/25 text-teal-200 border-teal-400/40'
                      : 'bg-slate-900/70 text-slate-300 hover:text-teal-200 border-slate-800'
                  }`}
                  title="Toggle ambient breeze, rain, and thunder audio"
                >
                  {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span>
                    {soundOn
                      ? weather === 'storm'
                        ? 'Storm sound'
                        : weather === 'rain'
                          ? 'Rain sound'
                          : 'Breeze on'
                      : 'Sound'}
                  </span>
                </button>

                {isTurnedAway && (
                  <button
                    type="button"
                    onClick={() => worldRef.current?.recenterView()}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/70 border border-slate-800 text-xs font-medium text-teal-200 hover:text-teal-100 transition cursor-pointer whitespace-nowrap"
                    title="Recenter view on SteadyBot"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Center</span>
                  </button>
                )}

                <span className="hidden sm:inline-block w-px h-5 bg-slate-700/80 mx-0.5" />

                {/* Return to main view */}
                <button
                  type="button"
                  onClick={handleReturnClick}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/70 border border-slate-800 text-xs font-medium text-slate-200 hover:text-teal-200 transition cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Return</span>
                </button>

                {/* Collapse dock for pure uninterrupted view */}
                <button
                  type="button"
                  onClick={() => setDockExpanded(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition cursor-pointer"
                  aria-label="Hide controls"
                  title="Hide controls"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-full bg-slate-950/85 border border-slate-700/70 shadow-lg">
                <button
                  type="button"
                  onClick={() => setDockExpanded(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium text-slate-200 hover:text-teal-200 transition cursor-pointer whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Controls</span>
                </button>
                <span className="w-px h-4 bg-slate-700/80" />
                <button
                  type="button"
                  onClick={handleReturnClick}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium text-slate-200 hover:text-teal-200 transition cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Return</span>
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
