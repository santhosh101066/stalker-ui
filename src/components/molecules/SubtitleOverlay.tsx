import React, { useEffect, useState } from 'react';
import { useVideoContext } from '@/context/video';

function cleanCueText(raw: string): string {
  return raw
    .replace(/\{\\[^}]*\}/g, '') // strip ASS/SSA override tags like {\an8}
    .replace(/<[^>]+>/g, '') // strip WebVTT/HTML tags like <i>, <c.color>
    .trim();
}

export const SubtitleOverlay: React.FC = React.memo(() => {
  const {
    playerRef,
    selectedCaptionTrack,
    controlsVisible,
    contentType,
    captionTracks,
    subtitleOffset = 0,
  } = useVideoContext();

  const [cueLines, setCueLines] = useState<string[]>([]);

  useEffect(() => {
    const videoEl = playerRef.current;
    if (!videoEl || selectedCaptionTrack === 'off') {
      setCueLines([]);
      return;
    }

    const updateCues = () => {
      const tracks = videoEl.textTracks;
      const seen = new Set<string>();
      const activeTexts: string[] = [];

      if (subtitleOffset !== 0) {
        const shiftedTime = (videoEl.currentTime || 0) - subtitleOffset;
        for (let i = 0; i < tracks.length; i++) {
          const track = tracks[i];
          if (track.mode !== 'hidden' && track.mode !== 'showing') continue;
          const cues = track.cues;
          if (!cues) continue;
          for (let j = 0; j < cues.length; j++) {
            const cue = cues[j] as VTTCue;
            if (shiftedTime >= cue.startTime && shiftedTime <= cue.endTime) {
              if (typeof cue.text === 'string') {
                const cleaned = cleanCueText(cue.text);
                if (cleaned && !seen.has(cleaned)) {
                  seen.add(cleaned);
                  activeTexts.push(cleaned);
                }
              }
            }
          }
          if (activeTexts.length > 0) break;
        }
        setCueLines(activeTexts);
        return;
      }

      for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        if (track.mode !== 'hidden' && track.mode !== 'showing') continue;
        const cues = track.activeCues;
        if (!cues) continue;
        for (let j = 0; j < cues.length; j++) {
          const cue = cues[j] as VTTCue;
          if (typeof cue.text === 'string') {
            const cleaned = cleanCueText(cue.text);
            if (cleaned && !seen.has(cleaned)) {
              seen.add(cleaned);
              activeTexts.push(cleaned);
            }
          }
        }
        if (activeTexts.length > 0) break;
      }

      setCueLines(activeTexts);
    };

    const attachedTracks = new Set<TextTrack>();
    const bindTracks = () => {
      const tracks = videoEl.textTracks;
      for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        if (!attachedTracks.has(track)) {
          attachedTracks.add(track);
          track.addEventListener('cuechange', updateCues);
        }
      }
      updateCues();
    };

    bindTracks();
    videoEl.textTracks.addEventListener('addtrack', bindTracks);
    videoEl.textTracks.addEventListener('change', updateCues);
    if (subtitleOffset !== 0) {
      videoEl.addEventListener('timeupdate', updateCues);
      videoEl.addEventListener('seeked', updateCues);
    }

    return () => {
      videoEl.textTracks.removeEventListener('addtrack', bindTracks);
      videoEl.textTracks.removeEventListener('change', updateCues);
      videoEl.removeEventListener('timeupdate', updateCues);
      videoEl.removeEventListener('seeked', updateCues);
      attachedTracks.forEach((track) => {
        track.removeEventListener('cuechange', updateCues);
      });
    };
  }, [playerRef, selectedCaptionTrack, captionTracks, subtitleOffset]);

  if (selectedCaptionTrack === 'off' || cueLines.length === 0) {
    return null;
  }

  const bottomPositionClass = controlsVisible
    ? contentType === 'tv'
      ? 'bottom-44 sm:bottom-48 md:bottom-56'
      : 'bottom-24 sm:bottom-28 md:bottom-36'
    : 'bottom-10 sm:bottom-12 md:bottom-14';

  return (
    <div
      aria-live="polite"
      className={`pointer-events-none absolute left-1/2 z-[15] flex w-[92%] max-w-3xl -translate-x-1/2 flex-col items-center gap-1 text-center transition-all duration-200 ${bottomPositionClass}`}
    >
      {cueLines.map((line, idx) => (
        <span
          key={idx}
          className="inline-block whitespace-pre-line rounded-md px-3 py-1 font-medium leading-snug shadow-lg"
          style={{
            fontSize: 'var(--caption-size, 16px)',
            color: 'var(--caption-color, #ffffff)',
            backgroundColor: 'var(--caption-bg, rgba(0, 0, 0, 0.75))',
            textShadow: '0 1px 3px rgba(0, 0, 0, 0.9)',
          }}
        >
          {line}
        </span>
      ))}
    </div>
  );
});

SubtitleOverlay.displayName = 'SubtitleOverlay';
