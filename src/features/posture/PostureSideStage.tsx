import { useEffect, useRef, useState } from 'react';
import * as poseDetection from '@tensorflow-models/pose-detection';
import * as tf from '@tensorflow/tfjs';
import { analyzePostureSide } from './postureSideLogic';
import { eyesBus } from '../eyes/eyesBus';
import { speak } from '../../services/voice';
import type { PostureResult } from './postureSideLogic';
import './posture.css';

const MIN_CONFIDENCE = 0.3;
const AUDIO_COOLDOWN_MS = 30000;

const waitForVideo = (video: HTMLVideoElement) => {
  return new Promise<void>((resolve) => {
    if (video.readyState >= 2) {
      resolve();
      return;
    }
    video.addEventListener('loadedmetadata', () => resolve(), { once: true });
  });
};

const resizeCanvas = (video: HTMLVideoElement, canvas: HTMLCanvasElement) => {
  if (video.videoWidth && video.videoHeight) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
  }
};

// Draw side-view skeleton
const drawSkeleton = (
  canvas: HTMLCanvasElement,
  poses: poseDetection.Pose[],
  isGoodPosture: boolean
) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const color = isGoodPosture ? '#4ade80' : '#f87171';

  poses.forEach((pose) => {
    const getPoint = (name: string) => {
      const kp = pose.keypoints.find(k => k.name === name);
      return kp && kp.score && kp.score >= MIN_CONFIDENCE ? kp : null;
    };

    const nose = getPoint('nose');
    const leftShoulder = getPoint('left_shoulder');
    const rightShoulder = getPoint('right_shoulder');
    const leftHip = getPoint('left_hip');
    const rightHip = getPoint('right_hip');
    const leftEar = getPoint('left_ear');
    const rightEar = getPoint('right_ear');

    // Use whichever side is visible
    const shoulder = leftShoulder || rightShoulder;
    const hip = leftHip || rightHip;
    const ear = leftEar || rightEar;

    const drawLine = (p1: any, p2: any) => {
      if (!p1 || !p2) return;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.stroke();
    };

    // Draw alignment line (head -> shoulder -> hip)
    if (ear && shoulder) drawLine(ear, shoulder);
    if (nose && shoulder) drawLine(nose, shoulder);
    if (shoulder && hip) drawLine(shoulder, hip);

    // Draw keypoints
    [nose, ear, shoulder, hip].forEach(p => {
      if (!p) return;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Draw vertical reference line through shoulder
    if (shoulder) {
      ctx.beginPath();
      ctx.setLineDash([5, 5]);
      ctx.moveTo(shoulder.x, 0);
      ctx.lineTo(shoulder.x, canvas.height);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  });
};

export const PostureSideStage = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState('Loading...');
  const [result, setResult] = useState<PostureResult | null>(null);
  const lastAlertRef = useRef(0);

  useEffect(() => {
    let active = true;
    let detector: poseDetection.PoseDetector | null = null;
    let rafId: number | null = null;
    let stream: MediaStream | null = null;

    const setup = async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return;

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
        });

        if (!active) return;

        video.srcObject = stream;
        await waitForVideo(video);
        await video.play();
        resizeCanvas(video, canvas);

        setStatus('Loading AI model...');
        await tf.setBackend('webgl').catch(() => tf.setBackend('cpu'));
        await tf.ready();

        detector = await poseDetection.createDetector(
          poseDetection.SupportedModels.MoveNet,
          {
            modelType: poseDetection.movenet.modelType.SINGLEPOSE_THUNDER,
            enableSmoothing: true,
          }
        );

        if (!active) return;

        setStatus('Monitoring side posture');

        const detect = async () => {
          if (!active || !detector) return;
          if (video.readyState < 2) {
            rafId = requestAnimationFrame(detect);
            return;
          }

          resizeCanvas(video, canvas);
          const poses = await detector.estimatePoses(video);

          if (poses.length > 0) {
            const analysis = analyzePostureSide(poses[0]);
            setResult(analysis);

            drawSkeleton(canvas, poses, analysis.isGood);

            if (!analysis.isGood) {
              eyesBus.emit({ type: 'mood', mood: 'alert' });

              const now = Date.now();
              if (now - lastAlertRef.current > AUDIO_COOLDOWN_MS) {
                const message = analysis.issues[0] || 'Bad posture detected';
                speak(`${message}. Sit up straight.`);
                eyesBus.emit({ type: 'speak', text: message });
                lastAlertRef.current = now;
              }
            } else {
              eyesBus.emit({ type: 'mood', mood: 'calm' });
            }
          }

          rafId = requestAnimationFrame(detect);
        };

        detect();
      } catch (err) {
        if (!active) return;
        setStatus('Camera error');
        console.error(err);
      }
    };

    setup();

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (detector) detector.dispose();
      if (stream) stream.getTracks().forEach(t => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
      eyesBus.emit({ type: 'mood', mood: 'calm' });
    };
  }, []);

  return (
    <div className="posture-stage">
      <div className="posture-stage__viewport">
        <video
          ref={videoRef}
          className="posture-stage__video"
          autoPlay
          playsInline
          muted
        />
        <canvas ref={canvasRef} className="posture-stage__overlay" />

        <div className="posture-stage__ui">
          <div className="posture-stage__status">
            {status}
            <br />
            <span style={{ fontSize: '10px', opacity: 0.7 }}>Side View Mode</span>
          </div>

          {result && (
            <div className={`posture-stage__score ${result.isGood ? 'good' : 'bad'}`}>
              <div className="posture-stage__score-number">{result.score}</div>
              <div className="posture-stage__score-label">
                {result.isGood ? '✓ Good posture' : '✗ Fix posture'}
              </div>
            </div>
          )}

          {result && result.issues.length > 0 && (
            <div className="posture-stage__issues">
              {result.issues.map((issue, i) => (
                <div key={i} className="posture-stage__issue">
                  {issue}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
