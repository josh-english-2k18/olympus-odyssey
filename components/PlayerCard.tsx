import React from 'react';
import type { Player } from '../types';

interface PlayerCardProps {
  player: Player | null;
}

const StatItem: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <div className="flex justify-between text-sm">
    <span className="text-gray-400">{label}:</span>
    <span className="text-cyan-300">{value}</span>
  </div>
);

const PlayerCard: React.FC<PlayerCardProps> = ({ player }) => {
  if (!player) {
    return <div className="h-full bg-black/50 backdrop-blur-sm border border-yellow-700/30 rounded-lg p-4 shadow-lg flex items-center justify-center"><p className="text-gray-500">Loading hero...</p></div>;
  }
  
  const healthPercentage = (player.hp / player.maxHp) * 100;
  const manaPercentage = (player.mana / player.maxMana) * 100;

  return (
    <div className="h-full bg-black/50 backdrop-blur-sm border border-yellow-700/30 rounded-lg p-4 shadow-lg flex flex-col space-y-6 overflow-y-auto">
      <div className="text-center pb-2 border-b border-gray-700">
        <h2 className="text-xl font-bold text-yellow-400">{player.name}</h2>
        <p className="text-sm text-gray-400">{player.archetype}</p>
      </div>

      <div>
        <h3 className="text-lg text-yellow-500 mb-2">Vitals</h3>
        {/* Health Bar */}
        <div className="w-full bg-gray-700 rounded-full h-2.5">
          <div 
            className="bg-red-600 h-2.5 rounded-full transition-all duration-500" 
            style={{ width: `${healthPercentage}%` }}
          ></div>
        </div>
        <p className="text-center text-sm mt-1">{player.hp} / {player.maxHp} HP</p>
        {/* Mana Bar */}
        <div className="w-full bg-gray-700 rounded-full h-2.5 mt-2">
          <div 
            className="bg-blue-500 h-2.5 rounded-full transition-all duration-500" 
            style={{ width: `${manaPercentage}%` }}
          ></div>
        </div>
        <p className="text-center text-sm mt-1">{player.mana} / {player.maxMana} Mana</p>
      </div>

      <div>
        <h3 className="text-lg text-yellow-500 mb-2">Attributes</h3>
        <div className="space-y-1">
            <StatItem label="Strength" value={player.stats.strength} />
            <StatItem label="Agility" value={player.stats.agility} />
            <StatItem label="Intelligence" value={player.stats.intelligence} />
        </div>
      </div>

      <div>
        <h3 className="text-lg text-yellow-500 mb-2">Inventory</h3>
        <div className="bg-gray-800/50 p-3 rounded-md min-h-[100px] text-gray-300">
          {player.inventory.length === 0 ? (
            <p className="text-sm italic text-gray-500">Your satchel is empty.</p>
          ) : (
            <ul className="list-disc list-inside space-y-1">
              {player.inventory.map((item, index) => (
                <li key={index} className="text-sm">{item.name}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default PlayerCard;