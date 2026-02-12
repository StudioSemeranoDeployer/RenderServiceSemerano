
import React from 'react';

interface LoadingOverlayProps {
  message: string;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ message }) => {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 backdrop-blur-md">
      <div className="relative h-24 w-24">
        <div className="absolute inset-0 rounded-full border-t-2 border-white/20"></div>
        <div className="absolute inset-0 animate-spin rounded-full border-t-2 border-white"></div>
      </div>
      <p className="mt-8 max-w-md text-center text-lg font-light tracking-widest text-white/80 uppercase animate-pulse">
        {message}
      </p>
    </div>
  );
};

export default LoadingOverlay;
