import { Login } from './models';
import { LoginService } from './services';

// Pages remembered to be opened again on start and after login
const REMEMBERED_PAGES = ['live', 'livem', 'events', 'timeline', 'admin'];

export default class StorageUtils {

    static loadStorage(loginService: LoginService) {
        // console.log('loadStorage()');
        var login = JSON.parse(localStorage.getItem('login'));
        if (login != null && login.user != null) {
            console.log('Restoring login...');
            loginService.login.username = login.user;
            if (login.token)
                loginService.login.token = login.token;
            if (login.access)
                loginService.login.access = login.access;
            loginService.login.succeeded = true; //???
        }
        var server = JSON.parse(localStorage.getItem('server'));
        if (server != null && server.url != null) {
            console.log('Restoring server...');
            loginService.server.url = server.url;
        }
    }

    static saveStorage(loginService: LoginService) {
        // Save credentials to database
        localStorage.setItem(
            'login',
            JSON.stringify({
                user: loginService.login.username,
                token: loginService.login.token,
                access: loginService.login.access
            }));
        // Save server to database
        localStorage.setItem(
            'server',
            JSON.stringify({
                url: loginService.server.url
            }));
    }

    static cleanStorage(loginService: LoginService) {
        localStorage.setItem(
            'login',
            JSON.stringify({
              user: loginService.login.username
            }))
          localStorage.removeItem('lastCameraSelected');
          localStorage.removeItem('lastTypeSelected');
          localStorage.removeItem('lastTagSelected');
      }


    static getLastCameraSelected(): number {
        // console.log('getLastCameraSelected()');
        var camId = localStorage.getItem('lastCameraSelected');
        if (camId != null && !isNaN(Number(camId))) {
            console.log('Last selected camera: ' + camId);
            return Number(camId);   
        }
        return -1;
    }

    // Camera selected later replaces tag selected on events and timeline pages
    static setLastCameraSelected(camId: number) {
        localStorage.setItem('lastCameraSelected', camId.toString());
        StorageUtils.setLastTagSelected(null);
    }

    // Last selected tag on events and timeline pages. null - camera or All cameras selected.
    static getLastTagSelected(): string | null {
        try {
            return localStorage.getItem('lastTagSelected');
        } catch {
            return null;
        }
    }

    static setLastTagSelected(tag: string | null) {
        try {
            if (tag == null) localStorage.removeItem('lastTagSelected');
            else localStorage.setItem('lastTagSelected', tag);
        } catch {
            // Tag still works for the current page when storage is unavailable.
        }
    }

    // Last selected recordings type on events and timeline pages: 'local' or 'smb'
    static getLastTypeSelected(): string {
        try {
            return localStorage.getItem('lastTypeSelected') === 'smb' ? 'smb' : 'local';
        } catch {
            return 'local';
        }
    }

    static setLastTypeSelected(type: string) {
        if (type !== 'local' && type !== 'smb') return;
        try {
            localStorage.setItem('lastTypeSelected', type);
        } catch {
            // Type still works for the current page when storage is unavailable.
        }
    }

    // Live view uses MJPEG instead of MP4
    static getUseMjpegLiveView(): boolean {
        try {
            return localStorage.getItem('useMjpegLiveView') === 'true';
        } catch {
            return false;
        }
    }

    static setUseMjpegLiveView(useMjpeg: boolean) {
        try {
            localStorage.setItem('useMjpegLiveView', useMjpeg ? 'true' : 'false');
        } catch {
            // Setting still works for the current page when storage is unavailable.
        }
    }

    // Last opened page (live, livem, events, timeline, admin), opened again after login
    static getLastPage(): string | null {
        try {
            return localStorage.getItem('lastPage');
        } catch {
            return null;
        }
    }

    static setLastPage(page: string) {
        if (!REMEMBERED_PAGES.includes(page)) return;
        try {
            localStorage.setItem('lastPage', page);
        } catch {
            // Login opens the default page when storage is unavailable.
        }
    }

    // Last opened page if still allowed, admin page is for admins only
    static getStartPage(loginService: LoginService): string {
        if (!loginService.login.succeeded)
            StorageUtils.loadStorage(loginService);
        const page = StorageUtils.getLastPage();
        if (page == null || !REMEMBERED_PAGES.includes(page) ||
            (page === 'admin' && !loginService.login.isAdmin()))
            return 'livem';
        return page;
    }

    // Tag selected in navigation rail. Live views show cameras of the tag. null - all cameras.
    static getLiveTag(): string | null {
        try {
            return localStorage.getItem('liveTag');
        } catch {
            return null;
        }
    }

    static setLiveTag(tag: string | null) {
        try {
            if (tag == null) localStorage.removeItem('liveTag');
            else localStorage.setItem('liveTag', tag);
        } catch {
            // Tag still works for the current page when storage is unavailable.
        }
    }

    // Navigation rail is expanded (labels next to icons), expanded by default
    static getRailExpanded(): boolean {
        try {
            return localStorage.getItem('railExpanded') !== 'false';
        } catch {
            return true;
        }
    }

    static setRailExpanded(expanded: boolean) {
        try {
            localStorage.setItem('railExpanded', expanded ? 'true' : 'false');
        } catch {
            // Rail state still works for the current page when storage is unavailable.
        }
    }

    // Sound of recordings on timeline, on by default
    static getTimelineSound(): boolean {
        try {
            return localStorage.getItem('timelineSound') !== 'false';
        } catch {
            return true;
        }
    }

    static setTimelineSound(on: boolean) {
        try {
            localStorage.setItem('timelineSound', on ? 'true' : 'false');
        } catch {
            // Sound state still works for the current page when storage is unavailable.
        }
    }

    // Multiple cameras layout id (see live-layouts.ts), saved independently for All cameras and each tag.
    static getLiveLayout(tag: string | null = null): string | null {
        try {
            return localStorage.getItem(tag != null ? 'liveLayout:' + tag : 'liveLayout');
        } catch {
            return null;
        }
    }

    static setLiveLayout(layoutId: string, tag: string | null = null) {
        try {
            localStorage.setItem(tag != null ? 'liveLayout:' + tag : 'liveLayout', layoutId);
        } catch {
            // Layout still works for the current page when storage is unavailable.
        }
    }

}
