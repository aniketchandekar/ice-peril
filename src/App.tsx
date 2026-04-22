import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Skull, Play, CloudRain, Snowflake, Sun, Wind, CloudLightning, Radar, X, Home, ArrowRight, Zap, IceCream, MapPin, Book } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { initAudio, sounds } from './lib/sounds';
import { WeatherEffects } from './components/WeatherEffects';
import { CodexModal, CodexEntryId } from './components/CodexModal';

const GRID_W = 8;
const GRID_H = 8;

type WeatherCondition = {
  id: string;
  name: string;
  factor: number;
  color: string;
  icon: React.ElementType;
  weight: number;
};

const WEATHER_CONDITIONS: WeatherCondition[] = [
  { id: 'deepFreeze', name: 'DEEP FREEZE', factor: -2, color: 'text-blue-200', icon: Snowflake, weight: 15 },
  { id: 'snow', name: 'LIGHT SNOW', factor: -1, color: 'text-blue-300', icon: CloudRain, weight: 25 },
  { id: 'cloudy', name: 'CLOUDY', factor: 1, color: 'text-slate-300', icon: Wind, weight: 30 },
  { id: 'sunny', name: 'SUNNY', factor: 2, color: 'text-yellow-300', icon: Sun, weight: 20 },
  { id: 'heatwave', name: 'HEATWAVE', factor: 3, color: 'text-orange-500', icon: Sun, weight: 10 },
];

const getRandomWeather = () => {
  const totalWeight = WEATHER_CONDITIONS.reduce((sum, w) => sum + w.weight, 0);
  let random = Math.random() * totalWeight;
  for (const w of WEATHER_CONDITIONS) {
    if (random < w.weight) return w;
    random -= w.weight;
  }
  return WEATHER_CONDITIONS[0];
};

type PlayerConfig = {
  id: number;
  name: string;
  color: string;
  emoji: string;
  x: number;
  y: number;
};

type CardType = 'packIce' | 'hoardFish';

type Player = PlayerConfig & {
  alive: boolean;
  hand: CardType[];
  activeCard: CardType | null;
  cardPlayedAt: number;
  signal: CardType | null;
  history: { signal: CardType; actual: CardType }[];
  energy: number;
  freezeCharges: number;
  dialog: string | null;
  predictions: Record<number, CardType | null>;
};

type Shark = {
  id: number;
  x: number;
  y: number;
};

const INITIAL_PLAYERS: PlayerConfig[] = [
  { id: 0, name: 'Red', color: 'bg-red-500', emoji: '🐧', x: 3, y: 6 },
  { id: 1, name: 'Blue', color: 'bg-blue-500', emoji: '🐧', x: 1, y: 4 },
  { id: 2, name: 'Green', color: 'bg-green-500', emoji: '🐧', x: 4, y: 1 },
  { id: 3, name: 'Yellow', color: 'bg-yellow-400', emoji: '🐧', x: 6, y: 3 },
];

const initSharks = () => {
  const sharks: Shark[] = [];
  let id = 0;
  // Top edge
  for (let x = 0; x < GRID_W; x += 2) sharks.push({ id: id++, x, y: 0 });
  // Right edge
  for (let y = 2; y < GRID_H; y += 2) sharks.push({ id: id++, x: GRID_W - 1, y });
  // Bottom edge
  for (let x = GRID_W - 3; x >= 0; x -= 2) sharks.push({ id: id++, x, y: GRID_H - 1 });
  // Left edge
  for (let y = GRID_H - 3; y >= 2; y -= 2) sharks.push({ id: id++, x: 0, y });
  return sharks;
};

