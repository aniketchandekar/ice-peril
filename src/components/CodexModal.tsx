import React from 'react';
import { X, Book, Lock, Unlock, Zap, TrendingUp, Network, BookOpen, AlertTriangle } from 'lucide-react';
import katex from 'katex';

export type CodexEntryId = 'round1' | 'round2' | 'round3' | 'round5' | 'round8' | 'gameover';

export interface CodexEntry {
  id: CodexEntryId;
  title: string;
  subtitle: string;
  icon: React.ElementType;
  story: string;
  visual: string;
  math: string;
  explanation: string;
}

export const CODEX_ENTRIES: CodexEntry[] = [
  {
    id: 'round1',
    title: 'Your Moves',
    subtitle: 'The Strategy Set',
    icon: Zap,
    story: 'You just made your first choice: to cooperate (Pack Ice) and save the group, or defect (Hoard Fish) to secure your own energy.',
    visual: '🧊 (Cooperate) vs 🐟 (Defect)',
    math: 'S_i = \\{ \\text{PackIce}, \\text{HoardFish} \\}',
    explanation: 'In Game Theory, a "Strategy Set" is the complete list of actions available to a player. Every decision you make is drawn from this mathematical set. When you choose 🧊, you are attempting to maximize group utility. When you choose 🐟, you are maximizing personal utility.'
  },
  {
    id: 'round2',
    title: 'The Payoff Machine',
    subtitle: 'Utility Functions',
    icon: TrendingUp,
    story: 'You noticed that the ice melted faster when more players hoarded fish. The consequences of your actions are mathematically linked to everyone else\'s.',
    visual: '🧊🧊🐟🐟 ➔ +2 Melt',
    math: 'U_i(s_i, s_{-i}) = f(\\text{Weather}, \\sum \\text{Defectors})',
    explanation: 'A Utility Function calculates the "payoff" (Energy or Survival) based on your choice ($s_i$) AND the choices of all other players ($s_{-i}$). The game dynamically calculates the melt cost by adding a multiplier for every defector, making selfishness dangerous.'
  },
  {
    id: 'round3',
    title: 'Possible Worlds',
    subtitle: 'Combinatorics & Probability',
    icon: Network,
    story: 'You are trying to guess what the other three penguins will do. Will they all defect? Will two cooperate?',
    visual: '🤔 ➔ [🧊🧊🧊, 🧊🧊🐟, 🧊🐟🐟, ...]',
    math: '2^N \\text{ possible outcomes for } N \\text{ opponents}',
    explanation: 'Combinatorics is the mathematics of counting. With 3 opponents, each having 2 choices, there are $2^3 = 8$ possible "worlds" that can happen. As you observe their behavior over rounds, you are intuitively updating the probability of each world occurring (Bayesian inference).'
  },
  {
    id: 'round5',
    title: 'No Way Out',
    subtitle: 'Nash Equilibrium',
    icon: Lock,
    story: 'You realized that even if everyone agrees to cooperate, there is always a huge temptation to secretly defect and hoard fish.',
    visual: '🤝 ➔ 😈 (Betrayal is always tempting)',
    math: 'U_i(s_i^*, s_{-i}^*) \\geq U_i(s_i, s_{-i}^*) \\quad \\forall s_i',
    explanation: 'A Nash Equilibrium occurs when no player can improve their payoff by changing their strategy, assuming others keep theirs unchanged. In "Frostbite", hoarding fish is often a Nash Equilibrium: if others cooperate, you get free energy; if others defect, you must defect to survive!'
  },
  {
    id: 'round8',
    title: 'The Long Game',
    subtitle: 'Iterated Dilemma',
    icon: AlertTriangle,
    story: 'You are remembering who lied to you in previous rounds, and you are changing your behavior based on their past betrayals.',
    visual: '🧠 ➔ 🔪 (Revenge) or 🤝 (Forgiveness)',
    math: '\\sum_{t=1}^{\\infty} \\delta^t U_i(s^t)',
    explanation: 'This is an "Iterated Prisoner\'s Dilemma". Because the game is played over multiple rounds, reputation matters. Mathematics proves that in iterated games, cooperative strategies like "Tit-for-Tat" (copying what your opponent did last time) can actually defeat pure selfishness.'
  },
  {
    id: 'gameover',
    title: 'Survival of the Fittest',
    subtitle: 'Evolutionary Game Theory',
    icon: BookOpen,
    story: 'The game has ended. Some penguins survived, while those who made poor strategic choices fell into the freezing water.',
    visual: '🐧🏆 vs 🥶💀',
    math: '\\Delta x_i = x_i (f_i(x) - \\phi(x))',
    explanation: 'In Evolutionary Game Theory, strategies that yield higher payoffs reproduce and spread, while weak strategies die out. The "Replicator Equation" describes this mathematically. Over many games, players who learn to balance trust and betrayal will dominate the ecosystem.'
  }
];

interface CodexModalProps {
  unlockedIds: CodexEntryId[];
  onClose: () => void;
}

