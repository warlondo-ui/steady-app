import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BreathPhase,
  COMPANION_MODES,
  CompanionMode,
  HoldDistraction,
  POST_DRAG_TRICKS,
} from '../data/steadyData';

export interface CompanionBotSignal {
  id: number;
  userText: string;
}

interface SteadyBotProps {
  shellRef: React.RefObject<HTMLDivElement | null>;
  breathCircleRef: React.RefObject<HTMLDivElement | null>;
  companionStageRef: React.RefObject<HTMLDivElement | null>;
  isBreathingActive: boolean;
  breathPhase: BreathPhase;
  isInCompanionView: boolean;
  isIn15MinHold: boolean;
  holdDistraction: HoldDistraction | null;
  companionSignal: CompanionBotSignal | null;
  companionResetNonce: number;
  viewKey?: string;
  flyInNonce?: number;
  isFlyingOut?: boolean;
}

interface RectBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const BOT_W = 48;
const BOT_H = 56;

const TEXT_OBSTACLE_SELECTOR =
  'header, h1, h2, h3, h4, p, button, a, label, input, textarea, #companion-messages, #active-pact-resume-card, #returning-session-card';

function getOverlapArea(a: RectBox, b: RectBox): number {
  const xOverlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const yOverlap = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return xOverlap * yOverlap;
}

function getTotalOverlap(botBox: RectBox, obstacles: RectBox[]): number {
  let total = 0;
  for (let i = 0; i < obstacles.length; i++) {
    total += getOverlapArea(botBox, obstacles[i]);
  }
  return total;
}

function collectObstacleBoxes(shell: HTMLElement, botEl: HTMLElement | null): RectBox[] {
  const shellRect = shell.getBoundingClientRect();
  const nodes = shell.querySelectorAll(TEXT_OBSTACLE_SELECTOR);
  const boxes: RectBox[] = [];
  const padX = 7;
  const padY = 6;

  nodes.forEach((node) => {
    if (botEl && botEl.contains(node)) return;
    const rect = node.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    boxes.push({
      left: rect.left - shellRect.left - padX,
      top: rect.top - shellRect.top - padY,
      right: rect.right - shellRect.left + padX,
      bottom: rect.bottom - shellRect.top + padY,
    });
  });

  return boxes;
}

function pickDarkSpot(
  shell: HTMLElement,
  botEl: HTMLElement | null,
  currentPos?: { x: number; y: number } | null,
): { x: number; y: number; overlap: number } {
  const shellRect = shell.getBoundingClientRect();
  const obstacles = collectObstacleBoxes(shell, botEl);

  const shellW = shell.clientWidth;
  const shellH = Math.max(shell.clientHeight, window.innerHeight);

  // Visible viewport bounds expressed in shell-relative coordinates
  const visTop = Math.max(12, -shellRect.top + 12);
  const visBottom = Math.max(visTop + 40, Math.min(shellH - BOT_H - 16, window.innerHeight - shellRect.top - BOT_H - 18));

  // Find lowest obstacle edge inside the visible page to locate the open dark desert zone below cards
  let contentBottom = 72;
  for (const box of obstacles) {
    if (box.bottom > contentBottom) {
      contentBottom = box.bottom;
    }
  }

  interface Candidate {
    x: number;
    y: number;
    overlap: number;
    priority: number; // higher = more open / darker resting zone
  }

  const candidates: Candidate[] = [];
  const addCandidate = (x: number, y: number, priority: number) => {
    const clampedY = Math.max(visTop, Math.min(visBottom, Math.round(y)));
    const box: RectBox = {
      left: x,
      top: clampedY,
      right: x + BOT_W,
      bottom: clampedY + BOT_H,
    };
    candidates.push({
      x: Math.round(x),
      y: clampedY,
      overlap: getTotalOverlap(box, obstacles),
      priority,
    });
  };

  // 1. Open dark space below the active cards/buttons (great on both mobile & desktop)
  const lowerStart = Math.max(visTop + 60, contentBottom + 10);
  if (lowerStart <= visBottom) {
    const lowerSpan = Math.max(0, visBottom - lowerStart);
    const rows = lowerSpan > 90 ? [lowerStart + 6, lowerStart + lowerSpan * 0.45, visBottom - 8] : [lowerStart + lowerSpan * 0.35];
    const xs = [16, shellW * 0.25, shellW * 0.5 - BOT_W * 0.5, shellW * 0.75 - BOT_W * 0.5, shellW - BOT_W - 16];
    for (const ry of rows) {
      for (const rx of xs) {
        if (rx >= 10 && rx <= shellW - BOT_W - 10) {
          addCandidate(rx, ry, 3);
        }
      }
    }
  }

  // 2. Dark starry sky flanking margins on wider viewports (desktop / tablet)
  const leftMarginAvail = shellRect.left;
  const rightMarginAvail = window.innerWidth - shellRect.right;
  const sideYs = [
    Math.max(visTop + 56, 84),
    visTop + (visBottom - visTop) * 0.35,
    visTop + (visBottom - visTop) * 0.62,
    visBottom - 20,
  ];
  if (leftMarginAvail >= BOT_W + 22) {
    const leftX = -(BOT_W + Math.min(34, Math.max(14, leftMarginAvail * 0.28)));
    for (const sy of sideYs) {
      addCandidate(leftX, sy, 3.2);
    }
  }
  if (rightMarginAvail >= BOT_W + 22) {
    const rightX = shellW + Math.min(34, Math.max(14, rightMarginAvail * 0.28));
    for (const sy of sideYs) {
      addCandidate(rightX, sy, 3.2);
    }
  }

  // 3. In-column dark pockets (e.g., quiet gaps beside short titles or bottom corners)
  const minX = 10;
  const maxX = Math.max(minX + 10, shellW - BOT_W - 10);
  const cols = 5;
  const startY = Math.max(visTop + 58, 68);
  const stepY = 52;
  for (let y = startY; y <= visBottom; y += stepY) {
    for (let c = 0; c < cols; c++) {
      const x = minX + ((maxX - minX) * c) / (cols - 1);
      // Slight preference for outer edges over dead-center
      const isEdge = c === 0 || c === cols - 1;
      addCandidate(x, y, isEdge ? 2.1 : 1.4);
    }
  }

  if (candidates.length === 0) {
    return { x: Math.max(12, shellW - BOT_W - 16), y: Math.min(visBottom, 90), overlap: 0 };
  }

  const clearCandidates = candidates.filter((c) => c.overlap === 0);
  if (clearCandidates.length > 0) {
    // Prefer moving to a noticeably different dark spot when wandering
    const distantClear = currentPos
      ? clearCandidates.filter((c) => Math.hypot(c.x - currentPos.x, c.y - currentPos.y) >= 56)
      : clearCandidates;
    const pool = distantClear.length > 0 ? distantClear : clearCandidates;

    // Sort by priority descending and pick randomly from the best open dark spots
    pool.sort((a, b) => b.priority - a.priority);
    const bestPriority = pool[0].priority;
    const topTier = pool.filter((c) => c.priority >= bestPriority - 1.15);
    const chosen = topTier[Math.floor(Math.random() * topTier.length)];
    return { x: chosen.x, y: chosen.y, overlap: 0 };
  }

  // Fallback on tightly packed small screens: choose among the least-overlapping spots
  candidates.sort((a, b) => a.overlap - b.overlap || b.priority - a.priority);
  const topFallback = candidates.slice(0, Math.min(3, candidates.length));
  const chosen = topFallback[Math.floor(Math.random() * topFallback.length)];
  return { x: chosen.x, y: chosen.y, overlap: chosen.overlap };
}