export default function App() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [sharks, setSharks] = useState<Shark[]>([]);
  const [localPlayerId, setLocalPlayerId] = useState<number>(0);
  const [meltedIce, setMeltedIce] = useState<string[]>([]);
  const [hoveredCell, setHoveredCell] = useState<{x: number, y: number} | null>(null);
  const [actionLog, setActionLog] = useState<{playerId: number, text: string, type: 'move' | 'push' | 'freeze', timestamp: number}[]>([]);
  const [showDeathModal, setShowDeathModal] = useState(false);
  const [hasShownDeathModal, setHasShownDeathModal] = useState(false);

  const isWater = useCallback((x: number, y: number) => {
    if (x === 0 || x === GRID_W - 1 || y === 0 || y === GRID_H - 1) return true;
    return meltedIce.includes(`${x},${y}`);
  }, [meltedIce]);

  type GamePhase = 'menu' | 'forecast' | 'negotiation' | 'predict' | 'play' | 'reveal' | 'resolution' | 'action' | 'melt' | 'gameover';
  const [phase, setPhase] = useState<GamePhase>('menu');
  const [round, setRound] = useState(1);
  const [weather, setWeather] = useState<WeatherCondition>(WEATHER_CONDITIONS[0]);
  const [rouletteItems, setRouletteItems] = useState<WeatherCondition[]>([]);
  const [revealedCards, setRevealedCards] = useState<number[]>([]);
  const [showTutorial, setShowTutorial] = useState(false);
  const [isFirstGame, setIsFirstGame] = useState(true);
  const [tutorialStep, setTutorialStep] = useState(0);
  const forecastStarted = useRef(false);
  const hasMovedInTutorial = useRef(false);
  const [currentActionPreview, setCurrentActionPreview] = useState<{title: string, steps: string[], type: string} | null>(null);

  // Codex State
  const [score, setScore] = useState<number>(0);
  const [unlockedCodex, setUnlockedCodex] = useState<CodexEntryId[]>([]);
  const [viewedCodex, setViewedCodex] = useState<CodexEntryId[]>([]);
  const [showCodex, setShowCodex] = useState(false);

  // Codex Unlock Logic
  useEffect(() => {
    if (isFirstGame || phase === 'menu') return;
    
    const newUnlocks: CodexEntryId[] = [];
    
    if (round >= 1 && phase === 'forecast' && !unlockedCodex.includes('round1')) newUnlocks.push('round1');
    if (round >= 2 && phase === 'forecast' && !unlockedCodex.includes('round2')) newUnlocks.push('round2');
    if (round >= 3 && phase === 'forecast' && !unlockedCodex.includes('round3')) newUnlocks.push('round3');
    if (round >= 5 && phase === 'forecast' && !unlockedCodex.includes('round5')) newUnlocks.push('round5');
    if (round >= 8 && phase === 'forecast' && !unlockedCodex.includes('round8')) newUnlocks.push('round8');
    if (phase === 'gameover' && !unlockedCodex.includes('gameover')) newUnlocks.push('gameover');

    if (newUnlocks.length > 0) {
      setUnlockedCodex(prev => {
        const updated = [...prev, ...newUnlocks];
        const newScore = newUnlocks.length * 20 + (updated.length === 6 ? 100 : 0);
        setScore(s => s + newScore);
        if (newUnlocks.length > 0) {
          // Play a subtle sound when unlocked
          sounds.phase(); 
        }
        return updated;
      });
    }
  }, [round, phase, isFirstGame, unlockedCodex]);

  const renderPlayerInfo = (player: Player) => {
    const isLocal = player.id === localPlayerId;
    const isDead = !player.alive;
    return (
      <div key={player.id} className={`p-3 rounded-xl border transition-all duration-500 ${
        isDead 
          ? 'bg-slate-950/50 border-slate-900 opacity-40 grayscale scale-[0.98]' 
          : isLocal ? 'bg-slate-800 border-cyan-500/50 ring-1 ring-cyan-500/20' : 'bg-slate-900 border-slate-800'
      }`}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className={`w-3 h-3 rounded-full ${player.color} ${isDead ? 'opacity-30' : ''}`} />
            <span className={`font-black text-xs uppercase tracking-widest ${isDead ? 'text-slate-600' : 'text-slate-300'}`}>
              {player.name} {isLocal && '(YOU)'}
            </span>
          </div>
          {isDead ? (
            <span className="text-[10px] font-black text-red-900 bg-red-950/30 px-2 py-0.5 rounded border border-red-900/20 uppercase">Eliminated</span>
          ) : (
            <div className="flex gap-0.5">
              {[...Array(player.energy)].map((_, i) => (
                <div key={i} className="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_5px_rgba(251,191,36,0.5)]" />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // Auto-show tutorial in first round if playing with tutorial
  useEffect(() => {
    if (isFirstGame && round === 1 && phase === 'forecast' && tutorialStep === 0) {
      setShowTutorial(true);
      setTutorialStep(1);
    }
  }, [phase, isFirstGame, round, tutorialStep]);

  // Check for local player death to show modal
  useEffect(() => {
    const lp = players.find(p => p.id === localPlayerId);
    if (lp && !lp.alive && !hasShownDeathModal && phase !== 'menu' && phase !== 'gameover' && !isFirstGame) {
      setShowDeathModal(true);
      setHasShownDeathModal(true);
    }
  }, [players, localPlayerId, hasShownDeathModal, phase, isFirstGame]);

  // Spectator Auto-Advance Logic
  useEffect(() => {
    if (isFirstGame || phase === 'menu' || phase === 'gameover') return;
    
    const localPlayer = players.find(p => p.id === localPlayerId);
    if (localPlayer?.alive) return;

    // Check if bots have finished their work for the current phase
    const botsFinished = players.every(p => p.id === localPlayerId || !p.alive || (
      (phase === 'negotiation' && p.signal) ||
      (phase === 'play' && p.activeCard) ||
      (phase === 'predict' && Object.keys(p.predictions || {}).length > 0)
    ));

    if (botsFinished) {
      const delay = (phase === 'negotiation' || phase === 'play' || phase === 'predict') ? 2000 : 3000;
      const timer = setTimeout(() => {
        if (phase === 'negotiation') setPhase('play');
        else if (phase === 'predict') setPhase('reveal');
        else if (phase === 'resolution') setPhase('action');
        else if (phase === 'action') setPhase('melt');
      }, delay);
      return () => clearTimeout(timer);
    }
  }, [phase, players, localPlayerId, isFirstGame]);

  const startGame = useCallback((tutorial: boolean = false) => {
    initAudio();
    sounds.phase();
    setIsFirstGame(tutorial);
    setTutorialStep(tutorial ? 1 : 0);
    forecastStarted.current = !tutorial;
    if (tutorial) setShowTutorial(true);
    const baseState = { 
      alive: true, 
      hand: ['packIce', 'hoardFish'] as CardType[], 
      activeCard: null, 
      cardPlayedAt: 0,
      signal: null,
      history: [],
      energy: 0,
      freezeCharges: 0,
      dialog: null,
      predictions: {}
    };

    const bottomPlayerConfig = INITIAL_PLAYERS.find(p => p.y === 6)!;
    const localPlayerConfig = INITIAL_PLAYERS.find(p => p.id === localPlayerId)!;

    setPlayers(INITIAL_PLAYERS.map(p => {
      let x = p.x;
      let y = p.y;
      
      if (p.id === localPlayerId) {
        x = bottomPlayerConfig.x;
        y = bottomPlayerConfig.y;
      } else if (p.id === bottomPlayerConfig.id) {
        x = localPlayerConfig.x;
        y = localPlayerConfig.y;
      }

      return { ...p, ...baseState, x, y };
    }));

    setSharks(initSharks());
    setMeltedIce([]);
    setRevealedCards([]);
    
    setRound(1);
    
    const chosenWeather = getRandomWeather();
    setWeather(chosenWeather);
    
    const items = Array.from({ length: 35 }).map(() => getRandomWeather());
    items[25] = chosenWeather;
    setRouletteItems(items);

    setPhase('forecast');
  }, [localPlayerId]);

  // Bot logic for Negotiation
  useEffect(() => {
    if (phase === 'negotiation') {
      // Bots decide their signals after a short delay
      const timer = setTimeout(() => {
        setPlayers(prev => prev.map(p => {
          if (p.id === localPlayerId || !p.alive || p.signal) return p;
          
          // Bot logic: Consider history of others (simplified: just consider local player for now)
          const localPlayer = prev.find(pl => pl.id === localPlayerId);
          let trustScore = 1.0;
          if (localPlayer && localPlayer.history.length > 0) {
            const truths = localPlayer.history.filter(h => h.signal === h.actual).length;
            trustScore = truths / localPlayer.history.length;
          }

          // If trust is low, bot is more likely to signal 'hoardFish'
          const baseIntent = Math.random() > 0.5 ? 'packIce' : 'hoardFish';
          const signal = trustScore < 0.5 ? 'hoardFish' : baseIntent;
          
          return { ...p, signal };
        }));
      }, 1000 + Math.random() * 1000);
      return () => clearTimeout(timer);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Handle Prediction
  const handlePrediction = useCallback((targetPlayerId: number, prediction: CardType) => {
    sounds.cardPlay();
    setPlayers(prev => {
      const pIndex = prev.findIndex(p => p.id === localPlayerId);
      if (pIndex === -1) return prev;
      
      const newPlayers = [...prev];
      const player = newPlayers[pIndex];
      newPlayers[pIndex] = {
        ...player,
        predictions: {
          ...player.predictions,
          [targetPlayerId]: prediction
        }
      };
      return newPlayers;
    });
  }, [localPlayerId]);

  // Bot logic for Predict Phase
  useEffect(() => {
    if (phase === 'predict') {
      const timer = setTimeout(() => {
        setPlayers(prev => prev.map(p => {
          if (p.id === localPlayerId || !p.alive) return p;
          
          // Bot makes predictions for all other alive players
          const newPredictions: Record<number, CardType> = {};
          prev.forEach(other => {
            if (other.id !== p.id && other.alive) {
              // Calculate trust score based on the other player's history
              let trustScore = 0.5; // Default 50/50 if no history
              if (other.history.length > 0) {
                const truths = other.history.filter(h => h.signal === h.actual).length;
                trustScore = truths / other.history.length;
              }
              
              // Randomize prediction based on their trust score
              const trustSignal = Math.random() < trustScore;
              
              if (other.signal) {
                newPredictions[other.id] = trustSignal ? other.signal : (other.signal === 'packIce' ? 'hoardFish' : 'packIce');
              } else {
                newPredictions[other.id] = Math.random() > 0.5 ? 'packIce' : 'hoardFish';
              }
            }
          });
          
          return { ...p, predictions: newPredictions };
        }));
      }, 1000 + Math.random() * 1000);
      return () => clearTimeout(timer);
    }
  }, [phase, localPlayerId]);

  // Handle Card Click
  const handleCardClick = useCallback((playerId: number, card: CardType) => {
    if (playerId !== localPlayerId) return;
    if (phase !== 'play' && phase !== 'negotiation') return;

    sounds.cardPlay();
    setPlayers(prev => {
      const pIndex = prev.findIndex(p => p.id === playerId);
      if (pIndex === -1) return prev;
      
      const player = prev[pIndex];
      if (!player.alive) return prev;

      if (phase === 'negotiation') {
         const newPlayers = [...prev];
         newPlayers[pIndex] = { ...player, signal: card };
         return newPlayers;
      }

      const cardIndex = player.hand.indexOf(card);
      if (cardIndex === -1) return prev; // Doesn't have the card

      const newPlayers = [...prev];
      newPlayers[pIndex] = {
        ...player,
        activeCard: card,
        cardPlayedAt: Date.now()
      };

      // Check if all alive players have played
      const allPlayed = newPlayers.every(p => !p.alive || p.activeCard);
      if (allPlayed) {
        setTimeout(() => setPhase('predict'), 1000);
      }

      return newPlayers;
    });
  }, [phase, localPlayerId]);

  // Bot logic for Play Phase
  useEffect(() => {
    if (phase === 'play') {
      const timer = setTimeout(() => {
        setPlayers(prev => {
          const newPlayers = [...prev];
          let changed = false;
          
          let globalTrustScore = 1.0;
          let totalLies = 0;
          let totalPlays = 0;
          
          prev.forEach(pl => {
            if (pl.history.length > 0) {
               const lies = pl.history.filter(h => h.signal !== h.actual).length;
               totalLies += lies;
               totalPlays += pl.history.length;
            }
          });
          
          if (totalPlays > 0) {
             globalTrustScore = 1 - (totalLies / totalPlays);
          }

          const aliveCount = prev.filter(pl => pl.alive).length;
          const signaledHoarders = prev.filter(pl => pl.alive && pl.signal === 'hoardFish').length;

          newPlayers.forEach((p, i) => {
            if (p.id !== localPlayerId && p.alive && !p.activeCard) {
              // Bot decides what to actually play
              let cardToPlay: CardType;
              
              // Base probabilities
              let hoardProb = 0.5;
              
              // 1. Weather factor
              if (weather.factor >= 2) {
                // High melt factor (e.g. Blizzard) -> more likely to cooperate to survive
                hoardProb -= 0.3;
              } else if (weather.factor <= 0.5) {
                // Low melt factor -> safe to hoard
                hoardProb += 0.2;
              }

              // 2. Global Trust
              if (globalTrustScore < 0.4) {
                // Low trust -> everyone is defecting, better defect to get energy
                hoardProb += 0.3;
              } else if (globalTrustScore > 0.8) {
                // High trust -> mostly cooperate
                hoardProb -= 0.2;
              }

              // 3. Signaled Hoarders
              if (signaledHoarders > aliveCount / 2) {
                // Lots of people signaled hoard -> panic, maybe hoard too or try to save
                if (p.energy < 2) hoardProb += 0.2;
                else hoardProb -= 0.2; // Try to save the ice if we have energy
              }

              // 4. Personal Energy
              if (p.energy === 0) {
                hoardProb += 0.3; // Desperate for energy
              } else if (p.energy > 3) {
                hoardProb -= 0.3; // Has plenty of energy
              }
              
              // 5. Survival (if few players left, play more aggressively)
              if (aliveCount <= 2) {
                 hoardProb += 0.2;
              }

              // Clamp probability
              hoardProb = Math.max(0, Math.min(1, hoardProb));

              // Determine intended card
              let intendedCard: CardType = Math.random() < hoardProb ? 'hoardFish' : 'packIce';

              // Check if bot has the intended card
              if (!p.hand.includes(intendedCard)) {
                // Fallback to the other card
                intendedCard = intendedCard === 'hoardFish' ? 'packIce' : 'hoardFish';
              }

              cardToPlay = intendedCard;

              const cardIndex = p.hand.indexOf(cardToPlay);
              if (cardIndex !== -1) {
                newPlayers[i] = {
                  ...p,
                  activeCard: cardToPlay,
                  cardPlayedAt: Date.now()
                };
                changed = true;
              }
            }
          });
          
          if (changed) {
            const allPlayed = newPlayers.every(p => !p.alive || p.activeCard);
            if (allPlayed) {
              setTimeout(() => setPhase('predict'), 1000);
            }
            return newPlayers;
          }
          return prev;
        });
      }, 1500 + Math.random() * 1500);
      return () => clearTimeout(timer);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Phase Transition Sounds
  useEffect(() => {
    if (phase !== 'menu') {
      if (phase === 'gameover') {
        const aliveCount = players.filter(p => p.alive).length;
        if (aliveCount === 1 && players.find(p => p.id === localPlayerId)?.alive) {
          sounds.win();
          confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 }
          });
        } else {
          sounds.error();
        }
      } else if (phase === 'resolution') {
        sounds.cardReveal();
      } else {
        sounds.phase();
      }
    }
  }, [phase, players, localPlayerId]);

  // Reveal Phase Logic
  useEffect(() => {
    if (phase === 'reveal') {
      const alivePlayers = players.filter(p => p.alive);
      let currentIndex = 0;
      
      const interval = setInterval(() => {
        if (currentIndex < alivePlayers.length) {
          const playerId = alivePlayers[currentIndex].id;
          setRevealedCards(prev => [...prev, playerId]);
          sounds.cardReveal();
          currentIndex++;
        } else {
          clearInterval(interval);
          setTimeout(() => setPhase('resolution'), 1000);
        }
      }, 600);
      
      return () => clearInterval(interval);
    } else if (phase === 'forecast') {
      setRevealedCards([]);
    }
  }, [phase]);

  // Resolution Phase Logic
  useEffect(() => {
    if (phase === 'resolution') {
      const timer = setTimeout(() => {
        setPlayers(prev => prev.map(p => {
          if (!p.alive || !p.activeCard || !p.signal) return p;
          
          let newEnergy = p.energy;
          let newFreezeCharges = p.freezeCharges || 0;

          // Prisoner's Dilemma Payoffs
          if (p.activeCard === 'hoardFish') {
            newEnergy += 1;
          } else if (p.activeCard === 'packIce') {
            newFreezeCharges += 1;
            // Synergy: Adjacent cooperators give energy
            const adjacentCooperaters = prev.filter(other =>
              other.alive && other.id !== p.id && other.activeCard === 'packIce' &&
              Math.abs(other.x - p.x) + Math.abs(other.y - p.y) === 1
            );
            if (adjacentCooperaters.length > 0) {
              newEnergy += 1;
            }
          }

          // Check predictions
          if (p.predictions) {
            Object.entries(p.predictions).forEach(([targetIdStr, predictedCard]) => {
              const targetId = parseInt(targetIdStr, 10);
              const targetPlayer = prev.find(tp => tp.id === targetId);
              if (targetPlayer && targetPlayer.activeCard === predictedCard) {
                newEnergy += 1;
              }
            });
          }

          let dialog = null;
          if (p.id !== localPlayerId) {
            if (p.signal !== p.activeCard) {
              dialog = Math.random() > 0.5 ? "Hehehe... 😈" : "Gotcha! 🐟";
            } else if (p.activeCard === 'packIce') {
              dialog = "I'm helping! 🧊";
            } else {
              dialog = "Need energy! ⚡";
            }
          }

          return {
            ...p,
            energy: newEnergy,
            freezeCharges: newFreezeCharges,
            dialog,
            history: [...p.history, { signal: p.signal, actual: p.activeCard }]
          };
        }));
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [phase]);

  // Action Phase Logic (Movement/Pushing)
  useEffect(() => {
    if (phase === 'action') {
      // Bots perform actions
      const botInterval = setInterval(() => {
        setPlayers(prev => {
          let newPlayers = [...prev];
          let changed = false;
          
          newPlayers.forEach((bot, i) => {
            if (bot.id !== localPlayerId && bot.alive) {
              if (bot.freezeCharges > 0) {
                // Find adjacent water to freeze
                const adjWater = meltedIce.filter(m => {
                  const [mx, my] = m.split(',').map(Number);
                  return Math.abs(mx - bot.x) + Math.abs(my - bot.y) === 1;
                });
                if (adjWater.length > 0) {
                  const toFreeze = adjWater[Math.floor(Math.random() * adjWater.length)];
                  const [fx, fy] = toFreeze.split(',').map(Number);
                  setMeltedIce(current => current.filter(m => m !== toFreeze));
                  newPlayers[i] = { ...bot, freezeCharges: bot.freezeCharges - 1, dialog: "Freezing! 🧊" };
                  setActionLog(log => [{ 
                    playerId: bot.id, 
                    text: `${bot.name} froze water at (${fx}, ${fy})`, 
                    type: 'freeze',
                    timestamp: Date.now() 
                  }, ...log].slice(0, 5));
                  changed = true;
                  sounds.iceFreeze();
                }
              } else if (bot.energy > 0) {
                // Find adjacent players to push
                const adjacentPlayers = newPlayers.filter(p => p.alive && p.id !== bot.id && Math.abs(p.x - bot.x) + Math.abs(p.y - bot.y) === 1);
                if (adjacentPlayers.length > 0) {
                  const target = adjacentPlayers[0];
                  const dx = target.x - bot.x;
                  const dy = target.y - bot.y;
                  const pushX = target.x + dx;
                  const pushY = target.y + dy;
                  const isWaterNow = isWater(pushX, pushY);
                  newPlayers[i] = { ...bot, energy: bot.energy - 1, dialog: "Out of my way! 🐧💨" };
                  const targetIndex = newPlayers.findIndex(p => p.id === target.id);
                  newPlayers[targetIndex] = { ...target, x: pushX, y: pushY, alive: !isWaterNow, dialog: isWaterNow ? "Aaaah! 🥶" : "Hey! 😠" };
                  setActionLog(log => [{ 
                    playerId: bot.id, 
                    text: `${bot.name} pushed ${target.name} to (${pushX}, ${pushY})`, 
                    type: 'push',
                    timestamp: Date.now() 
                  }, ...log].slice(0, 5));
                  changed = true;
                  sounds.push();
                  if (isWaterNow) sounds.splash();
                } else {
                  // Move towards center (3.5, 3.5)
                  const dx = 3.5 - bot.x;
                  const dy = 3.5 - bot.y;
                  let moveX = bot.x;
                  let moveY = bot.y;
                  if (Math.abs(dx) > Math.abs(dy)) {
                    moveX += dx > 0 ? 1 : -1;
                  } else {
                    moveY += dy > 0 ? 1 : -1;
                  }
                  // Check if empty
                  if (!newPlayers.some(p => p.alive && p.x === moveX && p.y === moveY)) {
                    newPlayers[i] = { ...bot, x: moveX, y: moveY, energy: bot.energy - 1 };
                    setActionLog(log => [{ 
                      playerId: bot.id, 
                      text: `${bot.name} moved to (${moveX}, ${moveY})`, 
                      type: 'move',
                      timestamp: Date.now() 
                    }, ...log].slice(0, 5));
                    changed = true;
                    sounds.move();
                  }
                }
              }
            }
          });
          return changed ? newPlayers : prev;
        });
      }, 1500);

      return () => {
        clearInterval(botInterval);
      };
    }
  }, [phase, localPlayerId, meltedIce, isWater]);

  const getActionPreview = useCallback((x: number, y: number) => {
    const localPlayer = players.find(p => p.id === localPlayerId);
    if (!localPlayer || !localPlayer.alive) return null;

    const dx = x - localPlayer.x;
    const dy = y - localPlayer.y;
    
    if (Math.abs(dx) + Math.abs(dy) !== 1) return null;

    const targetPlayer = players.find(p => p.alive && p.x === x && p.y === y);
    const isTargetWater = isWater(x, y);

    if (isTargetWater && localPlayer.freezeCharges > 0) {
      if (x === 0 || x === GRID_W - 1 || y === 0 || y === GRID_H - 1) return null;
      return {
        title: "FREEZE ICE",
        steps: [
          `Target water at (${x}, ${y})`,
          "Spend 1 Freeze Charge (🧊)",
          "Water turns into solid Ice!"
        ],
        type: 'freeze'
      };
    }

    if (localPlayer.energy <= 0) return null;

    if (targetPlayer) {
      return {
        title: "PUSH PENGUIN",
        steps: [
          `Target ${targetPlayer.name} at (${x}, ${y})`,
          "Spend 1 Energy (⚡)",
          `Push them to (${x + dx}, ${y + dy})!`
        ],
        type: 'push'
      };
    } else if (!isTargetWater) {
      return {
        title: "MOVE PENGUIN",
        steps: [
          `Target Ice at (${x}, ${y})`,
          "Spend 1 Energy (⚡)",
          "Move your penguin here."
        ],
        type: 'move'
      };
    }
    return null;
  }, [players, localPlayerId, isWater]);

  // Melt Phase Logic
  useEffect(() => {
    let isActive = true;

    if (phase === 'melt') {
      const hoarders = players.filter(p => p.alive && p.activeCard === 'hoardFish').length;
      const totalMelt = Math.floor(weather.factor + (hoarders * 1.5));

      let currentMelted = [...meltedIce];
      
      const getMeltable = (melted: string[]) => {
        const meltable: string[] = [];
        for (let y = 1; y < GRID_H - 1; y++) {
          for (let x = 1; x < GRID_W - 1; x++) {
            const key = `${x},${y}`;
            if (melted.includes(key)) continue;
            const isAdjWater = 
              x === 1 || x === GRID_W - 2 || y === 1 || y === GRID_H - 2 ||
              melted.includes(`${x-1},${y}`) ||
              melted.includes(`${x+1},${y}`) ||
              melted.includes(`${x},${y-1}`) ||
              melted.includes(`${x},${y+1}`);
            
            if (isAdjWater) {
              meltable.push(key);
            }
          }
        }
        return meltable;
      };

      const meltSequence = async () => {
        if (totalMelt > 0) {
          for (let i = 0; i < totalMelt; i++) {
            if (!isActive) return;
            const meltable = getMeltable(currentMelted);
            if (meltable.length === 0) break;
            const toMelt = meltable[Math.floor(Math.random() * meltable.length)];
            currentMelted = [...currentMelted, toMelt];
            setMeltedIce(currentMelted);
            sounds.iceMelt();
            
            // Wait a bit between each melt for animation
            await new Promise(resolve => setTimeout(resolve, 400));
          }
        } else if (totalMelt < 0) {
          const freezeCount = Math.abs(totalMelt);
          for (let i = 0; i < freezeCount; i++) {
            if (!isActive) return;
            if (currentMelted.length === 0) break;
            
            const getFreezable = (melted: string[]) => {
              return melted.filter(key => {
                const [x, y] = key.split(',').map(Number);
                const adj = [`${x-1},${y}`, `${x+1},${y}`, `${x},${y-1}`, `${x},${y+1}`];
                return adj.some(a => {
                  const [ax, ay] = a.split(',').map(Number);
                  if (ax <= 0 || ax >= GRID_W - 1 || ay <= 0 || ay >= GRID_H - 1) return false;
                  return !melted.includes(a);
                });
              });
            };

            let freezable = getFreezable(currentMelted);
            let toFreeze: string;
            if (freezable.length === 0) {
              toFreeze = currentMelted[Math.floor(Math.random() * currentMelted.length)];
            } else {
              toFreeze = freezable[Math.floor(Math.random() * freezable.length)];
            }
            
            currentMelted = currentMelted.filter(m => m !== toFreeze);
            setMeltedIce(currentMelted);
            sounds.iceFreeze();
            await new Promise(resolve => setTimeout(resolve, 400));
          }
        }

        if (!isActive) return;

        // Kill players
        let splashed = false;
        setPlayers(prev => prev.map(p => {
          if (!p.alive) return p;
          if (currentMelted.includes(`${p.x},${p.y}`)) {
            splashed = true;
            return { ...p, alive: false, dialog: "Aaaah! 🥶" };
          }
          return p;
        }));
        if (splashed) sounds.splash();

        setTimeout(() => {
          if (!isActive) return;
          setPlayers(prev => {
            const aliveCount = prev.filter(p => p.alive).length;
            if (aliveCount <= 1) {
              setPhase('gameover');
              return prev;
            } else if (!isFirstGame) {
              setRound(r => r + 1);
              const nextWeather = getRandomWeather();
              setWeather(nextWeather);
              const items = Array.from({ length: 35 }).map(() => getRandomWeather());
              items[25] = nextWeather;
              setRouletteItems(items);
              
              setPhase('forecast');
              return prev.map(p => ({
                ...p,
                activeCard: null,
                signal: null,
                predictions: {},
                dialog: null
              }));
            }
            return prev;
          });
        }, 2000);
      };

      meltSequence();
    }

    return () => {
      isActive = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Shark Movement Loop
  useEffect(() => {
    if (phase === 'menu') return;
    
    const interval = setInterval(() => {
      setSharks(prev => prev.map(shark => {
        let { x, y } = shark;
        // Move clockwise around the perimeter
        if (y === 0 && x < GRID_W - 1) x++;
        else if (x === GRID_W - 1 && y < GRID_H - 1) y++;
        else if (y === GRID_H - 1 && x > 0) x--;
        else if (x === 0 && y > 0) y--;
        return { ...shark, x, y };
      }));
    }, 200);

    return () => clearInterval(interval);
  }, [phase]);

  const handleGridClick = (x: number, y: number) => {
    if (phase !== 'action' && !(isFirstGame && tutorialStep === 8)) return;
    const localPlayer = players.find(p => p.id === localPlayerId);
    if (!localPlayer || !localPlayer.alive) return;

    const dx = x - localPlayer.x;
    const dy = y - localPlayer.y;
    
    // Must be adjacent (manhattan distance 1)
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;

    const targetPlayer = players.find(p => p.alive && p.x === x && p.y === y);
    const isTargetWater = isWater(x, y);

    if (isTargetWater && localPlayer.freezeCharges > 0) {
      if (x === 0 || x === GRID_W - 1 || y === 0 || y === GRID_H - 1) {
        sounds.error();
        return;
      }
      sounds.iceFreeze();
      setMeltedIce(prev => prev.filter(m => m !== `${x},${y}`));
      setPlayers(prev => prev.map(p => p.id === localPlayerId ? { ...p, freezeCharges: p.freezeCharges - 1 } : p));
      if (isFirstGame && tutorialStep === 8) hasMovedInTutorial.current = true;
      return;
    }

    if (localPlayer.energy <= 0) {
      sounds.error();
      return;
    }

    if (targetPlayer) {
      sounds.push();
      // Push
      const pushX = x + dx;
      const pushY = y + dy;
      const isWaterNow = isWater(pushX, pushY);
      if (isWaterNow) sounds.splash();
      
      setPlayers(prev => prev.map(p => {
        if (p.id === localPlayerId) {
          return { ...p, energy: p.energy - 1 };
        }
        if (p.id === targetPlayer.id) {
          return { ...p, x: pushX, y: pushY, alive: !isWaterNow, dialog: isWaterNow ? "Aaaah! 🥶" : "Hey! 😠" };
        }
        return p;
      }));
      if (isFirstGame && tutorialStep === 8) hasMovedInTutorial.current = true;
    } else if (!isTargetWater) {
      sounds.move();
      // Move
      setPlayers(prev => prev.map(p => {
        if (p.id === localPlayerId) {
          return { ...p, x, y, energy: p.energy - 1 };
        }
        return p;
      }));
      if (isFirstGame && tutorialStep === 8) hasMovedInTutorial.current = true;
    }
  };

  const renderHand = (playerId: number, position: 'top' | 'bottom' | 'left' | 'right') => {
    const player = players.find(p => p.id === playerId);
    if (!player) return null;

    const isVertical = position === 'left' || position === 'right';
    const flexDirection = isVertical ? 'flex-col' : 'flex-row';
    const isLocalPlayer = playerId === localPlayerId;

    return (
      <div className={`flex ${flexDirection} items-center gap-3 bg-slate-800/90 p-3 rounded-2xl backdrop-blur-md border border-slate-700 shadow-2xl z-20 pointer-events-auto ${showTutorial && isFirstGame && (tutorialStep >= 3 && tutorialStep <= 6) ? 'z-[80] ring-4 ring-cyan-500/30' : ''}`}>
        {/* Player Info */}
        <div className={`flex items-center gap-2 ${isVertical ? 'flex-col' : ''}`}>
          <div className={`w-4 h-4 rounded-full ${player.color} shadow-sm`} />
          <span className="font-bold text-slate-200 text-sm">{player.name}</span>
          <div className={`flex gap-1 ${isVertical ? 'flex-col' : ''}`}>
            <span className={`bg-cyan-900/50 text-cyan-400 text-[10px] px-1.5 py-0.5 rounded font-bold border border-cyan-700/50 ${showTutorial && isFirstGame && tutorialStep === 8 && isLocalPlayer ? 'tutorial-highlight' : ''}`} title="Freeze Charges (🧊): Spend during Action phase to freeze water into ice.">
              {player.freezeCharges} 🧊
            </span>
            <span className={`bg-amber-900/50 text-amber-400 text-[10px] px-1.5 py-0.5 rounded font-bold border border-amber-700/50 ${showTutorial && isFirstGame && tutorialStep === 8 && isLocalPlayer ? 'tutorial-highlight' : ''}`} title="Energy (⚡): Spend during Action phase to move or push others.">
              {player.energy} ⚡
            </span>
            <span className="bg-red-900/50 text-red-400 text-[10px] px-1.5 py-0.5 rounded font-bold border border-red-700/50" title="Betrayals (🔪): Number of times this player signaled Pack Ice but played Hoard Fish.">
              {player.history.filter(h => h.signal === 'packIce' && h.actual === 'hoardFish').length} 🔪
            </span>
          </div>
        </div>

        {/* Cards */}
        <div className={`flex ${flexDirection} gap-2 items-center`}>
          {player.hand.map((card, i) => {
            if (isLocalPlayer) {
              const isFirstMatch = player.hand.findIndex(c => c === card) === i;
              const isSignaled = phase === 'negotiation' && player.signal === card && isFirstMatch;
              const isPulsing = showTutorial && isFirstGame && (
                (tutorialStep === 3) || 
                (tutorialStep === 4 && card === 'packIce' && isFirstMatch) || 
                (tutorialStep === 5 && card === 'hoardFish' && isFirstMatch)
              );
              return (
                <div 
                  key={i} 
                  onClick={() => handleCardClick(player.id, card)}
                  className={`relative w-12 h-16 sm:w-14 sm:h-20 rounded-lg border-2 flex flex-col items-center justify-center bg-white shadow-md transform transition-all hover:-translate-y-1 cursor-pointer ${
                    card === 'packIce' ? 'border-cyan-400 text-cyan-600' : 'border-amber-400 text-amber-600'
                  } ${isSignaled ? 'ring-4 ring-cyan-500 ring-offset-2 ring-offset-slate-800 scale-105' : ''} ${
                    isPulsing ? 'tutorial-highlight scale-110' : ''
                  }`}
                  title={card === 'packIce' ? 'Pack Ice (Cooperate): Grants 1 Freeze Charge. Helps prevent ice from melting.' : 'Hoard Fish (Defect): Grants 1 Energy. Increases the melt rate of the ice.'}
                >
                  <span className="text-xl sm:text-2xl">{card === 'packIce' ? '🧊' : '🐟'}</span>
                  {isSignaled && (
                    <div className="absolute -top-2 -right-2 bg-cyan-500 text-white p-1 rounded-full shadow-lg">
                      <Radar size={12} />
                    </div>
                  )}
                  {showTutorial && isFirstGame && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/60 opacity-0 hover:opacity-100 transition-opacity rounded-lg">
                      <span className="text-[8px] font-black text-white text-center px-1">
                        {tutorialStep === 3 && (card === 'packIce' ? "SIGNAL: HELP" : "SIGNAL: GREED")}
                        {tutorialStep === 4 && (card === 'packIce' ? "+1 FREEZE" : "+1 ENERGY")}
                      </span>
                    </div>
                  )}
                  {/* Tutorial specific labels that are always visible */}
                  {showTutorial && isFirstGame && tutorialStep === 3 && (
                    <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap bg-amber-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded shadow-lg animate-bounce z-[90]">
                      {card === 'packIce' ? "CAN LIE!" : "CAN LIE!"}
                    </div>
                  )}
                  {(tutorialStep === 4 || tutorialStep === 5) && showTutorial && isFirstGame && (
                    <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap bg-cyan-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded shadow-lg z-[90]">
                      {tutorialStep === 4 ? (card === 'packIce' ? "COOPERATE" : "") : (card === 'hoardFish' ? "DEFECT" : "")}
                    </div>
                  )}
                </div>
              );
            } else {
              return (
                <div key={i} className="relative w-12 h-16 sm:w-14 sm:h-20 rounded-lg border-2 border-slate-600 bg-slate-700 shadow-md flex items-center justify-center">
                  <div className="w-8 h-12 sm:w-10 sm:h-16 border border-slate-500/50 rounded bg-slate-600/50 flex items-center justify-center">
                    <span className="text-slate-500 text-xs sm:text-sm">❄️</span>
                  </div>
                </div>
              );
            }
          })}
          {player.hand.length === 0 && (
            <div className="text-slate-500 text-xs italic py-4 px-2 text-center">Out of cards</div>
          )}

            {/* Played Card Sent Forward */}
            {player.activeCard && (
              <div className={`relative w-12 h-16 sm:w-14 sm:h-20 rounded-lg border-2 flex flex-col items-center justify-center shadow-xl transform scale-110 z-20 animate-in zoom-in duration-300 ${
                isVertical ? (position === 'left' ? 'ml-4' : 'mr-4') : (position === 'top' ? 'mt-4' : 'mb-4')
              } ${
                isLocalPlayer || ['resolution', 'action', 'melt', 'gameover'].includes(phase) || revealedCards.includes(player.id)
                  ? (player.activeCard === 'packIce' ? 'bg-white border-cyan-400 text-cyan-600 flip-in' : 'bg-white border-amber-400 text-amber-600 flip-in')
                  : 'bg-slate-700 border-slate-600'
              }`}
              title={isLocalPlayer || ['resolution', 'action', 'melt', 'gameover'].includes(phase) || revealedCards.includes(player.id) ? (player.activeCard === 'packIce' ? 'Played: Pack Ice (Cooperate)' : 'Played: Hoard Fish (Defect)') : 'Hidden Card'}
              >
                {isLocalPlayer || ['resolution', 'action', 'melt', 'gameover'].includes(phase) || revealedCards.includes(player.id) ? (
                  <>
                    <span className="text-xl sm:text-2xl">{player.activeCard === 'packIce' ? '🧊' : '🐟'}</span>
                    <div className="absolute -bottom-2 bg-slate-800 text-slate-200 text-[8px] font-bold px-2 py-0.5 rounded-full border border-slate-600">
                      PLAYED
                    </div>
                  </>
                ) : (
                  <div className="w-8 h-12 sm:w-10 sm:h-16 border border-slate-500/50 rounded bg-slate-600/50 flex items-center justify-center">
                    <span className="text-slate-500 text-xs sm:text-sm">❄️</span>
                  </div>
                )}
              </div>
            )}
        </div>

        {/* Signal Indicator */}
        {player.signal && (phase === 'negotiation' || phase === 'predict') && (
          <div className={`mt-2 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-tighter flex items-center gap-1 ${
            player.signal === 'packIce' ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
          }`}>
            <Radar size={10} />
            {isLocalPlayer ? 'Signaling:' : 'Signals:'} {player.signal === 'packIce' ? 'Cooperate' : 'Defect'}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden flex font-sans">
      
      {/* LEFT COLUMN: Board Area */}
      <div className={`flex-1 relative flex items-center justify-center bg-gradient-to-br from-slate-900 to-blue-950 overflow-hidden ${showTutorial && isFirstGame && [1, 3, 4, 5, 6, 7, 8, 9, 10].includes(tutorialStep) ? 'z-[80]' : 'z-0'}`}>
        
        {/* Background Title & Weather Info (Moved to Sidebar, but keeping a subtle watermark here) */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-0 pointer-events-none">
          <h1 className="text-6xl md:text-8xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-br from-cyan-400/10 to-blue-600/10 text-center leading-none">
            ICE<br/>PERIL
          </h1>
        </div>

        {/* Game Content */}
        <AnimatePresence>
          {['forecast', 'negotiation', 'predict', 'play', 'reveal', 'resolution', 'action', 'melt', 'gameover'].includes(phase) && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1 }}
              className="relative w-full max-w-[800px] aspect-square flex items-center justify-center"
            >
              {/* Player Hands (Uno Style) - Positioned relative to this container */}
              <div className={`absolute top-0 left-1/2 -translate-x-1/2 pointer-events-auto z-20 ${showTutorial && isFirstGame && [3, 4, 5, 6].includes(tutorialStep) ? 'z-[80]' : ''}`}>
                {renderHand(2, 'top')} {/* Green */}
              </div>
              <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 pointer-events-auto z-20 ${showTutorial && isFirstGame && [3, 4, 5, 6].includes(tutorialStep) ? 'z-[80]' : ''}`}>
                {renderHand(0, 'bottom')} {/* Red */}
              </div>
              <div className={`absolute left-0 top-1/2 -translate-y-1/2 pointer-events-auto z-20 ${showTutorial && isFirstGame && [3, 4, 5, 6].includes(tutorialStep) ? 'z-[80]' : ''}`}>
                {renderHand(1, 'left')} {/* Blue */}
              </div>
              <div className={`absolute right-0 top-1/2 -translate-y-1/2 pointer-events-auto z-20 ${showTutorial && isFirstGame && [3, 4, 5, 6].includes(tutorialStep) ? 'z-[80]' : ''}`}>
                {renderHand(3, 'right')} {/* Yellow */}
              </div>

              {/* Grid Container */}
              <div className={`bg-blue-950 p-2 sm:p-3 rounded-3xl shadow-[0_0_50px_rgba(30,58,138,0.5)] border-8 border-blue-900 relative overflow-hidden z-10 pointer-events-auto ${showTutorial && isFirstGame && [1, 8].includes(tutorialStep) ? 'z-[80]' : ''}`}>
                {/* Water animation background */}
                <div className="absolute inset-0 opacity-30 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-400 to-transparent animate-pulse pointer-events-none" />
                
                <div
                  className="grid gap-1 relative z-10"
                  style={{
                    gridTemplateColumns: `repeat(${GRID_W}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: GRID_H }).map((_, y) => (
                    Array.from({ length: GRID_W }).map((_, x) => {
                      const isW = isWater(x, y);
                      const cellSharks = sharks.filter(s => s.x === x && s.y === y);
                      const cellPlayers = players.filter(p => p.x === x && p.y === y);
                      const alivePlayer = cellPlayers.find(p => p.alive);
                      const deadPlayers = cellPlayers.filter(p => !p.alive);

                      const localPlayer = players.find(p => p.id === localPlayerId);
                      const isAdjacentToLocal = (phase === 'action' || (isFirstGame && tutorialStep === 8)) && localPlayer?.alive && localPlayer.energy > 0 && (Math.abs(x - localPlayer.x) + Math.abs(y - localPlayer.y) === 1);
                      const isHovered = hoveredCell?.x === x && hoveredCell?.y === y;

                      let cellTitle = isW ? "Water: Falling in eliminates you!" : "Ice: Safe to stand on.";
                      if (alivePlayer) cellTitle = `${alivePlayer.name} (Alive)`;
                      else if (deadPlayers.length > 0) cellTitle = "A penguin died here.";
                      else if (cellSharks.length > 0) cellTitle = "Shark! Danger!";

                      return (
                        <div
                          key={`${x}-${y}`}
                          onClick={() => handleGridClick(x, y)}
                          onMouseEnter={() => {
                            setHoveredCell({x, y});
                            if (phase === 'action' || (isFirstGame && tutorialStep === 8)) setCurrentActionPreview(getActionPreview(x, y));
                          }}
                          onMouseLeave={() => {
                            setHoveredCell(null);
                            setCurrentActionPreview(null);
                          }}
                          title={cellTitle}
                          className={`
                            w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 rounded flex items-center justify-center text-lg sm:text-2xl select-none relative transition-all
                            bg-blue-500/40 border border-blue-400/20
                            ${isAdjacentToLocal ? 'cursor-pointer ring-4 ring-amber-400 ring-inset z-30 hover:bg-amber-400/30' : ''}
                            ${isHovered && isAdjacentToLocal ? 'ring-white bg-white/20' : ''}
                            ${showTutorial && isFirstGame && tutorialStep === 8 && isAdjacentToLocal ? 'ring-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.5)]' : ''}
                          `}
                        >
                          {showTutorial && isFirstGame && tutorialStep === 8 && isAdjacentToLocal && (
                            <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-[90] pointer-events-none">
                              <motion.div
                                initial={{ scale: 0, y: 10 }}
                                animate={{ scale: 1, y: 0 }}
                                className={`px-1.5 py-0.5 rounded text-[8px] font-black text-white whitespace-nowrap shadow-lg ${
                                  isW ? 'bg-cyan-500' : (alivePlayer ? 'bg-red-500' : 'bg-amber-500')
                                }`}
                              >
                                {isW ? 'FREEZE 🧊' : (alivePlayer ? 'PUSH 🐧' : 'MOVE ⚡')}
                              </motion.div>
                              <div className={`w-0 h-0 border-x-4 border-x-transparent border-t-4 mx-auto ${
                                isW ? 'border-t-cyan-500' : (alivePlayer ? 'border-t-red-500' : 'border-t-amber-500')
                              }`} />
                            </div>
                          )}
                          <AnimatePresence>
                            {!isW && (
                              <motion.div
                                key={`ice-${x}-${y}`}
                                initial={false}
                                exit={{ scale: 0, opacity: 0, rotate: 15 }}
                                transition={{ duration: 0.5 }}
                                className="absolute inset-0 bg-cyan-50 border-b-4 border-cyan-200 shadow-sm rounded"
                              />
                            )}
                          </AnimatePresence>
                          
                          {alivePlayer && (
                            <div className={`relative flex items-center justify-center w-full h-full rounded shadow-md ${alivePlayer.color} z-20 ${showTutorial && isFirstGame && tutorialStep === 1 && alivePlayer.id === localPlayerId ? 'tutorial-highlight scale-110' : ''}`}>
                              <span className="drop-shadow-md">{alivePlayer.emoji}</span>

                              {/* Thought Bubble for Signal */}
                              {alivePlayer.signal && ['negotiation', 'predict', 'play', 'reveal'].includes(phase) && (
                                <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-white rounded-2xl px-2 py-1 shadow-lg z-50 flex items-center justify-center text-lg animate-bounce after:content-[''] after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-4 after:border-transparent after:border-t-white">
                                  <span className="opacity-50 mr-1 text-xs">💭</span>
                                  {alivePlayer.signal === 'packIce' ? '🧊' : '🐟'}
                                </div>
                              )}
                            </div>
                          )}
                          
                          {!alivePlayer && cellSharks.length > 0 ? (
                            <span className="drop-shadow-lg z-10 animate-bounce">🦈</span>
                          ) : !alivePlayer && deadPlayers.length > 0 ? (
                            <Skull size={18} className="text-slate-900 opacity-60 z-0" />
                          ) : null}
                        </div>
                      );
                    })
                  ))}
                </div>
                
                {/* Weather Effects Overlay */}
                {(!isFirstGame || tutorialStep >= 3) && <WeatherEffects weatherId={weather.id} />}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* RIGHT COLUMN: Sidebar / Control Center */}
      <div className={`w-[400px] lg:w-[480px] bg-slate-900 border-l border-slate-800 flex flex-col shadow-2xl relative transition-all duration-300 ${showTutorial && isFirstGame && [2, 3, 5].includes(tutorialStep) ? 'z-[80]' : 'z-50'}`}>
        
        {/* Header */}
        <div className="p-6 border-b border-slate-800 bg-slate-900/50 flex justify-between items-center">
          <h1 className="text-2xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500" title="Penguin Ice Peril - A game of trust and survival">
            Penguin Ice Peril
          </h1>
          <div className="flex items-center gap-2">
            {/* Score Display */}
            {score > 0 && (
              <div className="px-3 py-1.5 bg-indigo-500/10 border border-indigo-500/30 rounded-lg flex items-center gap-2">
                <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Score</span>
                <span className="text-sm font-black text-indigo-200">{score}</span>
              </div>
            )}
            
            {/* Codex Button */}
            <button
              onClick={() => {
                setShowCodex(true);
                setViewedCodex(unlockedCodex); // Mark all current as viewed
              }}
              className="relative p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors border border-slate-700 hover:border-slate-500"
              title="Open Codex (Educational Game Theory)"
            >
              <Book size={20} />
              {unlockedCodex.length > viewedCodex.length && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-slate-900 shadow-[0_0_8px_rgba(239,68,68,0.8)] animate-pulse" />
              )}
            </button>

            {phase !== 'menu' && (
              <button 
                onClick={() => setPhase('menu')} 
                className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors border border-slate-700 hover:border-slate-500" 
                title="Return to Main Menu"
              >
                <Home size={20} />
              </button>
            )}
          </div>
        </div>
        
        {phase !== 'menu' && (
          <div className="p-6 border-b border-slate-800 bg-slate-900/50 pt-0">
            <div className="mt-4 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Round {round}</span>
                  <div className={`flex items-center gap-2 font-black text-lg ${weather.color}`} title="Current Weather: Affects how much ice melts or freezes this round.">
                    <weather.icon size={20} />
                    <span>{weather.name}</span>
                  </div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter bg-slate-800 px-2 py-0.5 rounded w-fit border border-slate-700" title="Melt Rate: Positive values melt ice, negative values freeze water.">
                    Melt Rate: {weather.factor > 0 ? '+' : ''}{weather.factor}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Sidebar Content based on Phase */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6 relative">
          
          {phase === 'menu' && (
            <div className="flex flex-col items-center justify-center h-full gap-8">
              <div className="text-center space-y-4 w-full">
                <h2 className="text-xl font-black text-white tracking-wide uppercase">Choose Penguin</h2>
                <div className="grid grid-cols-2 gap-3 w-full">
                  {INITIAL_PLAYERS.map(p => (
                    <button
                      key={p.id}
                      onClick={() => setLocalPlayerId(p.id)}
                      className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 ${
                        localPlayerId === p.id 
                          ? 'border-cyan-400 bg-slate-800 shadow-[0_0_20px_rgba(34,211,238,0.2)]' 
                          : 'border-slate-700 bg-slate-800/50 hover:bg-slate-700'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-full ${p.color} shadow-md flex items-center justify-center text-xl`}>
                        {p.emoji}
                      </div>
                      <span className="font-bold text-sm text-slate-200">{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 w-full">
                <button
                  onClick={() => startGame(false)}
                  className="w-full flex items-center justify-center gap-2 py-4 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl font-black text-xl transition-all hover:scale-[1.02] shadow-lg"
                >
                  <Play fill="currentColor" size={24} />
                  QUICK START
                </button>
                <button
                  onClick={() => startGame(true)}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-sm transition-all shadow-lg"
                >
                  PLAY WITH TUTORIAL
                </button>
                <button
                  onClick={() => setShowTutorial(true)}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold text-sm transition-all border border-slate-700"
                >
                  HOW TO PLAY (RULES)
                </button>
              </div>
            </div>
          )}



          {phase === 'forecast' && (!isFirstGame || tutorialStep >= 2) && (
            <div className="flex flex-col items-center text-center w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
              <Radar size={40} className={`text-cyan-400 mb-4 animate-[spin_3s_linear_infinite] ${showTutorial && tutorialStep === 2 ? 'ring-4 ring-cyan-500 rounded-full animate-pulse shadow-[0_0_20px_rgba(6,182,212,0.5)]' : ''}`} />
              <h2 className="text-2xl font-black text-white mb-2">RADAR</h2>
              <p className="text-slate-400 text-sm mb-6">Forecasting weather...</p>
              
              {/* Roulette */}
              <div className={`h-24 overflow-hidden relative border-y-2 border-slate-700 w-full bg-slate-950 rounded-lg shadow-inner ${showTutorial && isFirstGame && tutorialStep === 2 ? 'tutorial-highlight' : ''}`}>
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                  <div className="w-full h-12 border-y border-cyan-500/50 bg-cyan-500/10" />
                  <div className="absolute left-2 w-0 h-0 border-y-6 border-y-transparent border-l-[8px] border-l-cyan-400" />
                  <div className="absolute right-2 w-0 h-0 border-y-6 border-y-transparent border-r-[8px] border-r-cyan-400" />
                </div>
                <motion.div
                  initial={{ y: 0 }}
                  animate={(forecastStarted.current && (!showTutorial || tutorialStep > 2)) ? { y: -(25 * 48) } : { y: 0 }}
                  transition={{ duration: 4, ease: [0.15, 0.8, 0.15, 1] }}
                  onAnimationComplete={() => {
                    if (!forecastStarted.current) return; // Don't fire on initial mount
                    if (isFirstGame && tutorialStep === 2) {
                      setTutorialStep(3);
                      setShowTutorial(true);
                    }
                    setTimeout(() => setPhase('negotiation'), 1500);
                  }}
                  className="flex flex-col items-center pt-6"
                >
                  {rouletteItems.map((item, i) => {
                    const Icon = item.icon;
                    return (
                      <div key={i} className={`h-12 flex items-center justify-center text-xl font-black tracking-widest ${item.color}`}>
                        <Icon className="mr-3" size={20} />
                        {item.name}
                      </div>
                    );
                  })}
                </motion.div>
              </div>
            </div>
          )}

          {phase === 'negotiation' && (!isFirstGame || [3, 4, 5].includes(tutorialStep)) && (
            <div className="flex flex-col items-center gap-4 w-full animate-in fade-in slide-in-from-bottom-4">
              {(() => {
                const lp = players.find(p => p.id === localPlayerId);
                if (lp && !lp.alive && !isFirstGame) {
                  return (
                    <div className="w-full text-center text-slate-400 font-bold bg-slate-800 p-3 rounded-xl border border-slate-700 animate-pulse">
                      SPECTATING: Bots are negotiating...
                    </div>
                  );
                }
                
                if (lp?.signal) {
                  if (players.every(p => !p.alive || p.signal)) {
                    return !isFirstGame ? (
                      <button 
                        onClick={() => setPhase('play')}
                        className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-white rounded-xl font-black shadow-lg transition-all hover:scale-[1.02]"
                      >
                        LOCK SIGNAL & PROCEED
                      </button>
                    ) : (
                      <div className="w-full text-center text-cyan-400 font-bold bg-slate-800 p-3 rounded-xl border border-slate-700">
                        Signal Locked
                      </div>
                    );
                  }
                  return (
                    <div className="w-full text-center text-cyan-400 font-bold animate-pulse text-sm uppercase tracking-tighter bg-slate-800 p-3 rounded-xl border border-slate-700">
                      Waiting for bots...
                    </div>
                  );
                }
                
                return (
                  <div className="w-full text-center text-amber-400 font-bold text-sm uppercase tracking-tighter bg-slate-800 p-3 rounded-xl border border-slate-700">
                    Awaiting your signal
                  </div>
                );
              })()}
              <div className="bg-cyan-900/50 text-cyan-100 p-4 rounded-xl w-full text-center border border-cyan-500/30">
                <h3 className="font-black text-lg tracking-wide mb-1">NEGOTIATION</h3>
                <p className="text-sm text-cyan-200/80">Click a card on the board to signal your intent.</p>
              </div>
            </div>
          )}

          {phase === 'play' && !isFirstGame && (
            <div className="flex flex-col items-center gap-4 w-full animate-in fade-in slide-in-from-bottom-4">
              {players.find(p => p.id === localPlayerId)?.alive ? (
                <div className="bg-red-900/40 text-red-100 p-4 rounded-xl w-full text-center border border-red-500/30 animate-pulse">
                  <h3 className="font-black text-lg tracking-wide mb-1">PLAY PHASE</h3>
                  <p className="text-sm text-red-200/80">Select your actual card to play!</p>
                </div>
              ) : (
                <div className="w-full text-center text-slate-400 font-bold bg-slate-800 p-3 rounded-xl border border-slate-700 animate-pulse">
                  SPECTATING: Bots are making their moves...
                </div>
              )}
            </div>
          )}

          {(phase === 'predict' || (isFirstGame && tutorialStep === 5)) && (
            <div className="flex flex-col gap-4 w-full animate-in fade-in slide-in-from-bottom-4">
              {(() => {
                const lp = players.find(p => p.id === localPlayerId);
                if (lp && !lp.alive && !isFirstGame) {
                  return (
                    <div className="w-full text-center text-slate-400 font-bold bg-slate-800 p-3 rounded-xl border border-slate-700 animate-pulse mb-2">
                      SPECTATING: Bots are predicting...
                    </div>
                  );
                }
                
                return !isFirstGame ? (
                  <button 
                    onClick={() => setPhase('reveal')}
                    className="w-full py-3 bg-cyan-500 hover:bg-cyan-400 text-white font-black rounded-xl transition-all shadow-lg hover:scale-[1.02]"
                  >
                    REVEAL CARDS
                  </button>
                ) : (
                  <div className="w-full py-3 bg-slate-800 text-cyan-400 font-bold rounded-xl border border-slate-700 text-center uppercase tracking-widest text-xs">
                    Guessing Phase Active
                  </div>
                );
              })()}
              <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                <h3 className="font-black text-white tracking-widest uppercase flex items-center gap-2 mb-1">
                  <Radar size={16} className="text-cyan-400" />
                  Predict Actions
                </h3>
                <p className="text-slate-400 text-xs mb-4">
                  Guess bot plays. Correct guesses earn +1 Energy ⚡.
                </p>
                
                <div className="flex flex-col gap-3">
                  {players.filter(p => p.id !== localPlayerId && p.alive).map(bot => {
                    const localPlayer = players.find(p => p.id === localPlayerId);
                    const currentPrediction = localPlayer?.predictions[bot.id];
                    return (
                      <div key={bot.id} className="flex items-center justify-between bg-slate-900/50 p-2 rounded-lg border border-slate-700/50">
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${bot.color}`} />
                          <span className="text-xs font-bold text-slate-300">{bot.name}</span>
                          {bot.signal && (
                            <div className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 ${bot.signal === 'packIce' ? 'bg-cyan-500/20 text-cyan-400' : 'bg-amber-500/20 text-amber-400'}`}>
                              {bot.signal === 'packIce' ? '🧊' : '🐟'}
                            </div>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handlePrediction(bot.id, 'packIce')}
                            className={`px-3 py-1.5 rounded flex items-center justify-center gap-1.5 text-xs font-bold transition-colors ${currentPrediction === 'packIce' ? 'bg-cyan-500 text-white border border-cyan-400 shadow-md' : 'bg-slate-800 text-slate-400 border border-slate-600 hover:bg-slate-700 hover:text-slate-300'}`}
                            title="Predict they will Pack Ice"
                          >
                            <span>🧊</span>
                            <span>Pack Ice</span>
                          </button>
                          <button
                            onClick={() => handlePrediction(bot.id, 'hoardFish')}
                            className={`px-3 py-1.5 rounded flex items-center justify-center gap-1.5 text-xs font-bold transition-colors ${currentPrediction === 'hoardFish' ? 'bg-amber-500 text-white border border-amber-400 shadow-md' : 'bg-slate-800 text-slate-400 border border-slate-600 hover:bg-slate-700 hover:text-slate-300'}`}
                            title="Predict they will Hoard Fish"
                          >
                            <span>🐟</span>
                            <span>Hoard Fish</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              

            </div>
          )}

          {phase === 'resolution' && !isFirstGame && (
            <div className="flex flex-col gap-4 w-full animate-in fade-in slide-in-from-bottom-4">
              <button 
                onClick={() => setPhase('action')}
                className="w-full py-4 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black rounded-xl transition-all shadow-lg hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
                title="Proceed to the Action phase"
              >
                PROCEED TO ACTIONS
                <ArrowRight size={20} />
              </button>
              <div className="bg-slate-800 p-5 rounded-2xl border border-slate-700 shadow-xl">
                <h3 className="font-black text-white tracking-widest uppercase mb-4 text-center flex items-center justify-center gap-2">
                  <Radar size={20} className="text-cyan-400" />
                  Round Summary
                </h3>
                
                <div className="flex flex-col gap-4">
                  {players.map(p => {
                    const lied = p.signal !== p.activeCard;
                    const isLocal = p.id === localPlayerId;
                    return (
                      <div key={p.id} className={`flex flex-col gap-3 p-4 rounded-xl border ${p.alive ? (isLocal ? 'bg-slate-800/80 border-cyan-500/50 shadow-[0_0_15px_rgba(34,211,238,0.1)]' : 'bg-slate-900 border-slate-700') : 'bg-red-950/30 border-red-900/40 opacity-60'}`}>
                        
                        {/* Header: Player Info + Action Summary */}
                        <div className="flex items-center justify-between border-b border-slate-700/50 pb-3">
                          <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-full ${p.color} flex items-center justify-center text-lg shadow-inner`}>{p.emoji}</div>
                            <div className="flex flex-col">
                              <span className="font-black text-base text-slate-200">{p.name} {isLocal && <span className="text-cyan-400 text-xs ml-1">(You)</span>}</span>
                              {p.alive && (
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Action:</span>
                                  <div className="flex items-center gap-1.5 bg-slate-950/50 px-2 py-0.5 rounded border border-slate-800">
                                    <span className="text-xs" title={`Signaled: ${p.signal === 'packIce' ? 'Pack Ice' : 'Hoard Fish'}`}>{p.signal === 'packIce' ? '🧊' : '🐟'}</span>
                                    <ArrowRight size={10} className="text-slate-500" />
                                    <span className="text-xs" title={`Played: ${p.activeCard === 'packIce' ? 'Pack Ice' : 'Hoard Fish'}`}>{p.activeCard === 'packIce' ? '🧊' : '🐟'}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                          
                          {p.alive && (
                            <div className="flex flex-col items-end gap-2">
                              <div className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${lied ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-green-500/20 text-green-400 border border-green-500/30'}`}>
                                {lied ? 'LIED' : 'TRUTH'}
                              </div>
                              <div className="flex gap-1">
                                {p.activeCard === 'hoardFish' && <span className="text-[10px] font-bold text-amber-400 bg-amber-900/30 px-1.5 py-0.5 rounded border border-amber-500/20">+1 ⚡</span>}
                                {p.activeCard === 'packIce' && <span className="text-[10px] font-bold text-cyan-400 bg-cyan-900/30 px-1.5 py-0.5 rounded border border-cyan-500/20">+1 🧊</span>}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Predictions */}
                        {p.alive && Object.keys(p.predictions).length > 0 && (
                          <div className="flex flex-col gap-2 pt-1">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Predictions:</span>
                            <div className="grid grid-cols-3 gap-2">
                              {Object.entries(p.predictions).map(([targetId, card]) => {
                                const targetPlayer = players.find(tp => tp.id === parseInt(targetId));
                                const isCorrect = card === targetPlayer?.activeCard;
                                return (
                                  <div key={targetId} className={`flex items-center justify-between px-2 py-1.5 rounded-lg border ${isCorrect ? 'bg-green-900/20 border-green-500/30' : 'bg-slate-950/50 border-slate-800'}`}>
                                    <div className="flex items-center gap-1.5">
                                      <div className={`w-4 h-4 rounded-full ${targetPlayer?.color} flex items-center justify-center text-[8px]`}>{targetPlayer?.emoji}</div>
                                      <span className="text-xs">{card === 'packIce' ? '🧊' : '🐟'}</span>
                                    </div>
                                    <span className={`text-[10px] font-black ${isCorrect ? 'text-green-400' : 'text-slate-600'}`}>
                                      {isCorrect ? '+1 ⚡' : 'X'}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {p.alive && Object.keys(p.predictions).length === 0 && (
                          <div className="text-[10px] text-slate-600 italic pt-1">No predictions made.</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>


            </div>
          )}

          {(phase === 'action' || (isFirstGame && tutorialStep === 7)) && (
            <div className="flex flex-col gap-6 w-full animate-in fade-in slide-in-from-bottom-4">
              {(() => {
                const lp = players.find(p => p.id === localPlayerId);
                if (lp && !lp.alive && !isFirstGame) {
                  return (
                    <div className="w-full text-center text-slate-400 font-bold bg-slate-800 p-3 rounded-xl border border-slate-700 animate-pulse">
                      SPECTATING: Bots are taking actions...
                    </div>
                  );
                }
                
                return !isFirstGame ? (
                  <button 
                    onClick={() => setPhase('melt')}
                    className="w-full py-4 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-black rounded-xl transition-all shadow-lg hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
                    title="End your actions and begin the melting/freezing phase"
                  >
                    END ACTION PHASE
                    <ArrowRight size={20} />
                  </button>
                ) : (
                  <div className="w-full py-4 bg-slate-800 text-amber-500 font-bold rounded-xl border border-slate-700 text-center uppercase tracking-widest text-sm">
                    Action Phase Active
                  </div>
                );
              })()}
              {/* Step-by-Step Action Guide */}
              <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-xl">
                <div className="bg-amber-500 px-4 py-2 flex items-center gap-2">
                  <Zap size={18} className="text-white fill-white" />
                  <h3 className="font-black text-white uppercase tracking-wider text-sm">Action Guide</h3>
                </div>
                
                <div className="p-4 space-y-4">
                  {currentActionPreview ? (
                    <div className="animate-in fade-in zoom-in-95 duration-200">
                      <h4 className="font-black text-amber-400 text-lg mb-2 flex items-center gap-2">
                        {currentActionPreview.type === 'move' && <MapPin size={18} />}
                        {currentActionPreview.type === 'push' && <Zap size={18} />}
                        {currentActionPreview.type === 'freeze' && <IceCream size={18} />}
                        {currentActionPreview.title}
                      </h4>
                      <div className="space-y-3">
                        {currentActionPreview.steps.map((step, i) => (
                          <div key={i} className="flex items-start gap-3">
                            <div className="w-5 h-5 rounded-full bg-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-300 mt-0.5 shrink-0 border border-slate-600">
                              {i + 1}
                            </div>
                            <p className="text-sm text-slate-200 leading-tight font-medium">{step}</p>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 p-2 bg-amber-500/10 border border-amber-500/20 rounded-lg text-center">
                        <p className="text-xs font-bold text-amber-400 uppercase tracking-tighter animate-pulse">Click to Execute</p>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-4 space-y-3">
                      <div className="w-12 h-12 bg-slate-700/50 rounded-full flex items-center justify-center mx-auto mb-2 text-slate-500">
                        <Radar size={24} />
                      </div>
                      <p className="text-sm text-slate-400 font-medium">Hover over an adjacent cell on the map to see available survival actions.</p>
                      <div className="flex flex-wrap justify-center gap-2 pt-2">
                        <span className="px-2 py-1 bg-slate-900 rounded text-[10px] font-bold text-slate-500 border border-slate-700">MOVE (1 ⚡)</span>
                        <span className="px-2 py-1 bg-slate-900 rounded text-[10px] font-bold text-slate-500 border border-slate-700">PUSH (1 ⚡)</span>
                        <span className="px-2 py-1 bg-slate-900 rounded text-[10px] font-bold text-slate-500 border border-slate-700">FREEZE (1 🧊)</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Feed (Others Actions) */}
              <div className="flex flex-col gap-3">
                <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-1 flex items-center justify-between">
                  <span>Recent Actions</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                </h3>
                <div className="flex flex-col gap-2">
                  <AnimatePresence initial={false}>
                    {actionLog.length > 0 ? (
                      actionLog.map((log) => (
                        <motion.div
                          key={log.timestamp}
                          initial={{ opacity: 0, x: 20, height: 0 }}
                          animate={{ opacity: 1, x: 0, height: 'auto' }}
                          exit={{ opacity: 0, x: -20, height: 0 }}
                          className={`p-3 rounded-xl border flex items-center gap-3 ${
                            log.playerId === localPlayerId 
                              ? 'bg-slate-800 border-cyan-500/30' 
                              : 'bg-slate-900 border-slate-800'
                          }`}
                        >
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-inner ${
                            players.find(p => p.id === log.playerId)?.color || 'bg-slate-700'
                          }`}>
                            {players.find(p => p.id === log.playerId)?.emoji || '🐧'}
                          </div>
                          <div className="flex flex-col">
                            <p className="text-xs font-bold text-slate-200">{log.text}</p>
                            <span className="text-[9px] font-black uppercase text-slate-500 tracking-tighter">
                              {log.type}
                            </span>
                          </div>
                        </motion.div>
                      ))
                    ) : (
                      <div className="py-8 text-center border-2 border-dashed border-slate-800 rounded-2xl">
                        <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest italic">Awaiting movement...</p>
                      </div>
                    )}
                  </AnimatePresence>
                </div>
              </div>


            </div>
          )}

          {phase === 'melt' && !isFirstGame && (() => {
            const hoardersCount = players.filter(p => p.alive && p.activeCard === 'hoardFish').length;
            const currentTotalMelt = Math.floor(weather.factor + (hoardersCount * 1.5));
            return (
              <div className="flex flex-col items-center gap-4 w-full animate-in fade-in slide-in-from-bottom-4">
                <div className={`p-6 rounded-xl w-full text-center border shadow-lg ${
                  currentTotalMelt < 0 
                    ? 'bg-blue-900/60 text-white border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.3)]' 
                    : 'bg-red-900/60 text-white border-red-500 animate-bounce shadow-[0_0_20px_rgba(239,68,68,0.3)]'
                }`}>
                  <h3 className="font-black text-2xl tracking-widest">
                    {currentTotalMelt < 0 ? 'ICE FREEZING!' : currentTotalMelt > 0 ? 'ICE MELTING!' : 'NO MELT!'}
                  </h3>
                </div>
              </div>
            );
          })()}

          {phase === 'gameover' && !isFirstGame && (
            <div className="flex flex-col items-center gap-6 w-full animate-in fade-in slide-in-from-bottom-4">
              <div className="text-center">
                <Skull size={48} className="text-red-500 animate-pulse mx-auto mb-2" />
                <h2 className="text-3xl font-black text-white tracking-widest">GAME OVER</h2>
              </div>
              
              <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 w-full">
                <p className="text-slate-300 text-sm mb-4 text-center font-bold">
                  {players.filter(p => p.alive).length === 1 
                    ? `${players.find(p => p.alive)?.name} survived the longest!` 
                    : "Everyone fell into the icy depths!"}
                </p>
                <div className="flex flex-col gap-2">
                  {players.map(p => renderPlayerInfo(p))}
                </div>
              </div>
              
              <button 
                onClick={() => { setIsFirstGame(false); startGame(false); }}
                className="w-full py-4 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-black text-lg rounded-xl transition-all hover:scale-[1.02] shadow-lg"
              >
                PLAY AGAIN
              </button>
            </div>
          )}
        </div>

        {/* Players Sidebar Section */}
        {phase !== 'menu' && (
          <div className="mt-auto p-6 border-t border-slate-800 bg-slate-900/50">
            <h3 className="text-xs font-black text-slate-500 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
              Lobby / Stats
            </h3>
            <div className="grid grid-cols-1 gap-3">
              {players.map(p => renderPlayerInfo(p))}
            </div>
          </div>
        )}
      </div>


      {/* Death Modal */}
      <AnimatePresence>
        {showDeathModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl"
              onClick={() => setShowDeathModal(false)}
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-slate-900 border-2 border-red-500 shadow-[0_0_50px_rgba(239,68,68,0.3)] p-8 rounded-3xl text-center"
            >
              <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border-2 border-red-500/50">
                <span className="text-4xl">💀</span>
              </div>
              <h2 className="text-4xl font-black text-white tracking-tighter mb-2 uppercase">You're Out!</h2>
              <p className="text-slate-400 mb-8 font-medium">The ice gave way beneath you. You are now spectating the remaining penguins.</p>
              
              <div className="bg-slate-800/50 rounded-2xl p-4 border border-slate-700 mb-8">
                <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Final Stats</h3>
                <div className="flex justify-around">
                  <div>
                    <div className="text-2xl font-black text-white">{round}</div>
                    <div className="text-[10px] text-slate-500 uppercase font-bold">Rounds Survived</div>
                  </div>
                  <div>
                    <div className="text-2xl font-black text-white">{score}</div>
                    <div className="text-[10px] text-slate-500 uppercase font-bold">Codex Points</div>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowDeathModal(false)}
                className="w-full py-4 bg-red-600 hover:bg-red-500 text-white font-black rounded-xl transition-all shadow-lg hover:scale-[1.02] active:scale-[0.98] uppercase tracking-widest"
              >
                Continue as Spectator
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showCodex && (
        <CodexModal 
          unlockedIds={unlockedCodex} 
          onClose={() => setShowCodex(false)} 
        />
      )}
      {/* Interactive Tutorial Modal */}
      <AnimatePresence mode="wait">
        {showTutorial && isFirstGame && (
          <motion.div
            key="tutorial-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[70]"
            onClick={() => { setShowTutorial(false); setIsFirstGame(false); }}
          />
        )}
        
        {showTutorial && isFirstGame && (
          <motion.div
            key={`tutorial-step-${tutorialStep}`}
            initial={{ opacity: 0, scale: 0.9, y: "-50%", x: tutorialStep % 2 === 0 ? -50 : 50 }}
            animate={{ opacity: 1, scale: 1, y: "-50%", x: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: "-50%", x: tutorialStep % 2 === 0 ? 50 : -50 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className={`fixed top-1/2 pointer-events-auto z-[100] w-[380px] bg-slate-900 border-2 border-cyan-500 shadow-[0_0_50px_rgba(6,182,212,0.4)] p-8 rounded-3xl ${
              [2, 3, 5].includes(tutorialStep) ? 'left-[calc(50%-240px)] -translate-x-1/2' : 'right-8'
            }`}
          >
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center gap-3">
                <div className="bg-cyan-500 text-slate-900 text-xs font-black px-3 py-1 rounded-full">
                  STEP {tutorialStep} / 10
                </div>
                <h2 className="text-cyan-400 font-black text-lg tracking-widest uppercase">
                  {tutorialStep === 1 && "The Goal"}
                  {tutorialStep === 2 && "The Forecast"}
                  {tutorialStep === 3 && "Broadcast Phase"}
                  {tutorialStep === 4 && "Intent Phase"}
                  {tutorialStep === 5 && "Guessing Phase"}
                  {tutorialStep === 6 && "Pack Ice 🧊"}
                  {tutorialStep === 7 && "Hoard Fish 🐟"}
                  {tutorialStep === 8 && "Action Phase"}
                  {tutorialStep === 9 && "Survival Phase"}
                  {tutorialStep === 10 && "Final Objective"}
                </h2>
              </div>
              <button onClick={() => { setShowTutorial(false); setIsFirstGame(false); }} className="text-slate-500 hover:text-white transition-colors p-1">
                <X size={24} />
              </button>
            </div>

            <div className="text-slate-200 text-base leading-relaxed mb-8">
              {tutorialStep === 1 && (
                <p>Welcome to the frozen abyss. Your objective is simple: <span className="text-white font-bold underline decoration-red-500 decoration-2">be the last penguin standing</span>. The ice is melting, and trust is a luxury you can't afford.</p>
              )}
              {tutorialStep === 2 && (
                <p>Each round begins with a <span className="text-white font-bold">Weather Forecast</span>. Storms and heatwaves accelerate the melting process. Keep a close eye on the Radar to plan your survival.</p>
              )}
              {tutorialStep === 3 && (
                <p>During the <span className="text-cyan-400 font-bold">Broadcast Phase</span>, you signal your intent to others. You can promise to cooperate or signal greed. <span className="text-amber-400 font-black italic underline decoration-amber-500/50">Remember: You are allowed to lie.</span> Signals are not binding.</p>
              )}
              {tutorialStep === 4 && (
                <p>In the <span className="text-red-400 font-bold">Intent Phase</span>, you choose your actual card in secret. This is what truly happens. Your neighbors will only see your signal until the reveal.</p>
              )}
              {tutorialStep === 5 && (
                <p>Now, predict what others *actually* played in the <span className="text-cyan-400 font-bold">Guessing Phase</span>. Guessing correctly earns you bonus <span className="text-white font-bold">Energy ⚡</span>. Click the icons next to your rivals to guess.</p>
              )}
              {tutorialStep === 6 && (
                <p><span className="text-cyan-400 font-black">PACK ICE 🧊:</span> A defensive play. It slows the melt and grants a Freeze Charge. If your neighbors also cooperate, you gain energy. Use this to maintain your footing.</p>
              )}
              {tutorialStep === 7 && (
                <p><span className="text-amber-400 font-black">HOARD FISH 🐟:</span> An aggressive play. You gain Energy ⚡ immediately, but the ice melts much faster for everyone. Use this to prepare for an attack.</p>
              )}
              {tutorialStep === 8 && (
                <p>During the <span className="text-white font-bold">Action Phase</span>, spend your resources. Use <span className="text-white font-bold">Energy ⚡</span> to move or push rivals into the water. Use <span className="text-cyan-400 font-bold">Freeze Charges 🧊</span> to rebuild the ground.</p>
              )}
              {tutorialStep === 9 && (
                <p>The <span className="text-red-500 font-bold uppercase">Survival Phase</span> is when the ice actually melts. The more greed (Hoard Fish) in the group, the more the board collapses. Position yourself wisely.</p>
              )}
              {tutorialStep === 10 && (
                <p>Be the last penguin on the ice. Use betrayal, cooperation, and movement to outlast the others. <span className="text-cyan-400 font-black tracking-widest">GOOD LUCK.</span></p>
              )}
            </div>

            <div className="flex flex-col gap-3">
              {tutorialStep < 10 ? (
                <button
                  onClick={() => {
                    if (tutorialStep === 2) {
                      forecastStarted.current = true;
                      setShowTutorial(false); // Hide to watch animation
                    } else {
                      // Synchronize phase transitions with tutorial steps
                      if (tutorialStep === 3) setPhase('play');
                      if (tutorialStep === 4) setPhase('predict');
                      if (tutorialStep === 5) setPhase('reveal');
                      if (tutorialStep === 7) setPhase('action');
                      if (tutorialStep === 9) setPhase('melt');
                      
                      setTutorialStep(s => s + 1);
                    }
                    sounds.cardPlay();
                  }}
                  disabled={
                    (tutorialStep === 3 && !players.find(p => p.id === localPlayerId)?.signal) || 
                    (tutorialStep === 4 && !players.find(p => p.id === localPlayerId)?.activeCard) ||
                    (tutorialStep === 5 && Object.keys(players.find(p => p.id === localPlayerId)?.predictions || {}).length === 0) ||
                    (tutorialStep === 8 && !hasMovedInTutorial.current)
                  }
                  className={`w-full py-4 rounded-2xl font-black text-lg tracking-widest transition-all shadow-lg active:shadow-none active:translate-y-1 flex flex-col items-center justify-center ${
                    ((tutorialStep === 3 && !players.find(p => p.id === localPlayerId)?.signal) || 
                     (tutorialStep === 4 && !players.find(p => p.id === localPlayerId)?.activeCard) ||
                     (tutorialStep === 5 && Object.keys(players.find(p => p.id === localPlayerId)?.predictions || {}).length === 0) ||
                     (tutorialStep === 8 && !hasMovedInTutorial.current))
                      ? 'bg-slate-700 text-slate-500 cursor-not-allowed opacity-80'
                      : 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-[0_4px_0_rgb(8,145,178)]'
                  }`}
                >
                  <span className="leading-none">{tutorialStep === 2 ? "WATCH FORECAST" : "NEXT STEP"}</span>
                  {tutorialStep === 3 && !players.find(p => p.id === localPlayerId)?.signal && (
                    <span className="text-[10px] uppercase tracking-tighter mt-1 opacity-60">Select your signal</span>
                  )}
                  {tutorialStep === 4 && !players.find(p => p.id === localPlayerId)?.activeCard && (
                    <span className="text-[10px] uppercase tracking-tighter mt-1 opacity-60">Play your actual card</span>
                  )}
                  {tutorialStep === 5 && Object.keys(players.find(p => p.id === localPlayerId)?.predictions || {}).length === 0 && (
                    <span className="text-[10px] uppercase tracking-tighter mt-1 opacity-60">Guess for one rival</span>
                  )}
                  {tutorialStep === 8 && !hasMovedInTutorial.current && (
                    <span className="text-[10px] uppercase tracking-tighter mt-1 opacity-60">Make a move on the board</span>
                  )}
                </button>
              ) : (
                <button
                  onClick={() => {
                    setShowTutorial(false);
                    setIsFirstGame(false);
                    
                    // Start next round
                    setRound(r => r + 1);
                    const nextWeather = getRandomWeather();
                    setWeather(nextWeather);
                    const items = Array.from({ length: 35 }).map(() => getRandomWeather());
                    items[25] = nextWeather;
                    setRouletteItems(items);
                    setPhase('forecast');
                    
                    setPlayers(prev => prev.map(p => ({
                      ...p,
                      activeCard: null,
                      signal: null,
                      predictions: {},
                      dialog: null
                    })));

                    sounds.win();
                  }}
                  className="w-full py-4 bg-green-600 hover:bg-green-500 text-white rounded-2xl font-black text-lg tracking-widest transition-all shadow-[0_4px_0_rgb(22,101,52)] active:shadow-none active:translate-y-1"
                >
                  START GAME
                </button>
              )}
              <button
                onClick={() => {
                  setShowTutorial(false);
                  setIsFirstGame(false);
                }}
                className="w-full py-3 text-slate-500 hover:text-slate-300 font-bold text-sm transition-all"
              >
                SKIP TUTORIAL
              </button>
            </div>
          </motion.div>
        )}

        {showTutorial && !isFirstGame && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute inset-0 z-[100] bg-slate-900 p-6 flex flex-col"
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-black text-white tracking-widest">HOW TO PLAY</h2>
              <button onClick={() => setShowTutorial(false)} className="text-slate-400 hover:text-white p-2">
                <X size={24} />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-6 text-sm text-slate-300 pr-2">
              <section>
                <h3 className="text-cyan-400 font-bold text-lg mb-2">1. The Goal</h3>
                <p>Survive the melting ice! Be the last penguin standing. The ice melts faster if the weather is bad or if players are greedy.</p>
              </section>
              
              <section>
                <h3 className="text-cyan-400 font-bold text-lg mb-2">2. The Phases</h3>
                <ul className="space-y-3 list-disc pl-4">
                  <li><strong className="text-white">Forecast:</strong> The radar predicts the weather. Worse weather = faster melting.</li>
                  <li><strong className="text-white">Negotiation:</strong> Signal your intent to others. You can promise to Pack Ice 🧊 (cooperate) or Hoard Fish 🐟 (defect).</li>
                  <li><strong className="text-white">Predict:</strong> Guess what the other players will <em>actually</em> do. Correct guesses earn +1 Energy ⚡!</li>
                  <li><strong className="text-white">Play:</strong> Secretly choose your real action. You can lie about your signal!</li>
                  <li><strong className="text-white">Resolution:</strong> Cards are revealed. 
                    <br/>- <span className="text-cyan-400">Pack Ice:</span> +1 Freeze Charge 🧊. (Adjacent cooperators get +1 Energy ⚡!)
                    <br/>- <span className="text-amber-400">Hoard Fish:</span> +1 Energy ⚡.
                  </li>
                  <li><strong className="text-white">Action:</strong> Spend 🧊 to freeze adjacent water. Spend ⚡ to move or push others!</li>
                  <li><strong className="text-white">Melt:</strong> The ice melts. If you fall in, you're out!</li>
                </ul>
              </section>
              
              <section>
                <h3 className="text-cyan-400 font-bold text-lg mb-2">3. Strategy</h3>
                <p>Packing ice slows down the melting. Hoarding fish gives you energy to push others, but makes the ice melt much faster. Lie, betray, and survive!</p>
              </section>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowTutorial(false)}
                className="flex-1 py-4 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-black text-lg transition-all border border-slate-700"
              >
                GOT IT
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
