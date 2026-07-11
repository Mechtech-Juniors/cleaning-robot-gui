import { useEffect } from "react";
import rosService from "../utils/rosService";

export function useKeyboardTeleop(enabled = true) {
  useEffect(() => {
    if (!enabled) return;

    const handleKey = (e) => {
      const validKeys = ["w","a","s","d","x","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "];
      if (!validKeys.includes(e.key)) return;
      e.preventDefault();
      rosService.publishVelocity(...getVel(e.key));
    };

    const handleUp = () => rosService.publishVelocity(0, 0);

    window.addEventListener("keydown", handleKey);
    window.addEventListener("keyup", handleUp);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("keyup", handleUp);
    };
  }, [enabled]);
}

function getVel(key) {
  const L = 0.3, A = 0.5;
  switch (key.toLowerCase()) {
    case "w": case "arrowup":    return [ L, 0];
    case "s": case "arrowdown":  return [-L, 0];
    case "a": case "arrowleft":  return [0,  A];
    case "d": case "arrowright": return [0, -A];
    default: return [0, 0];
  }
}