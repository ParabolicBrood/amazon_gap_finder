import React, { useEffect } from "react";
import { X } from "lucide-react";

export interface SlideOverDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

export const SlideOverDrawer: React.FC<SlideOverDrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  badge,
  icon,
  children,
  footer,
  maxWidthClass = "max-w-xl md:max-w-2xl",
}) => {
  // ESC key listener & body lock scroll
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop with Blur */}
      <div
        className="fixed inset-0 bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 transition-opacity duration-300 animate-in fade-in"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 md:pl-10 pointer-events-none">
        {/* Drawer Panel: Slide right on desktop, bottom sheet style on mobile */}
        <div
          className={`pointer-events-auto w-screen ${maxWidthClass} bg-white dark:bg-slate-900 border-l-2 border-neutral-900 dark:border-slate-800 text-neutral-900 dark:text-slate-100 shadow-2xl flex flex-col h-full transform transition-transform duration-300 ease-in-out animate-in slide-in-from-right-full md:slide-in-from-right-full bottom-0 md:bottom-auto rounded-t-3xl md:rounded-t-none`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="slide-over-title"
        >
          {/* Mobile Handle Indicator */}
          <div className="md:hidden pt-2 pb-1 flex justify-center">
            <div className="w-12 h-1.5 rounded-full bg-neutral-300 dark:bg-slate-700" />
          </div>

          {/* Drawer Header */}
          <div className="px-5 py-4 sm:px-6 sm:py-5 border-b-2 border-neutral-900/10 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md sticky top-0 z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {icon && (
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                  {icon}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 id="slide-over-title" className="text-lg font-black text-neutral-900 dark:text-white tracking-tight truncate">
                    {title}
                  </h2>
                  {badge}
                </div>
                {subtitle && (
                  <p className="text-xs text-neutral-600 dark:text-slate-400 truncate mt-0.5 font-medium">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-white flex items-center justify-center transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none shrink-0"
              aria-label="Close drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
            {children}
          </div>

          {/* Drawer Footer optional */}
          {footer && (
            <div className="p-4 sm:px-6 border-t-2 border-neutral-900/10 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 sticky bottom-0 z-10">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
