import React, { useEffect, useRef, useState } from 'react';
import type { HeroId, HudSnapshot, ScreenMode } from './types/game';
import { GameEngine } from './engine/GameEngine';
import { TitleScreen } from './components/TitleScreen';
import { CharacterSelect } from './components/CharacterSelect';
import { GameHud } from './components/GameHud';
import { DialogueOverlay } from './components/DialogueOverlay';
import { PauseControlsModal } from './components/PauseControlsModal';
import { StageResultModal } from './components/StageResultModal';

export function App() {
  const [screen, setScreen] = useState<ScreenMode>('title');
  const [heroId, setHeroId] = useState<HeroId>('wukong');
  const [runSeed, setRunSeed] = useState(0);
  const [showTitleGuide, setShowTitleGuide] = useState(false);
  const [hud, setHud] = useState<HudSnapshot | null>(null);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  useEffect(() => {
    if (screen !== 'playing' || !canvasHostRef.current) return;

    const engine = new GameEngine(canvasHostRef.current, heroId, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    void engine.init();

    return () => {
      engine.destroy();
      engineRef.current = null;
      setHud(null);
    };
  }, [screen, heroId, runSeed]);

  const handleStartHero = (selected: HeroId) => {
    setHeroId(selected);
    setRunSeed((n) => n + 1);
    setScreen('playing');
  };

  const handleRestartStage = () => {
    setRunSeed((n) => n + 1);
  };

  const handleBackToSelect = () => {
    setScreen('select');
  };

  if (screen === 'title') {
    return (
      <>
        <TitleScreen
          onStartSelect={() => setScreen('select')}
          onOpenGuide={() => setShowTitleGuide(true)}
        />
        {showTitleGuide && (
          <PauseControlsModal mode="guide" onClose={() => setShowTitleGuide(false)} />
        )}
      </>
    );
  }

  if (screen === 'select') {
    return (
      <CharacterSelect
        onBack={() => setScreen('title')}
        onConfirmHero={handleStartHero}
      />
    );
  }

  return (
    <div className="relative w-screen h-screen bg-[#0c1020] flex items-center justify-center overflow-hidden">
      {/* 16:9 Responsive PixiJS Game Viewport */}
      <div className="relative w-full h-full max-w-[177.78vh] max-h-[56.25vw] shadow-[0_0_80px_rgba(0,0,0,0.85)] overflow-hidden bg-[#14192e]">
        <div ref={canvasHostRef} className="w-full h-full" />

        {hud && (
          <GameHud
            hud={hud}
            onTogglePause={() => engineRef.current?.togglePause()}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onSelectSlot={(idx) => engineRef.current?.selectArtifactSlot(idx)}
          />
        )}

        {hud?.activeDialogue && (
          <DialogueOverlay
            lines={hud.activeDialogue}
            index={hud.dialogueIndex}
            onAdvance={() => engineRef.current?.advanceDialogue()}
            onSkip={() => engineRef.current?.skipDialogue()}
          />
        )}

        {hud?.paused && (
          <PauseControlsModal
            mode="pause"
            onClose={() => engineRef.current?.togglePause()}
            onRestart={handleRestartStage}
            onSwitchHero={handleBackToSelect}
          />
        )}

        {hud && (hud.stageClear || hud.gameOver) && (
          <StageResultModal
            clearStats={hud.stageClear}
            gameOver={hud.gameOver}
            onRetry={handleRestartStage}
            onSwitchHero={handleBackToSelect}
          />
        )}
      </div>
    </div>
  );
}

export default App;
