export type ItemType = 'weapon' | 'food' | 'item';

export interface Item {
  name: string;
  description: string;
  type: ItemType;
  value: number; // e.g., attack bonus for weapons, HP restored for food
}

export interface Enemy {
  name: string;
  description: string;
  hp: number;
  attack: number;
}

export interface Location {
  id: string; // "x,y"
  name: string;
  description: string;
  coords: { x: number; y: number };
  enemies: Enemy[];
  items: Item[];
}

export interface Player {
  name: string;
  archetype: string;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  stats: {
    strength: number;
    agility: number;
    intelligence: number;
  };
  inventory: Item[];
}

export type LogCategory = 'narrative' | 'action';

export interface GameLog {
  id: number;
  timestamp: Date;
  category: LogCategory;
  type: 'player' | 'system' | 'location' | 'error' | 'narrative' | 'item' | 'combat' | 'ai' | 'state';
  text: string;
}

export type Direction = 'north' | 'south' | 'east' | 'west';

export const VALID_DIRECTIONS: Direction[] = ['north', 'south', 'east', 'west'];

// A structured event representing the outcome of a player's command.
// This is sent to the Gemini Live API to be narrated.
export interface GameEvent {
  type: 'MOVE' | 'LOOK' | 'TAKE_ITEM' | 'DROP_ITEM' | 'COMBAT_HIT' | 'COMBAT_MISS' | 'COMBAT_DEFEAT' | 'HEAL' | 'ERROR' | 'SYSTEM';
  message: string;
  payload?: Record<string, any>;
}