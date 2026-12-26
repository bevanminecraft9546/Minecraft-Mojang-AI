import React from "react";
import { Monitor, X } from "lucide-react";

interface InstallModalProps {
  open: boolean;
  onClose: () => void;
}

export const InstallModal: React.FC<InstallModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-windows-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#D4DAD2] dark:border-[#2C333A] bg-white dark:bg-[#1B1F23] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#EEF3EC] dark:bg-[#232A24] flex items-center justify-center text-[#3C8527] dark:text-[#52A535]">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="install-windows-title"
                className="font-display text-lg font-semibold text-[#151915] dark:text-[#F1F5F2]"
              >
                Install on Windows
              </h2>
              <p className="text-xs text-[#5B645C] dark:text-[#94A099]">
                Runs as a standalone desktop window
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="p-1.5 rounded-lg text-[#5B645C] dark:text-[#94A099] hover:bg-[#EFF2EE] dark:hover:bg-[#262C32] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm text-[#2F3730] dark:text-[#CFD7D1]">
          <div className="rounded-lg bg-[#F4F6F3] dark:bg-[#14171A] p-4 border border-[#E2E7E0] dark:border-[#252B31]">
            <p className="font-semibold text-[#151915] dark:text-[#F1F5F2]">Microsoft Edge (Windows 10 / 11)</p>
            <ol className="mt-2 space-y-1.5 list-decimal pl-5 text-[13px] leading-relaxed">
              <li>Open this app URL in Microsoft Edge.</li>
              <li>Click the <strong>App available</strong> icon on the right side of the address bar, or open menu <strong>(⋯) → Apps → Install Minecraft Mojang AI</strong>.</li>
              <li>Pin it to your Windows Taskbar or Start menu for instant access beside Minecraft.</li>
            </ol>
          </div>

          <div className="rounded-lg bg-[#F4F6F3] dark:bg-[#14171A] p-4 border border-[#E2E7E0] dark:border-[#252B31]">
            <p className="font-semibold text-[#151915] dark:text-[#F1F5F2]">Google Chrome on Windows</p>
            <ol className="mt-2 space-y-1.5 list-decimal pl-5 text-[13px] leading-relaxed">
              <li>Click the <strong>Install</strong> button inside the right side of the address bar.</li>
              <li>Confirm <strong>Install</strong> to launch it in its own frameless window.</li>
            </ol>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[#3C8527] text-white hover:bg-[#327120] transition-colors cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
