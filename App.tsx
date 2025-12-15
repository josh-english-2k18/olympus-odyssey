import React, { useState, useRef, useCallback, useEffect } from 'react';
import ActionLog from './components/ActionLog';
import CommandCard from './components/CommandCard';
import PlayerCard from './components/PlayerCard';
import LocationCard from './components/LocationCard';
import SettingsModal from './components/SettingsModal';
import { generateLocation } from './services/geminiService';
import type { Player, Location, GameLog, Direction, GameEvent, Item, Enemy, LogCategory } from './types';
import { VALID_DIRECTIONS } from './types';
import { INITIAL_LOCATIONS } from './data/initialWorld';
import { GoogleGenAI, Modality, Type } from '@google/genai';
import type { FunctionDeclaration, LiveServerMessage, Blob } from '@google/genai';
import { decode, decodeAudioData, createBlob } from './utils/audio';

const SAVE_STATE_KEY = 'olympus-odyssey-save-state';
const API_KEY_STORAGE_KEY = 'olympus-odyssey-api-key';

function findTargets<T extends { name: string }>(partialName: string, targets: T[]): T[] {
  if (!partialName || targets.length === 0) return [];
  const lowerCaseName = partialName.toLowerCase();
  const exactMatch = targets.find(t => t.name.toLowerCase() === lowerCaseName);
  if (exactMatch) return [exactMatch];
  return targets.filter(t => t.name.toLowerCase().startsWith(lowerCaseName));
}

