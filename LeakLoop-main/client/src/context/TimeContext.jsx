import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getSettings, skipTime as apiSkipTime, resetTime as apiResetTime } from '../api';

const TimeContext = createContext(null);

export function TimeProvider({ children }) {
  const [virtualTime, setVirtualTime] = useState(new Date().toISOString());
  const [offsetHours, setOffsetHours] = useState(0);
  const [settings, setSettings] = useState({});
  const [isUpdating, setIsUpdating] = useState(false);

  const refreshTime = useCallback(async () => {
    try {
      const data = await getSettings();
      setVirtualTime(data.currentTime);
      setOffsetHours(data.offsetHours || 0);
      setSettings(data.settings || {});
    } catch (err) {
      console.warn('Could not refresh virtual time:', err);
    }
  }, []);

  useEffect(() => {
    refreshTime();
    // Poll every 30 seconds to keep virtual time in sync
    const interval = setInterval(refreshTime, 30000);
    return () => clearInterval(interval);
  }, [refreshTime]);

  const skipAhead = async (hours = 24) => {
    setIsUpdating(true);
    try {
      const data = await apiSkipTime(hours);
      setVirtualTime(data.currentTime);
      setOffsetHours(data.offsetHours);
      return data;
    } finally {
      setIsUpdating(false);
    }
  };

  const resetTimeToNow = async () => {
    setIsUpdating(true);
    try {
      const data = await apiResetTime();
      setVirtualTime(data.currentTime);
      setOffsetHours(0);
      return data;
    } finally {
      setIsUpdating(false);
    }
  };

  const formattedTime = new Date(virtualTime).toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });

  return (
    <TimeContext.Provider
      value={{
        virtualTime,
        offsetHours,
        settings,
        formattedTime,
        isUpdating,
        skipAhead,
        resetTimeToNow,
        refreshTime
      }}
    >
      {children}
    </TimeContext.Provider>
  );
}

export function useTime() {
  return useContext(TimeContext);
}

