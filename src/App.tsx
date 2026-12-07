import { useCallback, useEffect, useState } from 'react';
import { AdvancedModeApp } from './advanced/AdvancedModeApp';
import { soundEngine } from './audio/soundEngine';
import { BasicModeApp } from './components/BasicModeApp';
import { TitleScreen } from './components/TitleScreen';

type AppMode = 'title' | 'basic' | 'advanced';

export default function App() {
  const [mode, setMode] = useState<AppMode>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'advanced') return 'advanced';
      if (params.get('autostart') === '1') return 'basic';
    }
    return 'title';
  });

  const [muted, setMuted] = useState(false);
  const [musicOn, setMusicOn] = useState(true);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleMusic = useCallback(() => {
    setMusicOn((prev) => {
      const next = !prev;
      soundEngine.setMusicEnabled(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleMute]);

  useEffect(() => {
    if (mode === 'title') {
      document.body.dataset.state = 'title';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [mode]);

  const handleStartBasic = useCallback(() => {
    soundEngine.unlockAndStartMusic();
    soundEngine.playPickup();
    setMode('basic');
  }, []);

  const handleStartAdvanced = useCallback(() => {
    soundEngine.unlockAndStartMusic();
    soundEngine.playPickup();
    setMode('advanced');
  }, []);

  const handleExitToMenu = useCallback(() => {
    soundEngine.stopFanHum();
    soundEngine.playPickup();
    setMode('title');
  }, []);

  if (mode === 'basic') {
    return (
      <BasicModeApp
        muted={muted}
        musicOn={musicOn}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
        onExitToMenu={handleExitToMenu}
      />
    );
  }

  if (mode === 'advanced') {
    return (
      <AdvancedModeApp
        muted={muted}
        onToggleMute={handleToggleMute}
        onExitToMenu={handleExitToMenu}
      />
    );
  }

  return (
    <TitleScreen
      onStartBasic={handleStartBasic}
      onStartAdvanced={handleStartAdvanced}
      muted={muted}
      onToggleMute={handleToggleMute}
    />
  );
}
