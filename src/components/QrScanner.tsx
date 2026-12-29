"use client";

import { useEffect, useRef, useState } from "react";
import { roomCodeFrom } from "@/lib/room-code";
import { ErrorBox } from "./ui";

/** Reads the QR code of a room with the camera. */
export function QrScanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const found = useRef(onCode);
  const [error, setError] = useState("");

  useEffect(() => {
    found.current = onCode;
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const canvas = document.createElement("canvas");

    async function start() {
      try {
        const { default: jsQR } = await import("jsqr");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const element = video.current;
        if (stopped || !element) return stream.getTracks().forEach((t) => t.stop());
        element.srcObject = stream;
        await element.play();
        const look = () => {
          if (stopped) return;
          const scale = Math.min(1, 640 / (element.videoWidth || 640));
          canvas.width = Math.round(element.videoWidth * scale);
          canvas.height = Math.round(element.videoHeight * scale);
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (context && canvas.width) {
            context.drawImage(element, 0, 0, canvas.width, canvas.height);
            const image = context.getImageData(0, 0, canvas.width, canvas.height);
            const code = roomCodeFrom(jsQR(image.data, image.width, image.height)?.data ?? "");
            if (code) return found.current(code);
          }
          timer = setTimeout(look, 250);
        };
        look();
      } catch {
        if (!stopped) setError("The camera does not work here. Allow the camera, or type the room code.");
      }
    }
    void start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (error) return <ErrorBox>{error}</ErrorBox>;
  return <video ref={video} muted playsInline className="aspect-square w-full rounded-xl bg-black object-cover" />;
}
