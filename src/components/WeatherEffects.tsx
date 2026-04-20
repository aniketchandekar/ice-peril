import React from 'react';
import { motion } from 'motion/react';

export const WeatherEffects = ({ weatherId }: { weatherId: string }) => {
  return (
    <div className="absolute inset-0 pointer-events-none z-40 overflow-hidden rounded-2xl">
      {weatherId === 'snow' && <SnowEffect />}
      {weatherId === 'deepFreeze' && <DeepFreezeEffect />}
      {weatherId === 'storm' && <StormEffect />}
      {weatherId === 'heatwave' && <HeatwaveEffect />}
      {weatherId === 'sunny' && <SunnyEffect />}
      {weatherId === 'cloudy' && <CloudyEffect />}
    </div>
  );
};

const SnowEffect = () => (
  <div className="absolute inset-0 opacity-80 mix-blend-screen">
    <style>{`
      @keyframes fall {
        0% { background-position: 0px 0px, 0px 0px, 0px 0px; }
        100% { background-position: 500px 1000px, 400px 400px, 300px 300px; }
      }
      .snow-bg {
        background-image: 
          radial-gradient(4px 4px at 100px 50px, rgba(255,255,255,0.8), transparent),
          radial-gradient(6px 6px at 200px 150px, rgba(255,255,255,0.9), transparent),
          radial-gradient(3px 3px at 300px 250px, rgba(255,255,255,0.7), transparent),
          radial-gradient(4px 4px at 400px 350px, rgba(255,255,255,0.8), transparent),
          radial-gradient(6px 6px at 50px 450px, rgba(255,255,255,0.9), transparent),
          radial-gradient(3px 3px at 150px 550px, rgba(255,255,255,0.6), transparent),
          radial-gradient(5px 5px at 250px 650px, rgba(255,255,255,0.8), transparent),
          radial-gradient(4px 4px at 350px 750px, rgba(255,255,255,0.9), transparent);
        background-size: 500px 500px, 400px 400px, 300px 300px, 500px 500px, 400px 400px, 300px 300px, 500px 500px, 400px 400px;
        animation: fall 10s linear infinite;
      }
    `}</style>
    <div className="absolute inset-0 snow-bg" />
  </div>
);

const DeepFreezeEffect = () => (
  <div className="absolute inset-0 pointer-events-none">
    <div className="absolute inset-0 shadow-[inset_0_0_100px_rgba(255,255,255,0.8)] border-[12px] border-white/40 rounded-2xl mix-blend-overlay" />
    <div className="absolute inset-0 bg-blue-300/20 mix-blend-overlay" />
  </div>
);

const StormEffect = () => (
  <div className="absolute inset-0 pointer-events-none">
    <style>{`
      @keyframes rain-fall {
        0% { background-position: 0px 0px; }
        100% { background-position: 100px 1000px; }
      }
      .rain-bg {
        background-image: 
          linear-gradient(165deg, transparent 0%, rgba(255,255,255,0.6) 50%, transparent 100%),
          linear-gradient(165deg, transparent 0%, rgba(255,255,255,0.4) 50%, transparent 100%);
        background-size: 20px 100px, 30px 150px;
        background-position: 0 0, 15px 50px;
        animation: rain-fall 0.6s linear infinite;
      }
    `}</style>
    <div className="absolute inset-0 rain-bg opacity-70 mix-blend-screen" />
    <motion.div 
      animate={{ opacity: [0, 0, 0.9, 0, 0, 0.6, 0] }} 
      transition={{ repeat: Infinity, duration: 5, times: [0, 0.8, 0.82, 0.85, 0.9, 0.92, 1] }} 
      className="absolute inset-0 bg-white mix-blend-overlay" 
    />
    <div className="absolute inset-0 bg-slate-900/40 mix-blend-multiply" />
  </div>
);

const HeatwaveEffect = () => (
  <div className="absolute inset-0 pointer-events-none">
    <motion.div 
      animate={{ opacity: [0.1, 0.4, 0.1] }} 
      transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }} 
      className="absolute inset-0 bg-gradient-to-tr from-orange-500/50 via-red-500/30 to-yellow-500/50 mix-blend-color-burn" 
    />
    <div className="absolute inset-0 backdrop-blur-[1px] backdrop-contrast-[1.1] bg-orange-500/10" />
  </div>
);

const SunnyEffect = () => (
  <div className="absolute inset-0 overflow-hidden flex items-center justify-center pointer-events-none mix-blend-screen">
    <motion.div 
      animate={{ rotate: 360 }} 
      transition={{ repeat: Infinity, duration: 60, ease: "linear" }} 
      className="absolute w-[200%] h-[200%] opacity-40"
      style={{
        background: 'conic-gradient(from 0deg, transparent 0deg, rgba(255,255,200,0.6) 15deg, transparent 30deg, rgba(255,255,200,0.6) 45deg, transparent 60deg, rgba(255,255,200,0.6) 75deg, transparent 90deg, rgba(255,255,200,0.6) 105deg, transparent 120deg, rgba(255,255,200,0.6) 135deg, transparent 150deg, rgba(255,255,200,0.6) 165deg, transparent 180deg, rgba(255,255,200,0.6) 195deg, transparent 210deg, rgba(255,255,200,0.6) 225deg, transparent 240deg, rgba(255,255,200,0.6) 255deg, transparent 270deg, rgba(255,255,200,0.6) 285deg, transparent 300deg, rgba(255,255,200,0.6) 315deg, transparent 330deg, rgba(255,255,200,0.6) 345deg, transparent 360deg)'
      }}
    />
    <div className="absolute inset-0 bg-yellow-300/10 mix-blend-overlay" />
  </div>
);

const CloudyEffect = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none">
    <motion.div 
      animate={{ x: ['-50%', '0%'] }} 
      transition={{ repeat: Infinity, duration: 25, ease: "linear" }} 
      className="absolute inset-0 w-[200%] h-full opacity-50 flex"
    >
      <div className="w-1/2 h-full bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.5)_0%,transparent_70%)]" />
      <div className="w-1/2 h-full bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.5)_0%,transparent_70%)]" />
    </motion.div>
    <div className="absolute inset-0 bg-slate-600/20 mix-blend-multiply" />
  </div>
);
