import React, { useRef, useEffect, useState } from 'react';
import { XCircle, Loader2 } from 'lucide-react';

interface CameraScannerProps {
  onCapture: (imageSrc: string) => void;
  onCancel: () => void;
}

const CameraScanner: React.FC<CameraScannerProps> = ({ onCapture, onCancel }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string>('');
  const [streaming, setStreaming] = useState(false);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    let currentStream: MediaStream | null = null;
    let isMounted = true;

    const startCamera = async () => {
      try {
        // Request camera with fallback preference
        // We try 'environment' but don't fail if it's not an exact match
        const constraints = {
          video: {
            facingMode: 'environment',
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }
        };

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
        } catch (err) {
          console.warn("Preferred camera failed, retrying with defaults", err);
          stream = await navigator.mediaDevices.getUserMedia({ video: true });
        }

        if (!isMounted) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        currentStream = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          // Ensure we play only after metadata is loaded to avoid empty frames or promise errors
          videoRef.current.onloadedmetadata = async () => {
            if (!isMounted || !videoRef.current) return;
            try {
              await videoRef.current.play();
              setStreaming(true);
            } catch (e: any) {
              console.error("Video play failed:", e);
              setError(`Camera started but video failed to play: ${e.message}`);
            }
          };
        }
      } catch (err: any) {
        if (isMounted) {
          console.error("Error accessing camera:", err);
          setError("Could not access camera. Please check permissions.");
        }
      }
    };

    startCamera();

    return () => {
      isMounted = false;
      if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, []);

  const takePhoto = () => {
    if (videoRef.current && canvasRef.current && !flash) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      if (video.videoWidth === 0 || video.videoHeight === 0) return;

      // Trigger flash
      setFlash(true);

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        
        // Add a small delay so the user sees the flash
        setTimeout(() => {
          onCapture(dataUrl);
        }, 150);
      }
    }
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-black text-white p-6 z-50 absolute inset-0">
        <XCircle className="w-16 h-16 text-red-500 mb-6" />
        <p className="text-center text-lg mb-8 text-red-200">{error}</p>
        <button 
          onClick={onCancel}
          className="px-8 py-4 bg-slate-800 rounded-2xl font-bold hover:bg-slate-700 transition-colors border border-slate-700"
        >
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 bg-black z-50 flex flex-col">
      {/* Flash Overlay */}
      <div 
        className={`absolute inset-0 bg-white z-[60] pointer-events-none transition-opacity duration-300 ease-out ${flash ? 'opacity-100' : 'opacity-0'}`} 
      />

      <div className="relative flex-1 overflow-hidden flex items-center justify-center bg-black">
        {!streaming && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-white/50 z-10">
             <Loader2 className="w-12 h-12 animate-spin mb-4" />
             <p>Initializing Camera...</p>
          </div>
        )}
        <video 
          ref={videoRef} 
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${streaming ? 'opacity-100' : 'opacity-0'}`}
          playsInline
          muted
          autoPlay
        />
        <canvas ref={canvasRef} className="hidden" />
        
        {/* Overlay Guide */}
        {streaming && !flash && (
          <div className="absolute inset-0 border-2 border-white/30 m-8 rounded-3xl pointer-events-none flex items-center justify-center">
              <div className="bg-black/60 px-4 py-2 rounded-full backdrop-blur-sm">
                <span className="text-white/90 text-sm font-medium">Align clock within frame</span>
              </div>
          </div>
        )}
      </div>

      <div className="h-36 bg-slate-900/90 backdrop-blur-md flex items-center justify-around px-8 pb-4 pt-2 border-t border-slate-800">
        <button 
          onClick={onCancel}
          disabled={flash}
          className="text-white font-medium p-4 hover:text-slate-300 transition-colors active:scale-95 disabled:opacity-50"
        >
          Cancel
        </button>
        
        <button 
          onClick={takePhoto}
          disabled={!streaming || flash}
          className={`w-20 h-20 bg-white rounded-full border-4 border-slate-300 flex items-center justify-center transition-all shadow-lg shadow-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none ${flash ? 'scale-90 opacity-80' : 'active:scale-90'}`}
          aria-label="Take Photo"
        >
          <div className={`w-16 h-16 bg-slate-100 rounded-full border-2 border-slate-400 transition-all ${flash ? 'scale-90 bg-slate-200' : ''}`} />
        </button>
        
        <div className="w-12" /> {/* Spacer for balance */}
      </div>
    </div>
  );
};

export default CameraScanner;