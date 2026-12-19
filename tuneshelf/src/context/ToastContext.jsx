import { createContext, useCallback, useContext, useState } from 'react';

// Tiny toast system: const toast = useToast(); toast('Saved'); toast('Oops', 'error');

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const push = useCallback((message, kind = 'info') => {
    const id = crypto.randomUUID();
    setToasts((list) => [...list.slice(-3), { id, message, kind }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4500);
  }, []);

  return (
    <ToastCtx.Provider value={push}>
      {children}
      {/* aria-live so screen readers announce toasts */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-40 z-[70] md:bottom-28 flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto max-w-md animate-slide-up rounded-xl px-4 py-2.5 text-sm font-medium shadow-xl backdrop-blur-xl ${
              t.kind === 'error' ? 'bg-red-600 text-white' : 'bar'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
