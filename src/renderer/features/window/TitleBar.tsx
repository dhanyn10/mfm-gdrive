import type { CSSProperties, MouseEvent } from 'react';
import MinusIcon from '@assets/minus.svg?react';
import SquareIcon from '@assets/square.svg?react';
import TimesIcon from '@assets/times.svg?react';
import appIcon from '@assets/icon.png';
import { apiClient } from '@shared/lib/apiClient';

const dragStyle = { WebkitAppRegion: 'drag' } as CSSProperties;
const noDragStyle = { WebkitAppRegion: 'no-drag' } as CSSProperties;

function TitleBar() {
  const handleMinimize = () => {
    apiClient.minimizeWindow();
  };

  const handleMaximize = () => {
    apiClient.maximizeWindow();
  };

  const handleClose = () => {
    apiClient.closeWindow();
  };

  const handleMenuClick = (menuLabel: string, e: MouseEvent<HTMLButtonElement>) => {
    // In a real implementation, you'd calculate exact x/y or just let main process handle it via a custom event
    // This is a simplified version of the native context menu approach
    const rect = e.currentTarget.getBoundingClientRect();
    apiClient.showSubmenu(menuLabel, Math.round(rect.left), Math.round(rect.bottom));
  };

  return (
    <div className="flex justify-between items-center bg-gray-100 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 h-8 select-none" style={dragStyle}>
      <div className="flex items-center px-2">
        <img src={appIcon} className="w-4 h-4 mr-2" alt="Icon" />
        <div className="flex text-xs text-gray-700 dark:text-gray-300" style={noDragStyle}>
          <button type="button" onClick={(e) => handleMenuClick('File', e)} className="px-2 py-1 hover:bg-gray-200 dark:hover:bg-gray-700 cursor-pointer rounded">File</button>
          <button type="button" onClick={(e) => handleMenuClick('View', e)} className="px-2 py-1 hover:bg-gray-200 dark:hover:bg-gray-700 cursor-pointer rounded">View</button>
          <button type="button" onClick={(e) => handleMenuClick('Help', e)} className="px-2 py-1 hover:bg-gray-200 dark:hover:bg-gray-700 cursor-pointer rounded">Help</button>
        </div>
      </div>
      <div className="flex items-center h-full" style={noDragStyle}>
        <button type="button" onClick={handleMinimize} aria-label="Minimize" className="px-4 h-full flex items-center hover:bg-gray-200 dark:hover:bg-gray-700 cursor-pointer">
          <MinusIcon className="w-3 h-3" />
        </button>
        <button type="button" onClick={handleMaximize} aria-label="Maximize" className="px-4 h-full flex items-center hover:bg-gray-200 dark:hover:bg-gray-700 cursor-pointer">
          <SquareIcon className="w-3 h-3" />
        </button>
        <button type="button" onClick={handleClose} aria-label="Close" className="px-4 h-full flex items-center hover:bg-red-500 hover:text-white cursor-pointer group">
          <TimesIcon className="w-3 h-3 group-hover:invert" />
        </button>
      </div>
    </div>
  );
}

export default TitleBar;