export function SteadyBot({
  shellRef,
  breathCircleRef,
  companionStageRef,
  isBreathingActive,
  breathPhase,
  isInCompanionView,
  isIn15MinHold,
  holdDistraction,
  companionSignal,
  companionResetNonce,
  viewKey,
  flyInNonce = 0,
  isFlyingOut = false,
}: SteadyBotProps) {
  const botRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const hasDraggedRef = useRef(false);
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const lastTrickIdxRef = useRef(-1);
  const lastCompanionModeKeyRef = useRef<CompanionMode['key'] | ''>('');
  const hasPositionedRef = useRef(false);

  const trickTimeoutRef = useRef<number | null>(null);
  const companionAnimTimeoutRef = useRef<number | null>(null);
  const wanderTimeoutRef = useRef<number | null>(null);
  const transitionResetTimeoutRef = useRef<number | null>(null);
  const dragRetreatTimeoutRef = useRef<number | null>(null);
  const flyInTimeoutRef = useRef<number | null>(null);

  const [trickClass, setTrickClass] = useState<string>('');
  const [companionAnimClass, setCompanionAnimClass] = useState<string>('companion-anim-quiet');
  const [isReady, setIsReady] = useState<boolean>(false);
  const [isOverText, setIsOverText] = useState<boolean>(false);
  const [isFlyingIn, setIsFlyingIn] = useState<boolean>(false);

  // Swoop energetically onto the page when arriving from Home or returning from Outside view
  useEffect(() => {
    setIsFlyingIn(false);
    const raf = window.requestAnimationFrame(() => {
      setIsFlyingIn(true);
      if (flyInTimeoutRef.current) window.clearTimeout(flyInTimeoutRef.current);
      flyInTimeoutRef.current = window.setTimeout(() => {
        setIsFlyingIn(false);
      }, 620);
    });
    return () => {
      window.cancelAnimationFrame(raf);
      if (flyInTimeoutRef.current) window.clearTimeout(flyInTimeoutRef.current);
    };
  }, [flyInNonce]);

  const getCurrentBotPos = useCallback((): { x: number; y: number } | null => {
    const bot = botRef.current;
    const shell = shellRef.current;
    if (!bot || !shell) return null;
    const shellRect = shell.getBoundingClientRect();
    const botRect = bot.getBoundingClientRect();
    return {
      x: botRect.left - shellRect.left,
      y: botRect.top - shellRect.top,
    };
  }, [shellRef]);

  const checkCurrentTextOverlap = useCallback((): boolean => {
    const bot = botRef.current;
    const shell = shellRef.current;
    if (!bot || !shell) return false;
    const pos = getCurrentBotPos();
    if (!pos) return false;
    const obstacles = collectObstacleBoxes(shell, bot);
    const botBox: RectBox = {
      left: pos.x,
      top: pos.y,
      right: pos.x + BOT_W,
      bottom: pos.y + BOT_H,
    };
    return getTotalOverlap(botBox, obstacles) > 0;
  }, [getCurrentBotPos, shellRef]);

  const moveBotTo = useCallback((x: number, y: number, durationMs = 950, instant = false) => {
    const bot = botRef.current;
    if (!bot) return;
    if (transitionResetTimeoutRef.current) {
      window.clearTimeout(transitionResetTimeoutRef.current);
      transitionResetTimeoutRef.current = null;
    }

    bot.style.transition = instant
      ? 'none'
      : `left ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1), top ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1), transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1), opacity 0.35s ease`;
    bot.style.right = 'auto';
    bot.style.left = `${x}px`;
    bot.style.top = `${y}px`;
    if (!hasPositionedRef.current) {
      hasPositionedRef.current = true;
      setIsReady(true);
    }

    if (!instant) {
      transitionResetTimeoutRef.current = window.setTimeout(() => {
        if (botRef.current && !isDraggingRef.current) {
          botRef.current.style.transition =
            'transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1), opacity 0.35s ease';
        }
      }, durationMs + 40);
    }
  }, []);

  const positionBotInDarkSpot = useCallback(
    (options?: { durationMs?: number; instant?: boolean; preferNewSpot?: boolean }) => {
      const bot = botRef.current;
      const shell = shellRef.current;
      if (!bot || !shell) return false;

      const currentPos = options?.preferNewSpot ? getCurrentBotPos() : null;
      const spot = pickDarkSpot(shell, bot, currentPos);
      moveBotTo(spot.x, spot.y, options?.durationMs ?? 850, options?.instant ?? false);
      const overlaps = spot.overlap > 0;
      setIsOverText(overlaps);
      return overlaps;
    },
    [getCurrentBotPos, moveBotTo, shellRef],
  );

  const positionBotInCompanionZone = useCallback(() => {
    const bot = botRef.current;
    const stage = companionStageRef.current;
    const shell = shellRef.current;
    if (!bot || !stage || !shell) return;

    const shellRect = shell.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    if (!stageRect.width || !shellRect.width) return;

    const targetLeft = Math.max(
      16,
      Math.min(shellRect.width - BOT_W - 16, stageRect.left - shellRect.left + (stageRect.width - BOT_W) * 0.5),
    );
    const targetTop = Math.max(52, stageRect.top - shellRect.top + (stageRect.height - BOT_H) * 0.5);

    setIsOverText(false);
    moveBotTo(targetLeft, targetTop, 650, false);
  }, [companionStageRef, moveBotTo, shellRef]);

  const setCompanionQuiet = useCallback(() => {
    if (companionAnimTimeoutRef.current) {
      window.clearTimeout(companionAnimTimeoutRef.current);
      companionAnimTimeoutRef.current = null;
    }
    setCompanionAnimClass('companion-anim-quiet');
  }, []);

  const pickCompanionMode = useCallback((userText: string): CompanionMode => {
    const lower = (userText || '').toLowerCase();
    if (lower.includes('quiet') || lower.includes('silent')) {
      return COMPANION_MODES.find((m) => m.key === 'quiet') || COMPANION_MODES[4];
    }
    if (
      lower.includes('fuck it') ||
      lower.includes('why') ||
      lower.includes('idea') ||
      lower.includes('ruined')
    ) {
      const candidates = COMPANION_MODES.filter(
        (m) => m.key === 'thinking' || m.key === 'pacing' || m.key === 'talking',
      );
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    const activePool = COMPANION_MODES.filter(
      (m) => m.key !== 'quiet' && m.key !== lastCompanionModeKeyRef.current,
    );
    const pool = activePool.length > 0 ? activePool : COMPANION_MODES;
    return pool[Math.floor(Math.random() * pool.length)];
  }, []);

  const triggerCompanionAnimation = useCallback(
    (userText: string, isMomentary: boolean) => {
      if (!isInCompanionView || isDraggingRef.current || isBreathingActive) return;

      positionBotInCompanionZone();
      const chosen = pickCompanionMode(userText);
      lastCompanionModeKeyRef.current = chosen.key;

      if (companionAnimTimeoutRef.current) {
        window.clearTimeout(companionAnimTimeoutRef.current);
        companionAnimTimeoutRef.current = null;
      }

      setCompanionAnimClass('');
      window.requestAnimationFrame(() => {
        setCompanionAnimClass(chosen.animClass);
      });

      const duration = isMomentary ? Math.min(2800, chosen.duration) : chosen.duration;
      companionAnimTimeoutRef.current = window.setTimeout(() => {
        setCompanionQuiet();
      }, duration);
    },
    [isInCompanionView, isBreathingActive, positionBotInCompanionZone, pickCompanionMode, setCompanionQuiet],
  );

  // Sync breathing mode, companion docking, and dark-spot placement across view changes
  useEffect(() => {
    const bot = botRef.current;
    if (!bot) return;

    if (isBreathingActive && !isInCompanionView) {
      const circle = breathCircleRef.current;
      const shell = shellRef.current;
      if (circle && shell) {
        const shellRect = shell.getBoundingClientRect();
        const circleRect = circle.getBoundingClientRect();
        const targetLeft = Math.max(12, circleRect.left - shellRect.left - 56);
        const targetTop = Math.max(60, circleRect.top - shellRect.top + 32);
        setIsOverText(false);
        moveBotTo(targetLeft, targetTop, 850, false);
      }
      return;
    }

    if (isInCompanionView) {
      const dockTimer = window.setTimeout(() => {
        positionBotInCompanionZone();
      }, 45);
      return () => window.clearTimeout(dockTimer);
    }

    // Place smoothly in a clear dark spot once layout settles for this screen
    const settleTimer = window.setTimeout(() => {
      if (isDraggingRef.current) return;
      const alreadyPlaced = hasPositionedRef.current;
      positionBotInDarkSpot({
        durationMs: alreadyPlaced ? 850 : 0,
        instant: !alreadyPlaced,
        preferNewSpot: false,
      });
    }, 65);

    return () => window.clearTimeout(settleTimer);
  }, [
    isBreathingActive,
    isInCompanionView,
    viewKey,
    breathCircleRef,
    shellRef,
    moveBotTo,
    positionBotInCompanionZone,
    positionBotInDarkSpot,
  ]);

  // Sync companion stage docking & lively periodic companion animations
  useEffect(() => {
    if (!isInCompanionView) {
      if (companionAnimTimeoutRef.current) {
        window.clearTimeout(companionAnimTimeoutRef.current);
        companionAnimTimeoutRef.current = null;
      }
      return;
    }

    const dockTimer = window.setTimeout(() => {
      positionBotInCompanionZone();
      setCompanionQuiet();
    }, 40);

    const momentaryInterval = window.setInterval(() => {
      if (isDraggingRef.current || isBreathingActive || document.hidden) return;
      setCompanionAnimClass((currentClass) => {
        if (
          currentClass === 'companion-anim-talking' ||
          currentClass === 'companion-anim-writing' ||
          currentClass === 'companion-anim-thinking' ||
          currentClass === 'companion-anim-pacing'
        ) {
          return currentClass;
        }
        if (Math.random() < 0.7) {
          window.setTimeout(() => triggerCompanionAnimation('', true), 0);
        }
        return currentClass;
      });
    }, 6800);

    return () => {
      window.clearTimeout(dockTimer);
      window.clearInterval(momentaryInterval);
    };
  }, [
    isInCompanionView,
    isBreathingActive,
    positionBotInCompanionZone,
    setCompanionQuiet,
    triggerCompanionAnimation,
  ]);

  // Trigger companion animation when a message is sent
  useEffect(() => {
    if (companionSignal && isInCompanionView) {
      triggerCompanionAnimation(companionSignal.userText, false);
    }
  }, [companionSignal, isInCompanionView, triggerCompanionAnimation]);

  // Reset companion animation on chat fresh start
  useEffect(() => {
    if (companionResetNonce > 0 && isInCompanionView) {
      setCompanionQuiet();
    }
  }, [companionResetNonce, isInCompanionView, setCompanionQuiet]);

  // Smart dark-spot roaming: lingers in darker open spots; if it ever drifts over words, scoots away quickly
  useEffect(() => {
    if (isBreathingActive || isInCompanionView) {
      if (wanderTimeoutRef.current) {
        window.clearTimeout(wanderTimeoutRef.current);
        wanderTimeoutRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const scheduleNextMove = (delayMs: number) => {
      if (wanderTimeoutRef.current) {
        window.clearTimeout(wanderTimeoutRef.current);
      }
      wanderTimeoutRef.current = window.setTimeout(() => {
        if (cancelled) return;
        if (isDraggingRef.current || document.hidden) {
          scheduleNextMove(3500);
          return;
        }

        const bot = botRef.current;
        const shell = shellRef.current;
        if (!bot || !shell) {
          scheduleNextMove(4000);
          return;
        }

        const currentlyOverlapping = checkCurrentTextOverlap();

        // If SteadyBot is currently covering text, scoot straight to a clear dark spot right away
        if (currentlyOverlapping) {
          const stillOverlaps = positionBotInDarkSpot({ durationMs: 1150, preferNewSpot: true });
          scheduleNextMove(stillOverlaps ? 2200 : 8800 + Math.random() * 3400);
          return;
        }

        // Most of the time (~85%), glide calmly between dark open spots.
        // Occasionally (~15%), do a brief curious drift through the middle, then leave words quickly (~2s).
        const doBriefPassThrough = Math.random() < 0.15;
        if (doBriefPassThrough) {
          const shellRect = shell.getBoundingClientRect();
          const visTop = Math.max(76, -shellRect.top + 76);
          const visBottom = Math.max(
            visTop + 40,
            Math.min(Math.max(shell.clientHeight, window.innerHeight) - BOT_H - 24, window.innerHeight - shellRect.top - BOT_H - 24),
          );
          const maxX = Math.max(20, shell.clientWidth - BOT_W - 14);
          const passX = Math.floor(Math.random() * (maxX - 14)) + 14;
          const passY = Math.floor(visTop + Math.random() * Math.min(180, visBottom - visTop));

          const obstacles = collectObstacleBoxes(shell, bot);
          const passOverlap = getTotalOverlap(
            { left: passX, top: passY, right: passX + BOT_W, bottom: passY + BOT_H },
            obstacles,
          );

          moveBotTo(passX, passY, 1300, false);
          const isOver = passOverlap > 0;
          setIsOverText(isOver);
          // Never linger over words: move back to a dark spot after ~2 seconds
          scheduleNextMove(isOver ? 1900 + Math.random() * 500 : 8200 + Math.random() * 3200);
          return;
        }

        const stillOverlaps = positionBotInDarkSpot({ durationMs: 1450, preferNewSpot: true });
        scheduleNextMove(stillOverlaps ? 2100 : 8800 + Math.random() * 3600);
      }, delayMs);
    };

    scheduleNextMove(8500);

    return () => {
      cancelled = true;
      if (wanderTimeoutRef.current) {
        window.clearTimeout(wanderTimeoutRef.current);
        wanderTimeoutRef.current = null;
      }
    };
  }, [
    isBreathingActive,
    isInCompanionView,
    viewKey,
    shellRef,
    checkCurrentTextOverlap,
    moveBotTo,
    positionBotInDarkSpot,
  ]);

  // Keep SteadyBot out of the way on window resize
  useEffect(() => {
    const handleResize = () => {
      if (isDraggingRef.current || isBreathingActive) return;
      if (isInCompanionView) {
        positionBotInCompanionZone();
      } else {
        positionBotInDarkSpot({ durationMs: 500, preferNewSpot: false });
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isBreathingActive, isInCompanionView, positionBotInCompanionZone, positionBotInDarkSpot]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (trickTimeoutRef.current) window.clearTimeout(trickTimeoutRef.current);
      if (companionAnimTimeoutRef.current) window.clearTimeout(companionAnimTimeoutRef.current);
      if (wanderTimeoutRef.current) window.clearTimeout(wanderTimeoutRef.current);
      if (transitionResetTimeoutRef.current) window.clearTimeout(transitionResetTimeoutRef.current);
      if (dragRetreatTimeoutRef.current) window.clearTimeout(dragRetreatTimeoutRef.current);
    };
  }, []);

  const triggerPostDragTrick = () => {
    let trickIdx = Math.floor(Math.random() * POST_DRAG_TRICKS.length);
    if (POST_DRAG_TRICKS.length > 1 && trickIdx === lastTrickIdxRef.current) {
      trickIdx = (trickIdx + 1) % POST_DRAG_TRICKS.length;
    }
    lastTrickIdxRef.current = trickIdx;
    const trick = POST_DRAG_TRICKS[trickIdx];

    if (trickTimeoutRef.current) window.clearTimeout(trickTimeoutRef.current);

    setTrickClass('');
    window.requestAnimationFrame(() => {
      setTrickClass(trick.className);
    });

    trickTimeoutRef.current = window.setTimeout(() => {
      setTrickClass('');
    }, trick.duration);
  };

  const triggerBotCheer = () => {
    if (trickTimeoutRef.current) window.clearTimeout(trickTimeoutRef.current);

    // Alternate between exuberant double-hop sparkle cheer and occasional acrobatic stunt
    const doStunt = Math.random() < 0.35;
    if (doStunt) {
      triggerPostDragTrick();
      return;
    }

    setTrickClass('');
    window.requestAnimationFrame(() => {
      setTrickClass('robot-bouncing');
    });

    trickTimeoutRef.current = window.setTimeout(() => {
      setTrickClass('');
    }, 1050);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const bot = botRef.current;
    const shell = shellRef.current;
    if (!bot || !shell) return;

    if (dragRetreatTimeoutRef.current) {
      window.clearTimeout(dragRetreatTimeoutRef.current);
      dragRetreatTimeoutRef.current = null;
    }

    isDraggingRef.current = true;
    hasDraggedRef.current = false;
    setIsOverText(false);

    const shellRect = shell.getBoundingClientRect();
    const botRect = bot.getBoundingClientRect();
    const currentLeft = botRect.left - shellRect.left;
    const currentTop = botRect.top - shellRect.top;

    dragOffsetRef.current = {
      x: e.clientX - currentLeft,
      y: e.clientY - currentTop,
    };

    bot.setPointerCapture(e.pointerId);
    bot.style.transition = 'none';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const bot = botRef.current;
    const shell = shellRef.current;
    if (!bot || !shell) return;

    hasDraggedRef.current = true;
    const shellRect = shell.getBoundingClientRect();
    const minX = Math.max(-shellRect.left + 8, -96);
    const maxX = Math.min(window.innerWidth - shellRect.left - BOT_W - 8, shell.clientWidth + 48);
    const maxY = Math.max(60, Math.max(shell.clientHeight, window.innerHeight) - 70);
    const nextX = Math.max(minX, Math.min(maxX, e.clientX - dragOffsetRef.current.x));
    const nextY = Math.max(8, Math.min(maxY, e.clientY - dragOffsetRef.current.y));

    bot.style.right = 'auto';
    bot.style.left = `${nextX}px`;
    bot.style.top = `${nextY}px`;
  };

  const handlePointerUp = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    const bot = botRef.current;
    if (bot) {
      bot.style.transition = 'transform 0.3s cubic-bezier(0.3, 1.5, 0.5, 1), opacity 0.35s ease';
    }
    if (hasDraggedRef.current) {
      triggerPostDragTrick();

      // If dropped over words, finish the little trick and then politely drift to a dark spot
      const overlaps = checkCurrentTextOverlap();
      setIsOverText(overlaps);
      if (overlaps && !isBreathingActive) {
        dragRetreatTimeoutRef.current = window.setTimeout(() => {
          dragRetreatTimeoutRef.current = null;
          if (isDraggingRef.current || isBreathingActive) return;
          if (isInCompanionView) {
            positionBotInCompanionZone();
          } else if (checkCurrentTextOverlap()) {
            positionBotInDarkSpot({ durationMs: 1050, preferNewSpot: true });
          }
        }, 2100);
      }
    }
  };

  const handleClick = () => {
    if (hasDraggedRef.current) return;
    triggerBotCheer();
  };

  // Compute breathing SVG class and mouth path
  let breathSvgClass = '';
  let mouthPath = 'M11.6 12.4c1.2 1.3 3.6 1.3 4.8 0';
  if (isBreathingActive) {
    if (breathPhase === 'inhale') {
      breathSvgClass = 'robot-breath-inhale';
      mouthPath = 'M12.8 12.5a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0';
    } else if (breathPhase === 'hold') {
      breathSvgClass = 'robot-breath-hold';
      mouthPath = 'M12.2 12.5h3.6';
    } else if (breathPhase === 'exhale') {
      breathSvgClass = 'robot-breath-exhale';
      mouthPath = 'M11.6 12.1c1.2 1.5 3.6 1.5 4.8 0';
    }
  }

  // Compute reset props during 15-minute hold
  const showResetProps = isIn15MinHold && !!holdDistraction;
  const actionType = holdDistraction?.action;
  const showCup = showResetProps && (actionType === 'drink' || actionType === 'snack');
  const showSplash = showResetProps && actionType === 'wash';
  const showMusic = showResetProps && actionType === 'music';
  const showAir = showResetProps && (actionType === 'air' || actionType === 'ground');
  const stretchClass = showResetProps && actionType === 'stretch' ? 'reset-stretch-body' : '';
  const musicGrooveClass = showMusic ? 'reset-music-groove' : '';
  const handWipeClass = showResetProps && actionType === 'wash' ? 'reset-hand-wipe' : '';
  const isIdleFloat = !isBreathingActive && !isInCompanionView && !stretchClass && !musicGrooveClass;

  const containerClasses = [
    'robot-container flex items-center justify-center select-none',
    !isReady ? 'opacity-0' : isOverText && !isBreathingActive && !isInCompanionView ? 'opacity-75' : 'opacity-100',
    isIdleFloat ? 'robot-idle-float' : '',
    isBreathingActive ? 'robot-breathing-zoom' : '',
    isInCompanionView ? 'companion-stage-active' : '',
    isInCompanionView ? companionAnimClass : '',
    trickClass,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      id="steady-bot"
      ref={botRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={handleClick}
      className={containerClasses}
      style={{ top: '80px', right: '16px' }}
      aria-label="SteadyBot companion"
    >
      <svg
        id="steady-bot-svg"
        className={`w-12 h-14 text-teal-400 pointer-events-none shrink-0 drop-shadow-[0_0_18px_rgba(94,234,212,0.75)] overflow-visible ${breathSvgClass} ${
          isFlyingOut ? 'robot-fly-out' : isFlyingIn ? 'robot-fly-in' : ''
        }`}
        viewBox="0 0 28 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        {/* Spin / Backflip trail halo */}
        <g className="robot-spin-ring">
          <circle
            cx="14"
            cy="15"
            r="15.5"
            className="stroke-cyan-300/90"
            strokeWidth="1.5"
            strokeDasharray="6 5"
            strokeLinecap="round"
          />
          <circle
            cx="14"
            cy="15"
            r="19"
            className="stroke-teal-300/60"
            strokeWidth="1.1"
            strokeDasharray="3 7"
            strokeLinecap="round"
          />
        </g>

        {/* Cheer sparkle burst on tap */}
        <g className="robot-cheer-sparkles">
          <path d="M2 3l1.2-2.6L4.4 3 7 4.2 4.4 5.4 3.2 8 2 5.4-.6 4.2Z" className="fill-amber-300 stroke-none" />
          <path d="M23.5 1.5l1-2.2 1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1Z" className="fill-cyan-200 stroke-none" />
          <circle cx="26.5" cy="12" r="1.4" className="fill-teal-200 stroke-none" />
          <circle cx="1" cy="14" r="1.3" className="fill-amber-200 stroke-none" />
        </g>

        <g className={`robot-body-breath ${stretchClass} ${musicGrooveClass}`}>
          <g className="robot-antenna">
            <line x1="14" y1="5" x2="14" y2="1.2" className="stroke-teal-300" strokeLinecap="round" />
            <circle cx="14" cy="1" r="1.8" className="fill-cyan-200 stroke-teal-300" strokeWidth="0.9" />
          </g>

          <rect x="4" y="7.8" width="2.3" height="4.4" rx="1.1" className="fill-teal-400/75 stroke-teal-200" />
          <rect x="21.7" y="7.8" width="2.3" height="4.4" rx="1.1" className="fill-teal-400/75 stroke-teal-200" />
          <rect x="6.2" y="4.8" width="15.6" height="10.4" rx="4.8" className="fill-slate-950 stroke-teal-300" />

          <g className="robot-eyes">
            <circle cx="10.8" cy="9.5" r="1.65" className="fill-cyan-100 stroke-none" />
            <circle cx="17.2" cy="9.5" r="1.65" className="fill-cyan-100 stroke-none" />
            <circle cx="11.3" cy="9.0" r="0.55" className="fill-white stroke-none" />
            <circle cx="17.7" cy="9.0" r="0.55" className="fill-white stroke-none" />
          </g>
          <path id="robot-mouth" d={mouthPath} strokeLinecap="round" className="stroke-teal-200" strokeWidth="1.9" />

          {/* Bold speed/shake motion streaks */}
          <g className="robot-motion-lines">
            <path d="M1.2 6.2c-2 1.8-2 4.8 0 6.6" className="stroke-cyan-200" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M26.8 6.2c2 1.8 2 4.8 0 6.6" className="stroke-cyan-200" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M-1.5 7.5c-1.3 1.2-1.3 3 0 4.2" className="stroke-teal-300/90" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M29.5 7.5c1.3 1.2 1.3 3 0 4.2" className="stroke-teal-300/90" strokeWidth="1.3" strokeLinecap="round" />
          </g>

          <rect x="8.2" y="16" width="11.6" height="9.2" rx="3.8" className="fill-slate-950/95 stroke-teal-300" />
          <circle cx="14" cy="20.6" r="2.3" className="fill-teal-300/90 stroke-none robot-chest-core animate-pulse" />

          <path d="M8 17.5C5 18 4.4 21.2 6.2 22.8" strokeLinecap="round" className="stroke-teal-200 robot-arm-left" />
          <path
            d="M20 17.5C23 16.2 24.4 13.4 23.2 11.4"
            strokeLinecap="round"
            className={`stroke-teal-200 robot-arm-wave ${handWipeClass}`}
          />

          {/* Companion talking sound waves */}
          <g className="hidden companion-prop-talking">
            <path
              d="M23.5 8.5c1.6 1.2 1.6 3.2 0 4.4"
              className="stroke-cyan-200 companion-talk-wave-1"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M26.5 6.8c2.4 2 2.4 5.8 0 7.8"
              className="stroke-teal-300/90 companion-talk-wave-2"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>

          {/* Companion writing notepad & scribbling pencil */}
          <g className="hidden companion-prop-notepad">
            <rect
              x="21.5"
              y="15.5"
              width="9"
              height="10.5"
              rx="1.4"
              className="fill-slate-900 stroke-teal-200"
              strokeWidth="1.4"
            />
            <line x1="23.2" y1="18.4" x2="28.6" y2="18.4" className="stroke-cyan-200" strokeWidth="1.1" strokeLinecap="round" />
            <line x1="23.2" y1="21.0" x2="28.2" y2="21.0" className="stroke-teal-300" strokeWidth="1.1" strokeLinecap="round" />
            <line x1="23.2" y1="23.6" x2="26.8" y2="23.6" className="stroke-teal-300/80" strokeWidth="1.1" strokeLinecap="round" />
            <g className="companion-pencil-scribble">
              <line x1="20.2" y1="25.8" x2="26.4" y2="19.2" className="stroke-amber-300" strokeWidth="2.1" strokeLinecap="round" />
              <circle cx="19.6" cy="26.4" r="1.1" className="fill-amber-100 stroke-none" />
            </g>
          </g>

          {/* Companion thinking lightbulb & thought dots */}
          <g className="hidden companion-prop-thinking">
            <path d="M8.8 19.6c2.4 1.6 8 1.6 10.4 0" className="stroke-teal-200" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M9.4 21.6c2.6-1.3 6.6-1.3 9.2 0" className="stroke-cyan-200" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="20.5" cy="1.8" r="1.0" className="fill-amber-200/80 stroke-none" />
            <circle cx="22.8" cy="-0.4" r="1.3" className="fill-amber-200/90 stroke-none" />
            <g className="companion-bulb-glow">
              <circle cx="14" cy="-5.2" r="3.8" className="fill-amber-300/60 stroke-amber-200" strokeWidth="1.5" />
              <line x1="12.6" y1="-1.2" x2="15.4" y2="-1.2" className="stroke-amber-200" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="14" y1="-10.5" x2="14" y2="-12.5" className="stroke-amber-200" strokeWidth="1.4" strokeLinecap="round" />
              <line x1="9.2" y1="-7.6" x2="7.4" y2="-8.8" className="stroke-amber-200" strokeWidth="1.4" strokeLinecap="round" />
              <line x1="18.8" y1="-7.6" x2="20.6" y2="-8.8" className="stroke-amber-200" strokeWidth="1.4" strokeLinecap="round" />
              <line x1="8.8" y1="-3.8" x2="6.8" y2="-3.4" className="stroke-amber-200/90" strokeWidth="1.2" strokeLinecap="round" />
              <line x1="19.2" y1="-3.8" x2="21.2" y2="-3.4" className="stroke-amber-200/90" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          </g>

          <path d="M10.2 25.6h7.6" strokeLinecap="round" className="stroke-teal-300" />
          <path d="M11.6 26.5L14 32.2L16.4 26.5Z" className="fill-cyan-300/85 stroke-none robot-thruster" />
        </g>

        {/* Pacing floor line */}
        <g className="hidden companion-prop-floor">
          <line
            x1="-30"
            y1="30.2"
            x2="58"
            y2="30.2"
            className="stroke-teal-400/65"
            strokeWidth="1.4"
            strokeDasharray="3.5 2.5"
            strokeLinecap="round"
          />
        </g>

        {/* 15-minute hold animated props */}
        <g id="robot-reset-props" className={showResetProps ? '' : 'hidden'}>
          <g id="reset-prop-cup" className={showCup ? 'reset-drink-prop' : 'hidden reset-drink-prop'}>
            <path
              d="M0.5 16.5h6.8l-1 7.2H1.5L0.5 16.5z"
              className="fill-cyan-300/45 stroke-cyan-100"
              strokeWidth="1.5"
            />
            <line x1="1.1" y1="19.2" x2="6.7" y2="19.2" className="stroke-teal-100" strokeWidth="1.2" />
            <circle cx="3.2" cy="16" r="1.0" className="fill-cyan-100 stroke-none reset-drink-bubble-a" />
            <circle cx="5.4" cy="15.5" r="0.9" className="fill-teal-200 stroke-none reset-drink-bubble-b" />
          </g>

          <g id="reset-prop-splash" className={showSplash ? '' : 'hidden'}>
            <circle cx="8" cy="6.5" r="1.9" className="fill-cyan-200 stroke-none reset-droplet-a" />
            <circle cx="20" cy="6.5" r="1.9" className="fill-cyan-200 stroke-none reset-droplet-b" />
            <circle cx="14" cy="3.5" r="1.7" className="fill-teal-200 stroke-none reset-droplet-c" />
            <circle cx="5.5" cy="11" r="1.5" className="fill-sky-200 stroke-none reset-droplet-d" />
            <circle cx="22.5" cy="11" r="1.5" className="fill-sky-200 stroke-none reset-droplet-e" />
          </g>

          <g id="reset-prop-music" className={showMusic ? '' : 'hidden'}>
            <g className="reset-note-a">
              <circle cx="23.5" cy="7.5" r="1.8" className="fill-teal-200 stroke-none" />
              <path d="M25.1 7.5V2.2l3.2 1" className="stroke-teal-200" strokeWidth="1.5" strokeLinecap="round" />
            </g>
            <g className="reset-note-b">
              <circle cx="3" cy="6.5" r="1.6" className="fill-cyan-200 stroke-none" />
              <path d="M4.5 6.5V1.8l2.7 0.9" className="stroke-cyan-200" strokeWidth="1.4" strokeLinecap="round" />
            </g>
            <g className="reset-note-c">
              <circle cx="14" cy="1.8" r="1.4" className="fill-amber-200 stroke-none" />
              <path d="M15.3 1.8V-2.4l2.4 0.8" className="stroke-amber-200" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>

          <g id="reset-prop-air" className={showAir ? '' : 'hidden'}>
            <path
              d="M22.5 16.5c3.8 0 5.4-2.2 3.8-3.8"
              className="stroke-cyan-200 reset-air-line-1"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M22 20.8c4.8 0 6.6-2.2 5-3.8"
              className="stroke-teal-200/90 reset-air-line-2"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}
