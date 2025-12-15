import React, { useState } from 'react';

interface CommandCardProps {
  onCommand: (command: string) => void;
  disabled: boolean;
  isVoiceEnabled: boolean;
  onVoiceToggle: () => void;
  currentTranscription: string;
  storageWarning?: string | null;
}

const CommandCard: React.FC<CommandCardProps> = ({ 
  onCommand, 
  disabled, 
  isVoiceEnabled, 
  onVoiceToggle, 
  currentTranscription,
  storageWarning,
}) => {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !disabled && !isVoiceEnabled) {
      onCommand(input.trim());
      setInput('');
    }
  };

  const isInputDisabled = disabled || isVoiceEnabled;

  const getPlaceholderText = () => {
    if (disabled && !isVoiceEnabled) return 'Awaiting the will of the gods...';
    if (isVoiceEnabled) return 'Listening... speak your command.';
    return 'Enter your command...';
  }

  return (
    <div className="bg-black/50 backdrop-blur-sm border border-yellow-700/30 rounded-lg p-4 shadow-lg">
        {storageWarning && (
          <div className="mb-3 rounded-md border border-red-500/50 bg-red-900/20 px-3 py-2 text-xs text-red-200">
            {storageWarning}
          </div>
        )}
        <div className="h-6 text-sm text-gray-400 italic mb-2">
            {isVoiceEnabled && `🎤 ${currentTranscription}`}
        </div>
        <div className="flex items-center space-x-4">
            <form onSubmit={handleSubmit} className="flex items-center flex-grow">
                <label htmlFor="command-input" className="text-green-400 mr-2">&gt;</label>
                <input
                    id="command-input"
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    disabled={isInputDisabled}
                    className="w-full bg-transparent border-none focus:ring-0 text-green-300 placeholder-gray-500"
                    placeholder={getPlaceholderText()}
                    autoFocus
                    autoComplete="off"
                />
            </form>
            <button
              onClick={onVoiceToggle}
              disabled={disabled && !isVoiceEnabled}
              className="px-4 py-2 text-sm font-bold text-yellow-200 bg-yellow-700/50 rounded-md hover:bg-yellow-600/50 disabled:bg-gray-600/50 disabled:cursor-not-allowed transition-colors"
            >
              {isVoiceEnabled ? 'Stop Voice' : 'Start Voice'}
            </button>
        </div>
    </div>
  );
};

export default CommandCard;
