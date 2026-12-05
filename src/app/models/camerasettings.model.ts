//{"data":[{"name":"Front yard","enabled":true,"id":182399567}]}

export enum PtzCapability {
    MoveRel     = 0x1 << 1,
    GotoPresets = 0x1 << 4,
    LedOn       = 0x1 << 15,
    LedOff      = 0x1 << 16,
    LedAuto     = 0x1 << 17,
};

export class CameraSettings {

    enabled: boolean;
    id: number;
    name: string;
    ptzCapabilities: number;
    audioListening: boolean;
    cloudAccess: boolean;
    tags?: string[]; // camera tags, not sent by old servers

    // Tags of enabled cameras in order of appearance with number of cameras (as in app drawer)
    static getTags(cameras: CameraSettings[]): { name: string, count: number }[] {
        const tags = new Map<string, number>();
        for (const camera of cameras ?? []) {
            if (!camera.enabled) continue;
            for (const tag of camera.tags ?? [])
                tags.set(tag, (tags.get(tag) ?? 0) + 1);
        }
        return Array.from(tags, ([name, count]) => ({ name, count }));
    }

    // Cameras of the tag. All cameras if tag is null or there are no cameras with the tag.
    static filterByTag(cameras: CameraSettings[], tag: string | null): CameraSettings[] {
        if (tag == null || cameras == null) return cameras;
        const filtered = cameras.filter(c => c.tags?.includes(tag));
        return filtered.length > 0 ? filtered : cameras;
    }

    static getName(cameraSettings: CameraSettings): string {
        var text = cameraSettings.name;
        if (text == null)
            text = "";
        if (!cameraSettings.enabled)
            text += " (Disabled)";
        return text;
    }

    public toString = () : string => {
        return `CameraSettings (name: ${this.name}, id: ${this.id}, enabled: ${this.enabled})`;
    }
}
