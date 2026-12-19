import { EventRecord } from './models'

export default class Utils {

    /**
     * Height available from the top of the element to the bottom of the viewport,
     * minus the body bottom padding (bottom navigation bar on compact screens).
     * Lets live views fill the screen without making the page scroll.
     */
    static getHeightToViewportBottom(element: HTMLElement, minHeight = 150): number {
        const top = element.getBoundingClientRect().top + window.scrollY;
        const bottomInset = parseFloat(getComputedStyle(document.body).paddingBottom) || 0;
        return Math.max(minHeight, Math.floor(window.innerHeight - top - bottomInset));
    }

    static hasCapability(capability: number, capabilitiesMask: number): boolean  {
        return (capabilitiesMask & capability) != 0;
    }

    static humanReadableByteCount(bytes: number): string {
        if (!bytes || bytes <= 0) return '0 B';
        const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 4);
        return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + ['B', 'kB', 'MB', 'GB', 'TB'][i];
    }

    static humanReadableTime(msec: number): string {
        const minCount = Math.floor(msec / (60 * 1000));
        const hourCount = Math.floor(minCount / 60);
        const dayCount = Math.floor(hourCount / 24);
        if (dayCount > 0) {
            return dayCount + " day " + (hourCount % 24) + " hour";
        } else if (hourCount > 0) {
            return hourCount + " hour " + (minCount % 60) + " min";
        } else {
            return minCount + " min";
        }
    }

    /** E.g. "1 hour 5 min 3 sec", "9 min 59 sec", "10 min", "45 sec" */
    static humanReadableDuration(msec: number): string {
        const total = Math.round(msec / 1000);
        const hour = Math.floor(total / 3600);
        const min = Math.floor(total / 60) % 60;
        const sec = total % 60;
        const parts: string[] = [];
        if (hour > 0) parts.push(hour + ' hour');
        if (min > 0) parts.push(min + ' min');
        if (sec > 0 || parts.length === 0) parts.push(sec + ' sec');
        return parts.join(' ');
    }

    static getEventColor(event: Pick<EventRecord, 'motion'>): string {
      if (event.motion === undefined)
          return null;
      switch (event.motion) {
          case 'audio':   return '#ae5a41';
          case 'person':  return '#74559e';
          case 'vehicle': return '#1b85b8';
          case 'face':    return '#827717';
          case 'pet':     return '#784646';
          case 'motion':
          default:        return '#5a5255'
        }
    }

    static isPrivateIpAddress(ip: string): boolean {
        if (ip == null)
            return false;
        const parts = ip.split('.');
        return parts.length == 4 &&
            (parts[0] === '10' ||
            (parts[0] === '172' && (parseInt(parts[1], 10) >= 16 && parseInt(parts[1], 10) <= 31)) ||
            (parts[0] === '192' && parts[1] === '168'));
    }

    static isBrowserFirefox(): boolean {
        const ua = window.navigator.userAgent;
        console.log(`UA: ` + ua);
        var chrome = ua.indexOf('Firefox');
        return chrome > 0;
    }

    static isBrowserChrome(): boolean {
        const ua = window.navigator.userAgent;
        const chrome = ua.indexOf('Chrome');
        return chrome > 0;
    }

    static isBrowserIE(): boolean {
        const ua = window.navigator.userAgent;

      // Test values; Uncomment to check result …

      // IE 10
      // ua = 'Mozilla/5.0 (compatible; MSIE 10.0; Windows NT 6.2; Trident/6.0)';

      // IE 11
      // ua = 'Mozilla/5.0 (Windows NT 6.3; Trident/7.0; rv:11.0) like Gecko';

      // IE 12 / Spartan
      // ua = 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/39.0.2171.71 Safari/537.36 Edge/12.0';

      // Edge (IE 12+)
      // ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/46.0.2486.0 Safari/537.36 Edge/13.10586';

        var msie = ua.indexOf('MSIE ');
        if (msie > 0) {
            return true;
        }

        var trident = ua.indexOf('Trident/');
        if (trident > 0) {
            return true;
        }

        var edge = ua.indexOf('Edge/');
        if (edge > 0) {
            return true;
        }

        // other browser
        return false;
    }

    static startFullScreen(element) {
      if (element.requestFullscreen) {
        element.requestFullscreen();
      } else if (element.mozRequestFullScreen) {
        element.mozRequestFullScreen();
      } else if (element.webkitRequestFullscreen) {
        element.webkitRequestFullscreen();
      } else if (element.msRequestFullscreen) {
        element.msRequestFullscreen();
      }
    }

    static cancelFullScreen() {
      const doc = document as any;
      if (doc.exitFullscreen) {
        doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      }
    }

    static isFullScreenSupported(element): boolean {
      return !!(element.requestFullscreen || element.webkitRequestFullscreen);
    }

    static getFullScreenElement(): Element | null {
      const doc = document as any;
      return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
    }

    static toggleFullScreen(element) {
      const isInFullScreen = (document.fullscreenElement && document.fullscreenElement !== null);
      if (!isInFullScreen) {
        Utils.startFullScreen(element);
      } else {
        Utils.cancelFullScreen();
      }
    }
}
