# Testing Guide - Camera Person Detection & Eye Tracking

## Quick Start

1. **Start the development server:**
   ```bash
   npm run dev
   ```

2. **Open in a browser that supports camera access:**
   ```
   http://localhost:5173/
   ```

3. **Grant camera permissions** when prompted

4. **Test the features:**
   - Stand in front of the camera
   - Move around and watch the eyes track you
   - Try having multiple people in frame
   - Walk out of frame and see eyes return to auto mode

## What to Look For

### ✅ Camera Working
- Video feed appears in the frame
- Green status message shows "👀 No people detected" or "👁️ Tracking X people"

### ✅ Person Detection
- Green bounding boxes appear around people
- Confidence percentage shown (usually 70-95%)
- X, Y coordinates displayed on bounding boxes

### ✅ Eye Tracking
- Eyes move to frame edges near detected people
- Pupils look toward people
- Debug panel shows "🎯 Tracking" when people detected
- Returns to "🤖 Auto" mode when no people present

### ✅ Smooth Motion
- Eyes don't jump instantly
- Movement is natural and gradual
- Works with multiple people (tracks center of mass)

## Debug Panel Controls

The left sidebar provides manual controls for testing:

**Moods:**
- calm, happy, alert, sleepy, angry
- Changes eye appearance/animation

**Positions:**
- Center, Left, Right, Top, Bottom, Corner, Random
- Manually moves eyes (disables person tracking temporarily)
- Tracking resumes 9 seconds after manual control

**Speech:**
- Test speech bubble feature
- Eyes remain functional during speech

**Reset:**
- Returns to default auto mode

## Troubleshooting

### Camera Error: "Not supported"
- **Cause:** Browser doesn't have camera access (headless browsers, old browsers)
- **Solution:** Use Chrome/Firefox/Edge on a device with a camera

### Camera Error: "Permission denied"
- **Cause:** User denied camera permission or OS blocked access
- **Solution:**
  - Check browser permissions in URL bar
  - Check OS system preferences (Mac: System Settings → Privacy & Security → Camera)

### No Bounding Boxes
- **Cause:** Model still loading or person not clearly visible
- **Solution:** Wait 2-3 seconds for model to load, ensure good lighting

### Eyes Not Tracking
- **Cause:** Recently used manual controls or detection not working
- **Solution:**
  - Wait 9 seconds after manual control
  - Check that green bounding boxes appear
  - Verify debug panel shows "🎯 Tracking"

### Performance Issues
- **Cause:** Device doesn't have enough GPU/CPU power
- **Solution:**
  - Close other tabs/applications
  - Reduce video quality in browser DevTools
  - Use a more powerful device

## Testing Without Real Camera

For CI/CD or automated testing:

```bash
# The app handles camera errors gracefully
# Eyes will be in auto mode
npm run dev
agent-browser open http://localhost:5173/
agent-browser snapshot
# Should see: "Failed to access camera" message
# Eyes still render and work in auto mode
```

## Performance Metrics

Expected performance on modern hardware:
- **Model Load Time:** 1-3 seconds
- **Frame Rate:** 25-30 FPS
- **Detection Latency:** 30-50ms per frame
- **Eye Update Rate:** 60 FPS (smooth animation)

## Browser DevTools Console

Open DevTools (F12) to see:
- Camera initialization messages
- Model loading progress
- Detection errors (if any)
- Frame processing logs

## Test Scenarios

### Single Person
1. Stand centered in frame
2. Eyes should track to center
3. Move left → eyes follow
4. Move right → eyes follow
5. Move closer/further → bounding box resizes

### Multiple People
1. Have 2-3 people in frame
2. Eyes track center point between all people
3. One person leaves → eyes adjust to remaining people
4. All leave → eyes return to auto mode after 2 seconds

### Edge Cases
1. Person partially out of frame → still tracked
2. Very close to camera → detection may struggle
3. Poor lighting → lower confidence scores
4. Fast movement → smooth tracking with slight lag

## Success Criteria

✅ Camera captures and displays video
✅ COCO-SSD model loads and detects people
✅ Bounding boxes drawn with X,Y coordinates
✅ Eyes track detected people smoothly
✅ Falls back to auto mode when no people
✅ Debug panel shows correct tracking status
✅ No console errors (except camera permission on headless)

## Next Steps

After verifying everything works:
1. Test on different devices (desktop, laptop, tablet)
2. Test with different lighting conditions
3. Adjust smoothing factor in `usePersonTracking.ts` if needed
4. Consider adding face detection for more precise tracking
5. Add speech triggers when new people enter frame
