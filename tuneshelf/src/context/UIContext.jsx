import { createContext, useContext, useMemo, useState } from 'react';

// Shared UI state that many components need to trigger: the "Edit song" dialog.

const UICtx = createContext(null);
export const useUI = () => useContext(UICtx);

export function UIProvider({ children }) {
  const [editingId, setEditingId] = useState(null);
  const value = useMemo(
    () => ({ editingId, openEdit: setEditingId, closeEdit: () => setEditingId(null) }),
    [editingId],
  );
  return <UICtx.Provider value={value}>{children}</UICtx.Provider>;
}
