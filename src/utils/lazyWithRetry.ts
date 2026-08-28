import React, { ComponentType, lazy } from 'react';

export type PreloadableComponent<T extends ComponentType<any>> = React.LazyExoticComponent<T> & {
  preload: () => Promise<{ default: T }>;
};

export function lazyWithRetry<T extends ComponentType<any>>(
  componentImport: () => Promise<{ default: T }>,
  retries = 3,
  interval = 1000
): PreloadableComponent<T> {
  const load = async () => {
    for (let i = 0; i < retries; i++) {
      try {
        return await componentImport();
      } catch (error) {
        if (i === retries - 1) throw error;
        await new Promise((resolve) => setTimeout(resolve, interval * Math.pow(2, i)));
      }
    }
    throw new Error('Component failed to load after maximum retries');
  };

  const LazyComponent = lazy(load) as PreloadableComponent<T>;
  LazyComponent.preload = load;
  return LazyComponent;
}
