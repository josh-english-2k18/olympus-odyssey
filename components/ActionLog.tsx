import React, { useEffect, useRef, useState } from 'react';
import type { GameLog } from '../types';

interface ActionLogProps {
  logs: GameLog[];
}

const getLogStyle = (type: GameLog['type']): string => {
  switch (type) {
    case 'player':
      return 'text-green-400';
    case 'system':
      return 'text-yellow-400 italic';
    case 'error':
      return 'text-red-500';
    case 'item':
      return 'text-purple-400';
    case 'combat':
        return 'text-orange-400';
    default:
      return 'text-gray-300';
  }
};

const UpArrow = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clipRule="evenodd" />
    </svg>
);

const DownArrow = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
    </svg>
);


const ActionLog: React.FC<ActionLogProps> = ({ logs }) => {
  const endOfMessagesRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (isVisible) {
      endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, isVisible]);

  return (
    <div className="bg-black/50 backdrop-blur-sm border border-yellow-700/30 rounded-lg shadow-lg flex flex-col">
       <header 
         className="p-2 border-b border-yellow-700/30 flex justify-between items-center cursor-pointer hover:bg-yellow-900/20 transition-colors"
         onClick={() => setIsVisible(!isVisible)}
       >
        <h3 className="text-sm font-bold text-yellow-500 tracking-wider">ACTION LOG</h3>
        <button className="text-yellow-400">
            {isVisible ? <UpArrow /> : <DownArrow />}
        </button>
      </header>
      <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isVisible ? 'max-h-64' : 'max-h-0'}`}>
        <div className="h-64 p-4 overflow-y-auto space-y-2 text-sm">
            {logs.map(log => (
            <div key={log.id} className="flex items-start">
                <span className="text-gray-500 mr-3">{log.timestamp.toLocaleTimeString()}</span>
                <div className="flex-1">
                    {log.type === 'player' && <span className="text-green-400">&gt; </span>}
                    <span className={getLogStyle(log.type)} style={{ whiteSpace: 'pre-wrap' }}>{log.text}</span>
                </div>
            </div>
            ))}
            <div ref={endOfMessagesRef} />
        </div>
      </div>
    </div>
  );
};

export default ActionLog;