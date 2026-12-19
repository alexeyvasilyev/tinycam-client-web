export const enum StatusStreamProfile {
    Main = 0,
    Sub = 1,
    Auto = 2
};

export const enum BatteryStatus {
    Charging = 'charging',
    Charged = 'charged',
    Discharging = 'discharging',
    NotCharging = 'not charging',
    Unknown = 'unknown'
};

export class StatusProcess {
    name: string;
    memoryUsed: number;
    public toString = () : string => {
        return this.name + ' ' + Math.floor(this.memoryUsed / 1048576) + ' MB';
    }
}

export interface BackgroundStatsSeries {
    cameraId: number;
    name: string;
    counts: number[];
}

export interface BackgroundCameraInfo {
    id: number;
    name: string;
    tags: string[];
    details: string[];
}

export interface BackgroundStats {
    uptimeMs: number;
    stopped: boolean;
    recordingBytesPerSec: number;
    recordingFps: number;
    networkInBps?: number;
    recordedBytes: number;
    deletedBytes: number;
    motionCameras: string[];
    lastMotionCamera?: string;
    lastMotionMs?: number;
    windowStartMs: number;
    bucketMs: number;
    buckets: number;
    recordings: BackgroundStatsSeries[];
    events: BackgroundStatsSeries[];
    cameras?: BackgroundCameraInfo[];
}

export class Status {

    // Global status
    backgroundMode: boolean;
    backgroundStats?: BackgroundStats;
    batteryLevel: number; // 0-100
    batteryStatus: BatteryStatus;
    streamProfile: StatusStreamProfile;
    powerSafeMode: boolean;
    notifications: boolean;
    cpuFrequencyMhz: number;
    cpuUsagePercents: number;
    liveConnections: number;
    networkInBps: number; // bytes per second
    networkOutBps: number; // bytes per second
    processes: StatusProcess[]; // names and memory used of processes running
    threadsRunnableUsed?: number;
    threadsUsed?: number;
    uptime: number; // msec
    rootAvailable: boolean;
    memoryUsed: number; // bytes, RAM
    memoryAvailable: number; // bytes, RAM
    spaceAvailable: number; // bytes, local storage available
    motionCameras: string[]; // names of cameras which current motion detected

    // Camera status
    motion: boolean;
    recordingWeb?: boolean; // started via /api/v1/start_recording, not set by old servers
    recording?: boolean;    // any recording at the moment (app, web, on motion)
    battery_level?: number;    // 0-100, battery powered cameras only
    battery_charging?: boolean;

}
