import { useEffect, useState } from "react";
import logo from "@/assets/logo.png";

interface LogoAnimationProps {
  onComplete: () => void;
}

export const LogoAnimation = ({ onComplete }: LogoAnimationProps) => {
  const [isAnimating, setIsAnimating] = useState(true);

  useEffect(() => {
    // Complete animation after 3s
    const completeTimer = setTimeout(() => {
      setIsAnimating(false);
      onComplete();
    }, 3000);

    return () => {
      clearTimeout(completeTimer);
    };
  }, [onComplete]);

  if (!isAnimating) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
      {/* Split Background Animation */}
      <div className="split-left" style={{ background: 'var(--gradient-production)' }} />
      <div className="split-right" style={{ background: 'var(--gradient-administration)' }} />
      
      {/* Center Logo */}
      <div className="logo-center-animation relative z-10">
        <img 
          src={logo} 
          alt="Reinsch & Held" 
          className="w-80 h-80 object-contain drop-shadow-2xl"
          onError={(e) => {
            console.error('Logo failed to load');
            onComplete();
          }}
        />
      </div>
    </div>
  );
};
