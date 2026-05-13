/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, 
  ShoppingBag, 
  Trophy, 
  Coins, 
  X, 
  RotateCcw, 
  Home, 
  Flame,
  Volume2,
  VolumeX,
  Target
} from 'lucide-react';

// --- Constants & Types ---

type GameState = 'HOME' | 'LEVEL_SELECT' | 'SHOP' | 'PLAYING' | 'GAME_OVER';

interface FruitType {
  name: string;
  color: string;
  emoji: string;
  points: number;
}

const FRUIT_TYPES: FruitType[] = [
  { name: 'Watermelon', color: '#4ade80', emoji: '🍉', points: 10 },
  { name: 'Orange', color: '#fb923c', emoji: '🍊', points: 15 },
  { name: 'Banana', color: '#fde047', emoji: '🍌', points: 15 },
  { name: 'Apple', color: '#f87171', emoji: '🍎', points: 10 },
  { name: 'Pineapple', color: '#fbbf24', emoji: '🍍', points: 20 },
];

interface BladeSkin {
  id: string;
  name: string;
  hindiName: string;
  color: string;
  price: number;
  glow: string;
}

const BLADE_SKINS: BladeSkin[] = [
  { id: 'default', name: 'Classic Steel', hindiName: 'क्लासिक स्टील', color: '#ffffff', price: 0, glow: 'rgba(255, 255, 255, 0.5)' },
  { id: 'fire', name: 'Fire Blade', hindiName: 'अग्नि ब्लेड', color: '#ff4400', price: 500, glow: 'rgba(255, 68, 0, 0.8)' },
  { id: 'ice', name: 'Ice Blade', hindiName: 'बर्फ ब्लेड', color: '#00ccff', price: 1000, glow: 'rgba(0, 204, 255, 0.8)' },
  { id: 'jade', name: 'Jade Blade', hindiName: 'जेड ब्लेड', color: '#00ff88', price: 2000, glow: 'rgba(0, 255, 136, 0.8)' },
  { id: 'royal', name: 'Royal Gold', hindiName: 'शाही स्वर्ण', color: '#ffd700', price: 5000, glow: 'rgba(255, 215, 0, 0.8)' },
];

const GRAVITY = 0.15;
const INITIAL_LIVES = 3;

// --- Game Engine Classes ---

class Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;

  constructor(x: number, y: number, color: string) {
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 10;
    this.vy = (Math.random() - 0.5) * 10;
    this.size = Math.random() * 5 + 2;
    this.color = color;
    this.maxLife = 30 + Math.random() * 20;
    this.life = this.maxLife;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += 0.2; // Gravity for particles
    this.life--;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = this.life / this.maxLife;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

class Fruit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  type: FruitType;
  rotation: number;
  rotationSpeed: number;
  isSliced: boolean;
  isBomb: boolean;
  sliceAngle: number;
  halfX1: number;
  halfY1: number;
  halfX2: number;
  halfY2: number;

  constructor(width: number, height: number, isBomb = false) {
    this.x = Math.random() * (width - 100) + 50;
    this.y = height + 50;
    this.vx = (width / 2 - this.x) * 0.01 + (Math.random() - 0.5) * 5;
    this.vy = -Math.random() * 8 - 8;
    this.radius = 35;
    this.type = FRUIT_TYPES[Math.floor(Math.random() * FRUIT_TYPES.length)];
    this.rotation = Math.random() * Math.PI * 2;
    this.rotationSpeed = (Math.random() - 0.5) * 0.1;
    this.isSliced = false;
    this.isBomb = isBomb;
    this.sliceAngle = 0;
    this.halfX1 = 0;
    this.halfY1 = 0;
    this.halfX2 = 0;
    this.halfY2 = 0;

    if (this.isBomb) {
      this.radius = 40;
    }
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += GRAVITY;
    this.rotation += this.rotationSpeed;

    if (this.isSliced) {
      this.halfX1 += this.vx - 2;
      this.halfY1 += this.vy;
      this.halfX2 += this.vx + 2;
      this.halfY2 += this.vy;
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.isSliced) {
      this.drawHalf(ctx, true);
      this.drawHalf(ctx, false);
      return;
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    
    if (this.isBomb) {
      // Draw Bomb
      ctx.font = '50px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💣', 0, 0);
    } else {
      // Draw Fruit
      ctx.font = '60px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.type.emoji, 0, 0);
    }
    ctx.restore();
  }

  drawHalf(ctx: CanvasRenderingContext2D, isLeft: boolean) {
    ctx.save();
    const x = isLeft ? this.x + this.halfX1 : this.x + this.halfX2;
    const y = isLeft ? this.y + this.halfY1 : this.y + this.halfY2;
    ctx.translate(x, y);
    ctx.rotate(this.rotation + (isLeft ? -0.2 : 0.2));
    
    // Simple way to "half" a fruit is clipping or just drawing a smaller part
    // For emojis, we can't really "slice" them easily without complex canvas ops
    // So we'll just draw the emoji slightly offset or use particles
    ctx.globalAlpha = 0.8;
    ctx.font = '40px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.type.emoji, isLeft ? -15 : 15, 0);
    ctx.restore();
  }

  slice(angle: number) {
    this.isSliced = true;
    this.sliceAngle = angle;
  }
}