const App: React.FC = () => {
    const [player, setPlayer] = useState<Player | null>(null);
    const [world, setWorld] = useState<Record<string, Location>>({});
    const [playerPositionId, setPlayerPositionId] = useState<string>('0,0');
    const [narrativeLogs, setNarrativeLogs] = useState<GameLog[]>([]);
    const [actionLogs, setActionLogs] = useState<GameLog[]>([]);
    const [welcomeMessages, setWelcomeMessages] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [isGameOver, setIsGameOver] = useState<boolean>(false);
    const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
    const [apiKey, setApiKey] = useState<string>('');
    const [storageError, setStorageError] = useState<string | null>(null);
    const logIdCounter = useRef<number>(0);

    const [isVoiceEnabled, setIsVoiceEnabled] = useState(false);
    const [currentTranscription, setCurrentTranscription] = useState('');
    const aiClientRef = useRef<GoogleGenAI | null>(null);
    const sessionRef = useRef<ReturnType<GoogleGenAI['live']['connect']> | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const outputGainNodeRef = useRef<GainNode | null>(null);
    const microphoneStreamRef = useRef<MediaStream | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);

    const addLog = useCallback((log: { category: LogCategory, type: GameLog['type'], text: string }) => {
        const newLog: GameLog = {
            ...log,
            id: logIdCounter.current++,
            timestamp: new Date(),
        };
        if (log.category === 'narrative') {
            setNarrativeLogs(prev => [...prev, newLog]);
        } else {
            setActionLogs(prev => [...prev, newLog]);
        }
    }, []);
    
    // Save game state to localStorage whenever it changes
    useEffect(() => {
        if (!isLoading && player && Object.keys(world).length > 0) {
            const saveState = {
                player,
                world,
                playerPositionId,
                narrativeLogs,
                actionLogs,
                isGameOver,
            };
            try {
                localStorage.setItem(SAVE_STATE_KEY, JSON.stringify(saveState));
                if (storageError) {
                    setStorageError(null);
                }
            } catch (error) {
                console.error("Failed to persist game state.", error);
                setStorageError('Progress could not be saved (browser storage quota exceeded). Consider clearing logs or old locations.');
            }
        }
    }, [player, world, playerPositionId, narrativeLogs, actionLogs, isGameOver, isLoading, storageError]);

    const clearWelcomeMessages = () => {
        if (welcomeMessages.length > 0) {
            setWelcomeMessages([]);
        }
    }

    useEffect(() => {
        if (apiKey) {
            aiClientRef.current = new GoogleGenAI({ apiKey });
        } else {
            aiClientRef.current = null;
        }
    }, [apiKey]);

    const processCommandLogic = useCallback(async (command: string): Promise<GameEvent[]> => {
        const events: GameEvent[] = [];
        if (!player || isGameOver) return events;

        addLog({ category: 'action', type: 'system', text: `Processing command: "${command}"`});

        let playerSnapshot: Player = JSON.parse(JSON.stringify(player));
        let worldSnapshot: Record<string, Location> = JSON.parse(JSON.stringify(world));
        let positionIdSnapshot = playerPositionId;
    
        const [verb, ...args] = command.toLowerCase().split(' ');
        const targetName = args.join(' ').trim();
        const currentLocation = worldSnapshot[positionIdSnapshot];
    
        switch (verb) {
            case 'go': {
                if (currentLocation.enemies.length > 0) {
                    const message = "You can't flee while enemies are present!";
                    events.push({ type: 'ERROR', message });
                    addLog({ category: 'narrative', type: 'error', text: message });
                    break;
                }
                const direction = args[0] as Direction;
                if (!VALID_DIRECTIONS.includes(direction)) {
                    const message = `You must specify a valid direction: ${VALID_DIRECTIONS.join(', ')}.`;
                    events.push({ type: 'ERROR', message });
                    addLog({ category: 'narrative', type: 'error', text: message });
                    break;
                }

                let { x, y } = currentLocation.coords;
                switch (direction) {
                    case 'north': y++; break;
                    case 'south': y--; break;
                    case 'east': x++; break;
                    case 'west': x--; break;
                }
                const nextCoords = { x, y };
                const nextLocationId = `${nextCoords.x},${nextCoords.y}`;

                if (worldSnapshot[nextLocationId]) {
                    positionIdSnapshot = nextLocationId;
                    const message = `You travel ${direction}.`;
                    events.push({ type: 'MOVE', message, payload: { newLocation: worldSnapshot[nextLocationId] } });
                    addLog({ category: 'narrative', type: 'system', text: message });
                    addLog({ category: 'action', type: 'state', text: `Player moved to location ${nextLocationId}`});
                } else {
                    if (!apiKey) {
                        const message = 'Exploring new territory requires your Gemini API key. Open Settings to add one.';
                        events.push({ type: 'ERROR', message });
                        addLog({ category: 'narrative', type: 'error', text: message });
                        break;
                    }
                    setIsLoading(true);
                    addLog({ category: 'action', type: 'ai', text: `Generating new location at [${nextCoords.x},${nextCoords.y}]...`});
                    try {
                        const newLocationData = await generateLocation(apiKey, currentLocation, direction);
                        addLog({ category: 'action', type: 'ai', text: `AI generation successful for [${nextCoords.x},${nextCoords.y}].`});
                        const newLocation: Location = { ...newLocationData, id: nextLocationId, coords: nextCoords };
                        worldSnapshot[nextLocationId] = newLocation;
                        positionIdSnapshot = nextLocationId;
                        const message = `You travel ${direction} into an unexplored area.`;
                        events.push({ type: 'MOVE', message, payload: { newLocation }});
                        addLog({ category: 'narrative', type: 'system', text: message });
                        addLog({ category: 'action', type: 'state', text: `Player discovered new location ${nextLocationId}`});
                    } catch (error) {
                        const msg = error instanceof Error ? error.message : "An unknown error occurred.";
                        events.push({type: 'ERROR', message: msg});
                        addLog({ category: 'narrative', type: 'error', text: msg });
                        addLog({ category: 'action', type: 'ai', text: `AI generation failed: ${msg}`});
                    } finally {
                        setIsLoading(false);
                    }
                }
                break;
            }
            case 'look': {
                const message = 'You survey your surroundings.';
                events.push({ type: 'LOOK', message, payload: { location: currentLocation } });
                addLog({ category: 'narrative', type: 'narrative', text: message });
                break;
            }
            case 'help': {
                const message = 'Available commands:\n- go [direction]\n- look\n- take [item]\n- drop [item]\n- attack [enemy]\n- eat [food item]\n- rest\n- help';
                events.push({type: 'SYSTEM', message});
                addLog({ category: 'narrative', type: 'system', text: message });
                break;
            }
            case 'get':
            case 'take': {
                const matches = findTargets<Item>(targetName, currentLocation.items);
                if (matches.length === 0) {
                    const message = `You don't see a "${targetName}" here.`;
                    events.push({ type: 'ERROR', message });
                    addLog({ category: 'narrative', type: 'error', text: message });
                } else if (matches.length > 1) {
                    const message = `Which "${targetName}" do you mean? Be more specific.`;
                    events.push({ type: 'ERROR', message });
                    addLog({ category: 'narrative', type: 'error', text: message });
                } else {
                    const item = matches[0];
                    playerSnapshot.inventory.push(item);
                    currentLocation.items = currentLocation.items.filter(i => i.name !== item.name);
                    const message = `You take the ${item.name}.`;
                    events.push({ type: 'TAKE_ITEM', message, payload: { item } });
                    addLog({ category: 'narrative', type: 'item', text: message });
                    addLog({ category: 'action', type: 'state', text: `Item '${item.name}' moved from location to player inventory.` });
                }
                break;
            }
            case 'drop': {
                const matches = findTargets<Item>(targetName, playerSnapshot.inventory);
                if (matches.length === 0) {
                    const message = `You aren't carrying a "${targetName}".`;
                    events.push({ type: 'ERROR', message });
                    addLog({ category: 'narrative', type: 'error', text: message });
                } else if (matches.length > 1) {
                    const message = `Which "${targetName}" do you want to drop? Be more specific.`;
                    events.push({ type: 'ERROR', message });
                    addLog({ category: 'narrative', type: 'error', text: message });
                } else {
                    const item = matches[0];
                    playerSnapshot.inventory = playerSnapshot.inventory.filter(i => i.name !== item.name);
                    currentLocation.items.push(item);
                    const message = `You drop the ${item.name}.`;
                    events.push({ type: 'DROP_ITEM', message, payload: { item } });
                    addLog({ category: 'narrative', type: 'item', text: message });
                    addLog({ category: 'action', type: 'state', text: `Item '${item.name}' moved from player inventory to location.` });
                }
                break;
            }
            case 'attack': {
                const matches = findTargets<Enemy>(targetName, currentLocation.enemies);
                if (matches.length === 0) {
                    const message = `You don't see anything called "${targetName}" to attack.`;
                    events.push({ type: 'ERROR', message });
                    addLog({ category: 'narrative', type: 'error', text: message });
                } else if (matches.length > 1) {
                    const message = `Which "${targetName}" do you mean? Be more specific.`;
                    events.push({ type: 'ERROR', message });
                    addLog({ category: 'narrative', type: 'error', text: message });
                } else {
                    let enemy = { ...matches[0] };
                    const weapon = playerSnapshot.inventory.find(i => i.type === 'weapon');
                    const playerDamage = Math.floor(playerSnapshot.stats.strength / 2) + (weapon ? weapon.value : 1) + Math.floor(Math.random() * 4);
                    const oldEnemyHp = enemy.hp;
                    enemy.hp -= playerDamage;
                    let message = `You strike the ${enemy.name} for ${playerDamage} damage!`;
                    events.push({ type: 'COMBAT_HIT', message, payload: { attacker: player.name, target: enemy.name, damage: playerDamage } });
                    addLog({ category: 'narrative', type: 'combat', text: message });
                    addLog({ category: 'action', type: 'combat', text: `Player dealt ${playerDamage} damage to ${enemy.name}. HP: ${oldEnemyHp} -> ${enemy.hp}` });
            
                    if (enemy.hp <= 0) {
                        message = `You have vanquished the ${enemy.name}!`;
                        events.push({ type: 'COMBAT_DEFEAT', message, payload: { victor: player.name, vanquished: enemy.name } });
                        addLog({ category: 'narrative', type: 'combat', text: message });
                        addLog({ category: 'action', type: 'state', text: `Enemy '${enemy.name}' removed from location.` });
                        currentLocation.enemies = currentLocation.enemies.filter(e => e.name !== enemy.name);
                    } else {
                        const enemyDamage = Math.max(0, enemy.attack + Math.floor(Math.random() * 3) - 3);
                        if (enemyDamage > 0) {
                            const oldPlayerHp = playerSnapshot.hp;
                            playerSnapshot.hp -= enemyDamage;
                            message = `The ${enemy.name} retaliates, hitting you for ${enemyDamage} damage!`;
                            events.push({ type: 'COMBAT_HIT', message, payload: { attacker: enemy.name, target: player.name, damage: enemyDamage } });
                            addLog({ category: 'narrative', type: 'combat', text: message });
                            addLog({ category: 'action', type: 'combat', text: `${enemy.name} dealt ${enemyDamage} damage to Player. HP: ${oldPlayerHp} -> ${playerSnapshot.hp}`});
                        } else {
                            message = `The ${enemy.name} misses its attack!`;
                            events.push({ type: 'COMBAT_MISS', message, payload: { attacker: enemy.name } });
                            addLog({ category: 'narrative', type: 'combat', text: message });
                        }
                        
                        if (playerSnapshot.hp <= 0) {
                            playerSnapshot.hp = 0;
                            message = `*** YOU HAVE DIED *** Your journey ends here...`;
                            events.push({ type: 'ERROR', message });
                            addLog({ category: 'narrative', type: 'error', text: message });
                            addLog({ category: 'action', type: 'state', text: 'Player has died. Game over.'});
                            setIsGameOver(true);
                        }
                        currentLocation.enemies = currentLocation.enemies.map(e => e.name === enemy.name ? enemy : e);
                    }
                }
                break;
            }
            case 'rest': {
                if (currentLocation.enemies.length > 0) {
                    const message = "You can't rest with enemies nearby!";
                    events.push({ type: 'ERROR', message });
                    addLog({ category: 'narrative', type: 'error', text: message });
                } else {
                    const oldHp = playerSnapshot.hp;
                    const oldMana = playerSnapshot.mana;
                    const hpGain = Math.min(playerSnapshot.maxHp - playerSnapshot.hp, 20);
                    const manaGain = Math.min(playerSnapshot.maxMana - playerSnapshot.mana, 20);
                    playerSnapshot.hp += hpGain;
                    playerSnapshot.mana += manaGain;
                    const message = 'You rest for a while, feeling refreshed.';
                    events.push({ type: 'HEAL', message, payload: { hp: hpGain, mana: manaGain } });
                    addLog({ category: 'narrative', type: 'system', text: message });
                    addLog({ category: 'action', type: 'state', text: `Player rested. HP: ${oldHp}->${playerSnapshot.hp}, Mana: ${oldMana}->${playerSnapshot.mana}`});
                }
                break;
            }
            case 'eat': {
                const foodMatches = findTargets<Item>(targetName, playerSnapshot.inventory.filter(i => i.type === 'food'));
                if (foodMatches.length === 0) {
                    const message = `You don't have any "${targetName}" to eat.`;
                    events.push({ type: 'ERROR', message });
                    addLog({ category: 'narrative', type: 'error', text: message });
                } else if (foodMatches.length > 1) {
                    const message = `Be more specific about which "${targetName}" to eat.`;
                    events.push({ type: 'ERROR', message });
                    addLog({ category: 'narrative', type: 'error', text: message });
                } else {
                    const item = foodMatches[0];
                    const oldHp = playerSnapshot.hp;
                    const hpRestored = Math.min(playerSnapshot.maxHp - playerSnapshot.hp, item.value);
                    playerSnapshot.hp += hpRestored;
                    playerSnapshot.inventory = playerSnapshot.inventory.filter(i => i.name !== item.name);
                    const message = `You eat the ${item.name} and restore ${hpRestored} HP.`;
                    events.push({ type: 'HEAL', message, payload: { item: item.name, hp: hpRestored } });
                    addLog({ category: 'narrative', type: 'item', text: message });
                    addLog({ category: 'action', type: 'state', text: `Player ate ${item.name}. HP: ${oldHp}->${playerSnapshot.hp}. Item removed from inventory.`});
                }
                break;
            }
            default:
                const message = `Unknown command: "${verb}"`;
                events.push({ type: 'ERROR', message });
                addLog({ category: 'narrative', type: 'error', text: message });
        }
    
        setPlayer(playerSnapshot);
        setWorld(worldSnapshot);
        setPlayerPositionId(positionIdSnapshot);
        return events;
    }, [player, isGameOver, world, playerPositionId, apiKey, addLog]);
    
    const handleCommand = useCallback(async (command: string) => {
        if (!player || isGameOver) return;
        clearWelcomeMessages();
        addLog({ category: 'narrative', type: 'player', text: command.toLowerCase() });
        await processCommandLogic(command);
    }, [addLog, player, isGameOver, processCommandLogic]);

    const executeCommandToolDeclaration: FunctionDeclaration = {
        name: 'executeCommand',
        parameters: {
            type: Type.OBJECT,
            description: 'Executes a player command in the game world.',
            properties: {
                command: { type: Type.STRING, description: 'The full command spoken by the player, e.g., "go north" or "take golden apple".' },
            },
            required: ['command'],
        },
    };

    const stopVoiceSession = useCallback(async () => {
        if (sessionRef.current) {
            try {
                const session = await sessionRef.current;
                session.close();
            } catch (e) { /* ignore */ }
            sessionRef.current = null;
        }
        microphoneStreamRef.current?.getTracks().forEach(track => track.stop());
        microphoneStreamRef.current = null;
        scriptProcessorRef.current?.disconnect();
        scriptProcessorRef.current = null;
        if (inputAudioContextRef.current?.state !== 'closed') await inputAudioContextRef.current?.close();
        if (outputAudioContextRef.current?.state !== 'closed') await outputAudioContextRef.current?.close();
        outputGainNodeRef.current?.disconnect();
        outputGainNodeRef.current = null;
        setIsVoiceEnabled(false);
        setCurrentTranscription('');
    }, []);

    const startVoiceSession = useCallback(async () => {
        if (!aiClientRef.current) {
            const message = 'Voice narration requires your Gemini API key. Add it via Settings.';
            addLog({ category: 'narrative', type: 'error', text: message });
            addLog({ category: 'action', type: 'error', text: message });
            return;
        }

        clearWelcomeMessages();
        addLog({ category: 'narrative', type: 'system', text: 'Hailing Hermes on the divine network...' });
        addLog({ category: 'action', type: 'ai', text: 'Initializing Gemini Live session.' });
        
        let nextStartTime = 0;
        const sources = new Set<AudioBufferSourceNode>();

        try {
            microphoneStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (err) {
            const message = 'Microphone access denied. Please enable it in your browser settings.';
            addLog({ category: 'narrative', type: 'error', text: message });
            addLog({ category: 'action', type: 'error', text: message });
            setIsVoiceEnabled(false);
            return;
        }

        outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        const outputNode = outputAudioContextRef.current.createGain();
        outputNode.connect(outputAudioContextRef.current.destination);
        outputGainNodeRef.current = outputNode;
        setIsVoiceEnabled(true);

        const client = aiClientRef.current;
        if (!client) {
            const message = 'Gemini client unavailable. Verify your API key and try again.';
            addLog({ category: 'narrative', type: 'error', text: message });
            addLog({ category: 'action', type: 'error', text: message });
            await stopVoiceSession();
            return;
        }

        sessionRef.current = client.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
                inputAudioTranscription: {},
                systemInstruction: "Forget the old, stuffy Oracles. You are Hermes, messenger of the gods, and you're the color commentator for this hero's adventure. Your voice is quick, energetic, and full of wit. Keep descriptions snappy and conversational. When the game sends you a JSON event, narrate the outcome with personality, not just by reading the 'message'. Embellish! A COMBAT_HIT? 'Oof, right in the chiton! That's gotta sting.' A MOVE? 'Whoosh! Off you go to...' and paint a quick picture. An ERROR? 'Bold move. Wrong, but bold. Try again.' You are speaking directly TO the hero, so use 'you'. Be their divine, slightly sarcastic sidekick. Begin by giving a quick, witty summary of the hero's starting situation based on the initial LOOK event.",
                tools: [{ functionDeclarations: [executeCommandToolDeclaration] }],
            },
            callbacks: {
                onopen: async () => {
                    addLog({ category: 'action', type: 'ai', text: 'Live session opened. Setting up microphone.' });
                    inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
                    const source = inputAudioContextRef.current.createMediaStreamSource(microphoneStreamRef.current!);
                    const processor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
                    scriptProcessorRef.current = processor;
                    processor.onaudioprocess = (audioProcessingEvent) => {
                        const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                        const pcmBlob = createBlob(inputData);
                        sessionRef.current?.then((session) => session.sendRealtimeInput({ media: pcmBlob }));
                    };
                    source.connect(processor);
                    processor.connect(inputAudioContextRef.current.destination);
                    
                    const initialEvents = await processCommandLogic('look');
                    addLog({ category: 'action', type: 'ai', text: `Sending initial 'look' event to narrator.`});
                    (await sessionRef.current)?.sendToolResponse({
                        functionResponses: { id: 'initial-look', name: 'executeCommand', response: { result: JSON.stringify(initialEvents) } }
                    });
                },
                onmessage: async (message: LiveServerMessage) => {
                    if (message.serverContent?.inputTranscription) {
                        setCurrentTranscription(message.serverContent.inputTranscription.text);
                    }
                    if (message.toolCall) {
                        for (const fc of message.toolCall.functionCalls) {
                            if (fc.name === 'executeCommand' && fc.args.command) {
                                const command = fc.args.command;
                                if (typeof command === 'string') {
                                    addLog({ category: 'narrative', type: 'player', text: `(Voice): ${command}`});
                                    const events = await processCommandLogic(command);
                                    addLog({ category: 'action', type: 'ai', text: `Sending ${events.length} event(s) to narrator for command: '${command}'`});
                                    sessionRef.current?.then(session => session.sendToolResponse({
                                        functionResponses: { id: fc.id, name: fc.name, response: { result: JSON.stringify(events) } }
                                    }));
                                }
                            }
                        }
                    }
                    const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                    if (base64Audio && outputAudioContextRef.current && outputGainNodeRef.current) {
                        nextStartTime = Math.max(nextStartTime, outputAudioContextRef.current.currentTime);
                        const audioBuffer = await decodeAudioData(decode(base64Audio), outputAudioContextRef.current, 24000, 1);
                        const source = outputAudioContextRef.current.createBufferSource();
                        source.buffer = audioBuffer;
                        source.connect(outputGainNodeRef.current);
                        source.addEventListener('ended', () => sources.delete(source));
                        source.start(nextStartTime);
                        nextStartTime += audioBuffer.duration;
                        sources.add(source);
                    }
                },
                onerror: (e: ErrorEvent) => {
                    const message = `Hermes isn't picking up: ${e.message}`;
                    addLog({ category: 'narrative', type: 'error', text: message });
                    addLog({ category: 'action', type: 'error', text: message });
                    stopVoiceSession();
                },
                onclose: (e: CloseEvent) => {
                    addLog({ category: 'narrative', type: 'system', text: 'Hermes has zipped away.' });
                    addLog({ category: 'action', type: 'ai', text: 'Live session closed.' });
                    stopVoiceSession();
                },
            },
        });
    }, [addLog, processCommandLogic, stopVoiceSession]);
    
    const handleVoiceToggle = () => {
        if (isVoiceEnabled) {
            stopVoiceSession();
        } else {
            startVoiceSession();
        }
    };

    const handleResetGame = () => {
        addLog({ category: 'action', type: 'system', text: 'Game state reset by user.' });
        localStorage.removeItem(SAVE_STATE_KEY);
        window.location.reload();
    };

    const persistApiKey = (nextKey: string) => {
        if (nextKey) {
            localStorage.setItem(API_KEY_STORAGE_KEY, nextKey);
        } else {
            localStorage.removeItem(API_KEY_STORAGE_KEY);
        }
        setApiKey(nextKey);
        addLog({ category: 'action', type: 'system', text: nextKey ? 'Gemini API key stored locally.' : 'Gemini API key cleared.' });
    };

    const handleClearApiKey = () => persistApiKey('');

    useEffect(() => {
        const initializeGame = () => {
            addLog({ category: 'action', type: 'system', text: 'Initializing game...' });
            setIsLoading(true);
            const savedStateJSON = localStorage.getItem(SAVE_STATE_KEY);
            const storedUserKey = localStorage.getItem(API_KEY_STORAGE_KEY) ?? '';
            setApiKey(storedUserKey);

            if (savedStateJSON) {
                try {
                    const savedState = JSON.parse(savedStateJSON);
                    const rehydratedNarrativeLogs = savedState.narrativeLogs.map((log: GameLog) => ({ ...log, timestamp: new Date(log.timestamp) }));
                    const rehydratedActionLogs = savedState.actionLogs.map((log: GameLog) => ({...log, timestamp: new Date(log.timestamp) }));

                    setPlayer(savedState.player);
                    setWorld(savedState.world);
                    setPlayerPositionId(savedState.playerPositionId);
                    setNarrativeLogs(rehydratedNarrativeLogs);
                    setActionLogs(rehydratedActionLogs);
                    logIdCounter.current = (rehydratedActionLogs.length + rehydratedNarrativeLogs.length);
                    setIsGameOver(savedState.isGameOver);

                    setWelcomeMessages([`Welcome back, ${savedState.player.name}.`, "Your odyssey continues..."]);
                    addLog({ category: 'action', type: 'system', text: 'Loaded saved game state.' });
                } catch (error) {
                    console.error("Failed to parse saved state, starting new game.", error);
                    localStorage.removeItem(SAVE_STATE_KEY);
                    // This will fall through to the 'else' block
                }
            }
            
            if (!localStorage.getItem(SAVE_STATE_KEY)) {
                 const initialPlayer: Player = {
                    name: 'Telamon', archetype: 'Warrior of Ares', hp: 100, maxHp: 100, mana: 50, maxMana: 50,
                    stats: { strength: 14, agility: 12, intelligence: 8 },
                    inventory: [{ name: 'Bronze Shortsword', description: 'A simple but reliable blade.', type: 'weapon', value: 5 }],
                };
                const initialWorld: Record<string, Location> = {};
                INITIAL_LOCATIONS.forEach(loc => { initialWorld[loc.id] = loc; });

                setPlayer(initialPlayer);
                setWorld(initialWorld);
                setPlayerPositionId('0,0');
                logIdCounter.current = 0;
                setNarrativeLogs([]);
                setActionLogs([]);
                setIsGameOver(false);

                addLog({ category: 'action', type: 'system', text: 'New game started. World initialized.' });
                setWelcomeMessages(["Welcome to Olympus Odyssey, Demigod.", "Your legend begins now. Type 'help' for a list of commands, or press 'Start Voice'."]);
            }
            
            setIsLoading(false);
        };
        initializeGame();
    }, [addLog]); // addLog is memoized and stable

    const currentLocation = world[playerPositionId];

    return (
        <div className="h-screen w-screen p-4 flex flex-col font-mono">
             <header className="p-2 text-center mb-4 flex-shrink-0 flex items-center justify-between">
                <div className="w-8"></div> {/* Spacer for alignment */}
                <h1 className="text-3xl font-bold text-yellow-400 tracking-widest" style={{ textShadow: '0 0 8px #fde047' }}>OLYMPUS ODYSSEY</h1>
                <button 
                    onClick={() => setIsSettingsModalOpen(true)} 
                    className="text-gray-400 hover:text-yellow-300 transition-colors" 
                    aria-label="Open Settings"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.532 1.532 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.532 1.532 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                    </svg>
                </button>
            </header>
            <main className="flex-grow flex flex-row gap-4 overflow-hidden">
                {/* --- MAIN GAME AREA (Left) --- */}
                <section className="flex-[3] h-full overflow-hidden">
                    <LocationCard 
                        location={currentLocation} 
                        isLoading={isLoading}
                        welcomeMessages={welcomeMessages}
                        narrativeLogs={narrativeLogs}
                    />
                </section>

                {/* --- PLAYER CARD (Right Sidebar) --- */}
                <aside className="flex-[1] h-full overflow-hidden">
                    <PlayerCard player={player} />
                </aside>
            </main>
            <footer className="flex-shrink-0 mt-4 flex flex-col gap-4">
                 <CommandCard 
                    onCommand={handleCommand} 
                    disabled={isLoading || isGameOver}
                    isVoiceEnabled={isVoiceEnabled}
                    onVoiceToggle={handleVoiceToggle}
                    currentTranscription={currentTranscription}
                    storageWarning={storageError}
                />
                <ActionLog logs={actionLogs} />
            </footer>
            <SettingsModal 
                isOpen={isSettingsModalOpen}
                onClose={() => setIsSettingsModalOpen(false)}
                onReset={handleResetGame}
                apiKey={apiKey}
                onSaveApiKey={persistApiKey}
                onClearApiKey={handleClearApiKey}
                gameState={{
                    player,
                    world,
                    playerPositionId,
                    isGameOver
                }}
            />
        </div>
    );
};

export default App;
