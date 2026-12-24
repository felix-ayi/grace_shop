"use client";
import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export default function OfflineStatus() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  if (!offline) return null;
  return (
    <div className="offline-status" role="status">
      <WifiOff size={16} aria-hidden="true" />
      <span>Mode hors connexion : les ventes saisies dans la caisse peuvent être conservées localement ; les autres opérations nécessitent Internet.</span>
    </div>
  );
}
