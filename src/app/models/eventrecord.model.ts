// {"data":[{"time":1599146860000,"duration":136000,"motion":"motion","video":"\/Front yard\/2020-09-03 18.27.40 136sec motion.mp4",
// "image":"\/Front yard\/2020-09-03 18.27.40 136sec motion.mp4.jpg"}]}
/** Motion detected during continuous (24/7) recording */
export class MotionEvent {
    time: number; // epoch
    duration: number; // msec, 0 if unknown
    motion: string; // see EventRecord.motion
    rect?: number[]; // left, top, right, bottom (0..1 of image size)
}

export class EventRecord {
    cameraId?: number; // local and SMB events only
    time: number; // epoch
    motion: string; // 'motion', 'face', 'person', 'vehicle', 'pet', 'motion', 'audio'
    video: string;
    image?: string;
    duration: number; // msec
    events?: MotionEvent[]; // continuous recording with motion only. Empty if motion started in the previous recording.
}
