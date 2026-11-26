import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const WorkspaceContext = createContext(null);

export const WorkspaceProvider = ({ children }) => {
  const { user } = useAuth();
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspace, setActiveWorkspace] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchWorkspaces = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api.get('/workspaces');
      setWorkspaces(res.data);
      if (res.data.length > 0) {
        const savedId = localStorage.getItem('activeWorkspaceId');
        const found = res.data.find((w) => w.id === savedId);
        setActiveWorkspace(found || res.data[0]);
      }
    } catch (err) {
      console.error('Failed to fetch workspaces', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchWorkspaces();
    } else {
      setWorkspaces([]);
      setActiveWorkspace(null);
    }
  }, [user]);

  const selectWorkspace = (ws) => {
    setActiveWorkspace(ws);
    localStorage.setItem('activeWorkspaceId', ws.id);
  };

  const createWorkspace = async (name, description) => {
    const res = await api.post('/workspaces', { name, description });
    await fetchWorkspaces();
    selectWorkspace(res.data);
    return res.data;
  };

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        loading,
        selectWorkspace,
        createWorkspace,
        fetchWorkspaces,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = () => useContext(WorkspaceContext);
