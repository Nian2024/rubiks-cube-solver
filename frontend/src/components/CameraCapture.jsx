import React, { useEffect, useRef, useState } from "react";

/**
 * CameraCapture
 * -------------
 * Shows a live camera feed in a SQUARE viewfinder (object-fit: cover),
 * with a 3x3 alignment grid drawn on top. Capturing crops to exactly the
 * same square the user sees -- no separate math for "guide box vs actual
 * crop" to get out of sync, which is what caused the framing issues we
 * found in Phase 2 testing with manually-taken photos. Making the
 * viewfinder itself square, edge-to-edge, solves that at the source.
 *
 * Also includes a fallback file-upload input, for desktops without a
 * camera or if camera permission is denied.
 */
export default function CameraCapture({ onCapture }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [cameraError, setCameraError] = useState(null);

  useEffect(() => {
    let active = true;

    async function startCamera() {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (!active) {
          // Component unmounted while permission dialog was open.
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        setStream(mediaStream);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      } catch (err) {
        setCameraError(
          "Couldn't access the camera (permission denied, or no camera found). " +
          "You can still upload a photo file instead, below."
        );
      }
    }

    startCamera();

    return () => {
      active = false;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function captureFromVideo() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const side = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - side) / 2;
    const sy = (video.videoHeight - side) / 2;

    const canvas = canvasRef.current;
    const OUTPUT_SIZE = 600;
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, sx, sy, side, side, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

    canvas.toBlob(
      (blob) => {
        const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
        onCapture(blob, dataUrl);
      },
      "image/jpeg",
      0.92
    );
  }

  function handleFileUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    // Draw the uploaded file through the same square-crop canvas path,
    // so uploaded files and camera captures are treated identically.
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const sx = (img.width - side) / 2;
      const sy = (img.height - side) / 2;
      const canvas = canvasRef.current;
      const OUTPUT_SIZE = 600;
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, sx, sy, side, side, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      canvas.toBlob(
        (blob) => {
          const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
          onCapture(blob, dataUrl);
        },
        "image/jpeg",
        0.92
      );
    };
    img.src = URL.createObjectURL(file);
  }

  return (
    <div className="camera-capture">
      <div className="viewfinder">
        {!cameraError && (
          <video ref={videoRef} autoPlay playsInline muted className="viewfinder-video" />
        )}
        {cameraError && (
          <div className="viewfinder-fallback">
            <p>{cameraError}</p>
          </div>
        )}
        {/* 3x3 alignment grid -- purely visual, helps the user line up
            each sticker with roughly where the backend samples colors. */}
        <div className="viewfinder-grid" aria-hidden="true">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="viewfinder-grid-cell" />
          ))}
        </div>
      </div>

      <canvas ref={canvasRef} style={{ display: "none" }} />

      <div className="capture-controls">
        {!cameraError && (
          <button className="btn btn-primary" onClick={captureFromVideo}>
            Capture face
          </button>
        )}
        <label className="btn btn-secondary file-upload-label">
          {cameraError ? "Upload a photo" : "Or upload a photo instead"}
          <input type="file" accept="image/*" onChange={handleFileUpload} hidden />
        </label>
      </div>
    </div>
  );
}
