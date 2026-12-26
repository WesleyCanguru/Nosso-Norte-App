import React, { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  /** Conteúdo fixo no rodapé, sempre visível */
  footer?: React.ReactNode;
}

export function Modal({ isOpen, onClose, title, children, className, footer }: ModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6">
      <div 
        className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300"
        onClick={onClose}
      />
      <div 
        className={cn(
          "relative w-full max-w-lg max-h-[92dvh] flex flex-col bg-surface border border-surface-border rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300",
          className
        )}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-border shrink-0">
          <h3 className="text-2xl font-serif font-semibold text-secondary">{title}</h3>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-background rounded-full transition-colors text-text-muted hover:text-primary"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 sm:p-6 overflow-y-auto overflow-x-hidden flex-1 min-h-0">
          {children}
        </div>
        {footer && (
          <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-surface-border bg-surface shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
