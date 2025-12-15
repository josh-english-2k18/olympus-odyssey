import React, { useRef, useEffect } from 'react';
import type { Location, GameLog } from '../types';

interface LocationCardProps {
  location: Location | null;
  isLoading: boolean;
  welcomeMessages?: string[];
  narrativeLogs: GameLog[];
}

const getLogStyle = (type: GameLog['type']): string => {
    switch (type) {
      case 'player': return 'text-green-400';
      case 'system': return 'text-yellow-400 italic';
      case 'error': return 'text-red-500 font-bold';
      case 'item': return 'text-purple-400';
      case 'combat': return 'text-orange-400';
      case 'narrative': return 'text-cyan-200 italic';
      default: return 'text-gray-300';
    }
};

const LocationCard: React.FC<LocationCardProps> = ({ location, isLoading, welcomeMessages, narrativeLogs }) => {
    const endOfLogsRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        endOfLogsRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [narrativeLogs]);

    if (isLoading || !location) {
        return (
            <div className="h-full bg-black/50 backdrop-blur-sm border border-yellow-700/30 rounded-lg p-6 shadow-lg flex flex-col items-center justify-center">
                <p className="text-yellow-400 italic animate-pulse text-lg">
                    The Fates are weaving a new path before you...
                </p>
            </div>
        );
    }
  
  return (
    <div className="h-full bg-black/50 backdrop-blur-sm border border-yellow-700/30 rounded-lg p-6 shadow-lg flex flex-col overflow-hidden">
      {/* --- STATIC LOCATION INFO --- */}
      <header className="border-b-2 border-yellow-700/50 pb-2 mb-4 flex-shrink-0">
        <h2 className="text-2xl font-bold text-cyan-300">{location.name}</h2>
        <p className="text-sm text-gray-400">[{location.coords.x}, {location.coords.y}]</p>
      </header>
      <div className="space-y-4 flex-shrink-0">
        <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">{location.description}</p>
        
        {location.items.length > 0 && (
          <div>
            <h3 className="text-lg text-purple-400 mb-1">You see here:</h3>
            <ul className="list-disc list-inside space-y-1 text-sm">
              {location.items.map((item, index) => (
                <li key={index} className="text-gray-200">{item.name}</li>
              ))}
            </ul>
          </div>
        )}
        
        {location.enemies.length > 0 && (
          <div>
            <h3 className="text-lg text-red-500 mb-1">Threats lurk in the shadows:</h3>
            <ul className="list-disc list-inside space-y-1 text-sm">
              {location.enemies.map((enemy, index) => (
                <li key={index} className="text-orange-300">{enemy.name} ({enemy.hp} HP)</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="border-t border-yellow-800/50 my-4 flex-shrink-0"></div>

      {/* --- SCROLLING NARRATIVE LOG --- */}
      <div className="flex-grow overflow-y-auto pr-2 space-y-2">
        {welcomeMessages && welcomeMessages.length > 0 && (
            <div className="my-2 p-4 bg-yellow-900/20 rounded-lg border border-yellow-600/30">
            {welcomeMessages.map((msg, i) => <p key={i} className="text-yellow-300 italic text-center">{msg}</p>)}
            </div>
        )}
        {narrativeLogs.map(log => (
           <div key={log.id}>
             {log.type === 'player' ? (
                <p><span className="text-green-400">&gt; </span><span className={getLogStyle(log.type)}>{log.text}</span></p>
             ) : (
                <p className={getLogStyle(log.type)} style={{ whiteSpace: 'pre-wrap' }}>{log.text}</p>
             )}
           </div>
        ))}
        <div ref={endOfLogsRef} />
      </div>
    </div>
  );
};

export default LocationCard;