const MathRenderer: React.FC<{ math: string }> = ({ math }) => {
  const html = React.useMemo(() => {
    try {
      return katex.renderToString(math, {
        throwOnError: false,
        displayMode: true,
      });
    } catch (e) {
      console.error(e);
      return math;
    }
  }, [math]);

  return <div dangerouslySetInnerHTML={{ __html: html }} className="katex-display-container overflow-x-auto overflow-y-hidden py-1" />;
};

export const CodexModal: React.FC<CodexModalProps> = ({ unlockedIds, onClose }) => {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 md:p-12 animate-in fade-in duration-200">
      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" onClick={onClose} />
      
      <div className="relative w-full max-w-4xl max-h-full bg-slate-900 border border-slate-700 rounded-2xl shadow-[0_0_50px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg">
              <Book size={24} className="text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-black text-white tracking-tight">The Codex</h2>
              <p className="text-indigo-300 text-sm font-medium tracking-wide">The Mathematics of Survival</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 scroll-smooth">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {CODEX_ENTRIES.map((entry, index) => {
              const isUnlocked = unlockedIds.includes(entry.id);
              const Icon = entry.icon;
              
              return (
                <div 
                  key={entry.id} 
                  className={`relative rounded-xl border transition-all duration-500 flex flex-col overflow-hidden ${
                    isUnlocked 
                      ? 'bg-slate-800 border-indigo-500/50 shadow-lg shadow-indigo-500/10 hover:border-indigo-400' 
                      : 'bg-slate-900/50 border-slate-800 opacity-60 grayscale'
                  }`}
                >
                  {/* Entry Header */}
                  <div className={`p-4 border-b flex items-center justify-between ${
                    isUnlocked ? 'bg-indigo-950/30 border-indigo-900/50' : 'bg-slate-900 border-slate-800'
                  }`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        isUnlocked ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-800 text-slate-600'
                      }`}>
                        {isUnlocked ? <Icon size={18} /> : <Lock size={18} />}
                      </div>
                      <div>
                        <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-0.5">
                          Chapter {index + 1}
                        </div>
                        <h3 className={`font-black text-lg leading-none ${isUnlocked ? 'text-white' : 'text-slate-400'}`}>
                          {isUnlocked ? entry.title : '???'}
                        </h3>
                      </div>
                    </div>
                    {isUnlocked && (
                      <div className="text-[10px] font-black text-indigo-400 bg-indigo-500/20 px-2 py-1 rounded uppercase tracking-widest border border-indigo-500/30">
                        Unlocked
                      </div>
                    )}
                  </div>

                  {/* Entry Content */}
                  <div className="p-5 flex flex-col gap-4 relative">
                    {!isUnlocked && (
                      <div className="absolute inset-0 backdrop-blur-[2px] z-10 flex items-center justify-center">
                        <div className="bg-slate-900/90 text-slate-400 text-xs font-bold px-4 py-2 rounded-lg border border-slate-700 flex items-center gap-2">
                          <Lock size={14} />
                          Keep playing to unlock
                        </div>
                      </div>
                    )}

                    {/* The Story */}
                    <div className="space-y-1">
                      <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">The Story</h4>
                      <p className="text-sm text-slate-300 leading-relaxed italic border-l-2 border-slate-700 pl-3">
                        "{entry.story}"
                      </p>
                    </div>

                    <div className="flex flex-col gap-3">
                      {/* The Visual */}
                      <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-800/50 flex flex-col items-center justify-center gap-2 text-center">
                        <h4 className="text-[9px] font-black text-slate-500 uppercase tracking-widest">The Visual</h4>
                        <span className="text-xl font-black drop-shadow-md">{entry.visual}</span>
                      </div>

                      {/* The Math */}
                      <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-800/50 flex flex-col items-center justify-center gap-2 text-center">
                        <h4 className="text-[9px] font-black text-slate-500 uppercase tracking-widest">The Math</h4>
                        <div className="text-indigo-300 w-full flex justify-center">
                          <MathRenderer math={entry.math} />
                        </div>
                      </div>
                    </div>

                    {/* The Explanation */}
                    <div className="space-y-1 mt-auto">
                      <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-1.5">
                        <Unlock size={12} />
                        Game Theory Breakdown
                      </h4>
                      <div className="bg-indigo-950/20 rounded-lg p-3 border border-indigo-900/30">
                        <p className="text-xs text-indigo-100/80 leading-relaxed font-medium">
                          {entry.explanation}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Score Info */}
        <div className="p-4 border-t border-slate-800 bg-slate-900 flex justify-between items-center text-xs text-slate-400 font-medium">
          <div>Unlock all 6 entries for a massive 100-point bonus!</div>
          <div className="flex gap-1">
            {CODEX_ENTRIES.map((e, i) => (
              <div 
                key={i} 
                className={`w-2 h-2 rounded-full ${unlockedIds.includes(e.id) ? 'bg-indigo-500 shadow-[0_0_5px_rgba(99,102,241,0.8)]' : 'bg-slate-800'}`} 
              />
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};
