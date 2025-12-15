import React from 'react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReset: () => void;
  gameState: object;
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  onClearApiKey: () => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ 
  isOpen, 
  onClose, 
  onReset, 
  gameState, 
  apiKey,
  onSaveApiKey,
  onClearApiKey,
}) => {
  if (!isOpen) return null;

  const [localKey, setLocalKey] = React.useState(apiKey ?? '');

  React.useEffect(() => {
    setLocalKey(apiKey ?? '');
  }, [apiKey, isOpen]);

  const handleResetClick = () => {
    if (window.confirm("Are you sure you wish to defy the Fates and restart your odyssey? All progress will be lost.")) {
      onReset();
    }
  };

  const handleSaveKey = () => {
    onSaveApiKey(localKey.trim());
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 font-mono">
      <div className="bg-[#0c0a18] bg-[url('https://www.transparenttextures.com/patterns/dark-matter.png')] border border-yellow-700/50 rounded-lg shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <header className="p-4 border-b border-yellow-700/30 flex justify-between items-center flex-shrink-0">
          <h2 className="text-xl font-bold text-yellow-400">Game Settings & State</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </header>

        <main className="p-6 overflow-y-auto flex-grow space-y-6">
          <section>
            <h3 className="text-lg text-yellow-500 mb-2">Gemini API Key</h3>
            <p className="text-sm text-gray-400 mb-3">
              Olympus Odyssey is client-side. Supply your own Google AI Studio key to enable new location generation and Hermes narration.
            </p>
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <input
                type="password"
                value={localKey}
                onChange={(e) => setLocalKey(e.target.value)}
                placeholder="AI-Studio key"
                className="flex-1 rounded-md border border-yellow-600/40 bg-black/40 px-3 py-2 text-sm text-yellow-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-500/40"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleSaveKey}
                  className="px-4 py-2 text-sm font-semibold rounded-md bg-yellow-600/80 text-black hover:bg-yellow-500/80 transition-colors"
                >
                  Save Key
                </button>
                <button
                  onClick={onClearApiKey}
                  className="px-4 py-2 text-sm font-semibold rounded-md border border-red-600/60 text-red-300 hover:bg-red-900/30 transition-colors"
                >
                  Clear Key
                </button>
              </div>
            </div>
            {apiKey ? (
              <p className="mt-2 text-xs text-green-300">A key is currently stored locally for this browser.</p>
            ) : (
              <p className="mt-2 text-xs text-red-300">No key stored. Movement into unexplored regions and voice narration are disabled.</p>
            )}
          </section>
          <h3 className="text-lg text-yellow-500 mb-2">Current Game State (JSON)</h3>
          <div className="bg-black/50 p-4 rounded-md max-h-96 overflow-auto">
            <pre className="text-xs text-cyan-200 whitespace-pre-wrap break-all">
              <code>{JSON.stringify(gameState, null, 2)}</code>
            </pre>
          </div>
        </main>

        <footer className="p-4 border-t border-yellow-700/30 flex-shrink-0">
          <h3 className="text-lg text-red-500 mb-3">Danger Zone</h3>
          <button
            onClick={handleResetClick}
            className="w-full px-4 py-2 text-sm font-bold text-white bg-red-800/80 rounded-md hover:bg-red-700/80 disabled:bg-gray-600/50 disabled:cursor-not-allowed transition-colors"
          >
            Start Anew (Reset Adventure)
          </button>
          <p className="text-xs text-gray-500 mt-2 text-center">Warning: This action is irreversible and will erase all your progress.</p>
        </footer>
      </div>
    </div>
  );
};

export default SettingsModal;