// --- Main Components ---

export default function App() {
  const [gameState, setGameState] = useState<GameState>('HOME');
  const [coins, setCoins] = useState<number>(() => Number(localStorage.getItem('fruitCoins')) || 0);
  const [highScore, setHighScore] = useState<number>(() => Number(localStorage.getItem('fruitHighScore')) || 0);
  const [unlockedSkins, setUnlockedSkins] = useState<string[]>(() => {
    const saved = localStorage.getItem('fruitSkins');
    return saved ? JSON.parse(saved) : ['default'];
  });
  const [selectedSkinId, setSelectedSkinId] = useState<string>(() => localStorage.getItem('fruitSelectedSkin') || 'default');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(INITIAL_LIVES);
  const [combo, setCombo] = useState(0);
  const [comboTimer, setComboTimer] = useState(0);
  const [shake, setShake] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<{
    fruits: Fruit[];
    particles: Particle[];
    bladePoints: { x: number; y: number; time: number }[];
    lastSpawnTime: number;
    requestRef: number;
  }>({
    fruits: [],
    particles: [],
    bladePoints: [],
    lastSpawnTime: 0,
    requestRef: 0,
  });

  // Handle Resize
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Combo Timer
  useEffect(() => {
    if (combo > 0) {
      const timer = setTimeout(() => {
        setCombo(0);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [combo]);

  // Screen Shake
  useEffect(() => {
    if (shake > 0) {
      const timer = setTimeout(() => setShake(0), 100);
      return () => clearTimeout(timer);
    }
  }, [shake]);

  const selectedSkin = useMemo(() => 
    BLADE_SKINS.find(s => s.id === selectedSkinId) || BLADE_SKINS[0], 
    [selectedSkinId]
  );

  // Persistence
  useEffect(() => {
    localStorage.setItem('fruitCoins', coins.toString());
    localStorage.setItem('fruitHighScore', highScore.toString());
    localStorage.setItem('fruitSkins', JSON.stringify(unlockedSkins));
    localStorage.setItem('fruitSelectedSkin', selectedSkinId);
  }, [coins, highScore, unlockedSkins, selectedSkinId]);

  // Audio System
  const playSound = useCallback((type: 'slice' | 'bomb' | 'miss' | 'click' | 'buy') => {
    if (!soundEnabled) return;
    
    // Web Audio API Synthesis
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const now = audioCtx.currentTime;

    switch (type) {
      case 'slice':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      case 'bomb':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(100, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.3);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      case 'click':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.05);
        break;
      case 'buy':
        osc.type = 'square';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.setValueAtTime(1200, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
        break;
    }
  }, [soundEnabled]);

  // Game Loop
  const update = useCallback((time: number) => {
    const canvas = canvasRef.current;
    if (!canvas || gameState !== 'PLAYING') return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const engine = engineRef.current;

    // Spawn Logic
    if (time - engine.lastSpawnTime > 1500 - Math.min(score, 1000) * 0.5) {
      const numToSpawn = Math.floor(Math.random() * 2) + 1 + Math.floor(score / 200);
      for (let i = 0; i < numToSpawn; i++) {
        const isBomb = Math.random() < 0.1 + (score / 2000);
        engine.fruits.push(new Fruit(canvas.width, canvas.height, isBomb));
      }
      engine.lastSpawnTime = time;
    }

    // Update & Draw Fruits
    engine.fruits = engine.fruits.filter(fruit => {
      fruit.update();
      fruit.draw(ctx);

      // Check for Miss
      if (fruit.y > canvas.height + 100) {
        if (!fruit.isSliced && !fruit.isBomb) {
          setLives(l => l - 1);
          playSound('miss');
        }
        return false;
      }
      return true;
    });

    // Update & Draw Particles
    engine.particles = engine.particles.filter(p => {
      p.update();
      p.draw(ctx);
      return p.life > 0;
    });

    // Draw Blade Trail
    const now = Date.now();
    engine.bladePoints = engine.bladePoints.filter(p => now - p.time < 150);
    
    if (engine.bladePoints.length > 1) {
      ctx.beginPath();
      ctx.strokeStyle = selectedSkin.color;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowBlur = 10;
      ctx.shadowColor = selectedSkin.glow;
      
      ctx.moveTo(engine.bladePoints[0].x, engine.bladePoints[0].y);
      for (let i = 1; i < engine.bladePoints.length; i++) {
        ctx.lineTo(engine.bladePoints[i].x, engine.bladePoints[i].y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Collision Detection (Between trail points)
    if (engine.bladePoints.length > 1) {
      const lastPoint = engine.bladePoints[engine.bladePoints.length - 1];
      const prevPoint = engine.bladePoints[engine.bladePoints.length - 2];
      
      engine.fruits.forEach(fruit => {
        if (fruit.isSliced) return;

        // Simple point-to-circle collision for speed
        const dist = Math.hypot(lastPoint.x - fruit.x, lastPoint.y - fruit.y);
        if (dist < fruit.radius + 10) {
          if (fruit.isBomb) {
            setLives(0);
            playSound('bomb');
            // Flash effect or explosion particles here
          } else {
            fruit.slice(Math.atan2(lastPoint.y - prevPoint.y, lastPoint.x - prevPoint.x));
            setScore(s => s + fruit.type.points);
            setCoins(c => c + 1);
            setCombo(prev => prev + 1);
            if (combo > 2) setShake(5);
            playSound('slice');
            
            // Explosion particles
            for (let i = 0; i < 15; i++) {
              engine.particles.push(new Particle(fruit.x, fruit.y, fruit.type.color));
            }
          }
        }
      });
    }

    if (lives <= 0) {
      setGameState('GAME_OVER');
      if (score > highScore) setHighScore(score);
    }

    engine.requestRef = requestAnimationFrame(update);
  }, [gameState, score, highScore, lives, selectedSkin, playSound]);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      engineRef.current.requestRef = requestAnimationFrame(update);
    } else {
      cancelAnimationFrame(engineRef.current.requestRef);
    }
    return () => cancelAnimationFrame(engineRef.current.requestRef);
  }, [gameState, update]);

  // Touch/Mouse Handlers
  const handleInteraction = (e: React.MouseEvent | React.TouchEvent) => {
    if (gameState !== 'PLAYING') return;
    
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    let x, y;

    if ('touches' in e) {
      x = e.touches[0].clientX - rect.left;
      y = e.touches[0].clientY - rect.top;
    } else {
      x = (e as React.MouseEvent).clientX - rect.left;
      y = (e as React.MouseEvent).clientY - rect.top;
    }

    engineRef.current.bladePoints.push({ x, y, time: Date.now() });
  };

  const resetGame = () => {
    setScore(0);
    setLives(INITIAL_LIVES);
    setCombo(0);
    engineRef.current.fruits = [];
    engineRef.current.particles = [];
    setGameState('PLAYING');
    playSound('click');
  };

  const buySkin = (skin: BladeSkin) => {
    if (coins >= skin.price && !unlockedSkins.includes(skin.id)) {
      setCoins(c => c - skin.price);
      setUnlockedSkins(u => [...u, skin.id]);
      playSound('buy');
    } else if (unlockedSkins.includes(skin.id)) {
      setSelectedSkinId(skin.id);
      playSound('click');
    }
  };

  return (
    <div 
      ref={containerRef}
      style={{ transform: shake > 0 ? `translate(${(Math.random() - 0.5) * shake}px, ${(Math.random() - 0.5) * shake}px)` : 'none' }}
      className="relative w-full h-screen bg-zinc-950 overflow-hidden font-sans text-white select-none touch-none transition-transform duration-75"
    >
      {/* Game Background */}
      <div 
        className="absolute inset-0 z-0 bg-cover bg-center opacity-40 blur-[2px]"
        style={{ 
          backgroundImage: `url('https://images.unsplash.com/photo-1542332213-31f87348057f?q=80&w=2670&auto=format&fit=crop')`,
          filter: 'brightness(0.5) contrast(1.1)'
        }}
      />

      {/* Main Canvas */}
      <canvas
        ref={canvasRef}
        width={window.innerWidth}
        height={window.innerHeight}
        className="absolute inset-0 z-10 cursor-none"
        onMouseMove={handleInteraction}
        onTouchMove={handleInteraction}
      />

      {/* --- UI LAYERS --- */}

      <AnimatePresence>
        {/* HOME SCREEN */}
        {gameState === 'HOME' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm"
          >
            <motion.h1 
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="text-6xl md:text-8xl font-black mb-2 text-center tracking-tighter"
            >
              FRUIT SLICE<br />
              <span className="text-emerald-400">MASTER</span>
            </motion.h1>
            <p className="text-xl text-zinc-400 mb-8 font-medium">फल काटना महाराज</p>
            
            <div className="flex flex-col gap-4 w-64">
              <button 
                onClick={resetGame}
                className="group relative flex items-center justify-center gap-3 bg-emerald-500 hover:bg-emerald-400 py-4 px-8 rounded-2xl transition-all active:scale-95 shadow-[0_0_30px_rgba(16,185,129,0.3)]"
              >
                <Play className="fill-current" />
                <span className="font-bold text-xl uppercase tracking-wider">शुरू करें</span>
              </button>
              
              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => { setGameState('SHOP'); playSound('click'); }}
                  className="flex flex-col items-center gap-1 bg-white/10 hover:bg-white/20 p-4 rounded-2xl transition-all"
                >
                  <ShoppingBag size={24} />
                  <span className="text-xs font-semibold uppercase">दुकान</span>
                </button>
                <button 
                  onClick={() => { setGameState('LEVEL_SELECT'); playSound('click'); }}
                  className="flex flex-col items-center gap-1 bg-white/10 hover:bg-white/20 p-4 rounded-2xl transition-all"
                >
                  <Trophy size={24} />
                  <span className="text-xs font-semibold uppercase">स्तर</span>
                </button>
              </div>
            </div>

            <div className="absolute bottom-10 flex items-center gap-2 bg-black/40 px-4 py-2 rounded-full border border-white/10">
              <Trophy size={18} className="text-yellow-400" />
              <span className="font-bold">High Score: {highScore}</span>
            </div>

            <button 
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="absolute top-6 right-6 p-3 bg-white/5 rounded-full hover:bg-white/10 transition-colors"
            >
              {soundEnabled ? <Volume2 /> : <VolumeX />}
            </button>
          </motion.div>
        )}

        {/* HUD DURING PLAYING */}
        {gameState === 'PLAYING' && (
          <div className="absolute inset-0 z-20 pointer-events-none p-6 flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <div className="flex flex-col">
                <span className="text-zinc-400 text-xs font-bold uppercase tracking-widest">स्कोर</span>
                <span className="text-5xl font-black leading-none drop-shadow-md">{score}</span>
              </div>
              
              <div className="flex flex-col items-end gap-2">
                <div className="flex gap-1">
                  {[...Array(INITIAL_LIVES)].map((_, i) => (
                    <motion.div 
                      key={i}
                      initial={false}
                      animate={{ 
                        scale: i < lives ? 1 : 0.8,
                        opacity: i < lives ? 1 : 0.3
                      }}
                      className="text-3xl"
                    >
                      ❌
                    </motion.div>
                  ))}
                </div>
                <div className="bg-yellow-400 text-black px-3 py-1 rounded-full flex items-center gap-1 shadow-lg">
                  <Coins size={14} fill="black" />
                  <span className="text-sm font-bold">{coins}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-center">
              {combo > 2 && (
                <motion.div 
                  initial={{ scale: 0, rotate: -20 }}
                  animate={{ scale: 1, rotate: -5 }}
                  className="bg-orange-500 text-white px-6 py-2 rounded-xl font-black text-2xl shadow-xl flex items-center gap-2"
                >
                  <Flame fill="white" />
                  {combo} COMBO!
                </motion.div>
              )}
            </div>
          </div>
        )}

        {/* SHOP SCREEN */}
        {gameState === 'SHOP' && (
          <motion.div 
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 100 }}
            className="absolute inset-0 z-[60] bg-black/90 backdrop-blur-xl p-8 flex flex-col"
          >
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-4xl font-black italic uppercase">दुकान (SHOP)</h2>
              <button 
                onClick={() => setGameState('HOME')}
                className="p-3 bg-white/5 rounded-full hover:bg-white/20 transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <div className="flex items-center gap-2 mb-8 bg-yellow-400/10 self-start px-4 py-2 rounded-2xl border border-yellow-400/20">
              <Coins className="text-yellow-400" />
              <span className="text-2xl font-black text-yellow-400">{coins}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 overflow-y-auto pr-4">
              {BLADE_SKINS.map((skin) => (
                <div 
                  key={skin.id}
                  className={`relative p-6 rounded-3xl border-2 transition-all ${
                    selectedSkinId === skin.id 
                      ? 'border-emerald-500 bg-emerald-500/10' 
                      : 'border-white/5 bg-white/5'
                  }`}
                >
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-bold">{skin.name}</h3>
                      <p className="text-sm text-zinc-500">{skin.hindiName}</p>
                    </div>
                    <div 
                      className="w-12 h-12 rounded-full border-4 border-black shadow-lg"
                      style={{ background: skin.color, boxShadow: `0 0 15px ${skin.glow}` }}
                    />
                  </div>
                  
                  <button 
                    disabled={coins < skin.price && !unlockedSkins.includes(skin.id)}
                    onClick={() => buySkin(skin)}
                    className={`w-full py-3 rounded-xl font-bold transition-all ${
                      unlockedSkins.includes(skin.id)
                        ? selectedSkinId === skin.id ? 'bg-emerald-500 text-white cursor-default' : 'bg-white/10 hover:bg-white/20'
                        : coins >= skin.price ? 'bg-yellow-400 text-black shadow-lg' : 'bg-white/5 text-zinc-600 cursor-not-allowed'
                    }`}
                  >
                    {unlockedSkins.includes(skin.id) 
                      ? selectedSkinId === skin.id ? 'सक्रिय (Active)' : 'चुनें (Select)'
                      : `${skin.price} कोइन्स`}
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* LEVEL SELECT SCREEN */}
        {gameState === 'LEVEL_SELECT' && (
          <motion.div 
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute inset-0 z-[60] bg-zinc-950 p-8 flex flex-col"
          >
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-4xl font-black italic uppercase">स्तर (LEVELS)</h2>
              <button 
                onClick={() => setGameState('HOME')}
                className="p-3 bg-white/5 rounded-full hover:bg-white/20"
              >
                <X size={24} />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {[...Array(20)].map((_, i) => (
                <div 
                  key={i}
                  className={`aspect-square flex items-center justify-center rounded-3xl border-2 transition-all cursor-pointer ${
                    i === 0 
                      ? 'border-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/20' 
                      : 'border-white/5 bg-white/5 opacity-50 cursor-not-allowed'
                  }`}
                >
                  <span className="text-3xl font-black">{i + 1}</span>
                </div>
              ))}
            </div>
            
            <p className="mt-8 text-center text-zinc-600 font-medium">अधिक स्तर जल्द ही आ रहे हैं!</p>
          </motion.div>
        )}

        {/* GAME OVER SCREEN */}
        {gameState === 'GAME_OVER' && (
          <motion.div 
            initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
            animate={{ opacity: 1, backdropFilter: 'blur(10px)' }}
            className="absolute inset-0 z-[70] flex flex-col items-center justify-center bg-black/80"
          >
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center"
            >
              <h2 className="text-7xl font-black mb-2 tracking-tighter text-red-500">खेल समाप्त</h2>
              <p className="text-2xl text-zinc-400 mb-8 italic uppercase">Game Over</p>

              <div className="bg-white/5 p-8 rounded-3xl border border-white/10 mb-8 min-w-[300px]">
                <div className="flex flex-col items-center gap-4">
                  <div className="flex flex-col">
                    <span className="text-zinc-500 text-xs font-bold uppercase tracking-widest leading-none">आपका स्कोर</span>
                    <span className="text-6xl font-black">{score}</span>
                  </div>
                  
                  <div className="w-full h-px bg-white/10" />
                  
                  <div className="flex gap-8">
                    <div className="flex flex-col">
                      <span className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest">सबसे अच्छा</span>
                      <span className="text-xl font-bold">{highScore}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest">कमाए गए सिक्के</span>
                      <span className="text-xl font-bold text-yellow-500">+{Math.floor(score/10)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={() => setGameState('HOME')}
                  className="flex flex-col items-center gap-1 bg-white/10 hover:bg-white/20 p-6 rounded-3xl transition-all"
                >
                  <Home size={32} />
                  <span className="text-sm font-bold uppercase mt-1">होम</span>
                </button>
                <button 
                  onClick={resetGame}
                  className="flex-1 flex items-center justify-center gap-3 bg-white text-black hover:bg-zinc-200 py-6 px-10 rounded-3xl transition-all active:scale-95"
                >
                  <RotateCcw size={28} />
                  <span className="font-black text-xl uppercase tracking-widest">फिर खेलें</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        canvas {
          touch-action: none;
        }
        @font-face {
          font-family: 'BlackOps';
          src: url('https://fonts.googleapis.com/css2?family=Black+Ops+One&display=swap');
        }
      `}</style>
    </div>
  );
}
