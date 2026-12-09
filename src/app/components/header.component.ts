import { Component, ChangeDetectionStrategy, ChangeDetectorRef, ElementRef, OnInit, afterNextRender, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatRipple } from '@angular/material/core';
import { MatTooltip } from '@angular/material/tooltip';
import { CamListService, LoginService, LogoutService } from '../services';
import { CameraSettings } from '../models';
import StorageUtils from '../utils-storage';

interface NavItem {
    index: number;
    label: string;
    link: string;
    icon: string;
    // SVG path (24x24 viewBox) used instead of Font Awesome icon
    svgPath?: string;
    adminOnly?: boolean;
}

interface TagItem {
    tag: string | null; // null - all cameras
    label: string;
    count: number;
    cameraId: number; // first enabled camera of the tag
    color: string;
}

// Tag icons of tinyCam Monitor app drawer: all cameras (ic_apps_white_24dp, 3x3) and tag (ic_view_grid_white_24dp, 2x2)
const ALL_CAMERAS_ICON_PATH = 'M16,20H20V16H16M16,14H20V10H16M10,8H14V4H10M16,8H20V4H16M10,14H14V10H10M4,14H8V10H4M4,20H8V16H4M10,20H14V16H10M4,8H8V4H4V8Z';
const TAG_ICON_PATH = 'M3,11H11V3H3M3,21H11V13H3M13,21H21V13H13M13,3V11H21V3';

// Tag colors of app drawer (UIUtils.getTagColor), index 0 is all cameras
const TAG_COLORS = ['#5a5255', '#ae5a41', '#74559e', '#1b85b8', '#827717', '#784646', '#10796B', '#9e559d', '#721F9E', '#465c78'];

// Each page has its own rail. Tags and scroll position are kept between pages,
// so the rail does not jump on navigation.
let lastTagItems: TagItem[] = [];
let lastScrollTop = 0;

// Material "menu" and "menu_open" icons of rail expand/collapse button
const MENU_ICON_PATH = 'M3,6H21V8H3V6M3,11H21V13H3V11M3,16H21V18H3V16Z';
const MENU_OPEN_ICON_PATH = 'M3,18h13v-2H3v2zm0-5h10v-2H3v2zm0-7v2h13V6H3zm18 9.59L17.42 12 21 8.41 19.59 7l-5 5 5 5L21 15.59z';

// Same icon as Events in tinyCam Monitor Android app drawer (ic_events_white_24dp, Material "video_library")
const EVENTS_ICON_PATH = 'M4,6H2v14c0,1.1 0.9,2 2,2h14v-2H4V6zM20,2H8c-1.1,0 -2,0.9 -2,2v12c0,1.1 0.9,2 2,2h12c1.1,0 2,-0.9 2,-2V4c0,-1.1 -0.9,-2 -2,-2zM12,14.5v-9l6,4.5 -6,4.5z';

/**
 * Material 3 navigation rail (https://m3.material.io/components/navigation-rail).
 * Fixed to the left edge. Collapsed rail has labels below icons, expanded one
 * (menu button) has labels next to icons. On compact screens (< 600px) it turns
 * into a bottom navigation bar. The page body is offset in styles.scss via `body:has(.nav-rail)`.
 */
@Component({
    selector: 'header',
    host: {
        'class': 'nav-rail',
        'role': 'navigation',
        'aria-label': 'Main',
        '[class.expanded]': 'expanded()',
        '[class.animated]': 'animated()',
    },
    styles: [`
    :host {
      position: fixed;
      z-index: 100;
      top: 0;
      left: 0;
      bottom: 0;
      width: 80px;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 16px 0 16px;
      background: var(--mat-sys-surface);
      border-right: 1px solid var(--mat-sys-outline);
    }
    /* Width is animated on expand/collapse only, not when a page opens */
    :host(.animated) {
      transition: width 200ms;
    }

    .top {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      margin-bottom: 20px;
    }

    .logo {
      display: block;
      width: 48px;
      height: 48px;
    }

    .menu-button {
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: none;
      cursor: pointer;
      color: var(--mat-sys-on-surface-variant);
    }
    .menu-button svg {
      width: 24px;
      height: 24px;
    }
    .menu-button::before {
      content: '';
      position: absolute;
      inset: 0;
      background: currentColor;
      opacity: 0;
      transition: opacity 150ms;
    }
    .menu-button:hover::before { opacity: var(--mat-sys-hover-state-layer-opacity, .08); }
    .menu-button:focus-visible {
      outline: 2px solid var(--mat-sys-primary);
      outline-offset: -2px;
    }

    .items {
      display: flex;
      flex-direction: column;
      gap: 12px;
      flex: 1;
      min-height: 0;
      margin-bottom: 12px;
      /* Many tags: items are scrolled */
      overflow-y: auto;
      overflow-x: hidden;
      scrollbar-width: none;
    }

    /* Between tags and other items */
    .divider {
      flex-shrink: 0;
      align-self: center;
      width: 56px;
      height: 1px;
      background: var(--mat-sys-outline);
    }

    .label {
      max-width: 72px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* Number of cameras of the tag, as in app drawer */
    .badge {
      position: absolute;
      top: -2px;
      right: 4px;
      min-width: 16px;
      height: 16px;
      padding: 0 4px;
      box-sizing: border-box;
      border-radius: 8px;
      color: #ffffff;
      font: var(--mat-sys-label-small);
      font-size: 10px;
      line-height: 16px;
      text-align: center;
    }
    .indicator-wrap {
      position: relative;
    }

    :host .item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      width: 80px;
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
      text-decoration: none;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-label-medium);
      -webkit-tap-highlight-color: transparent;
    }

    .indicator {
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 56px;
      height: 32px;
      border-radius: 16px;
      font-size: 18px;
      transition: background-color 200ms;
    }

    .svg-icon {
      position: relative;
      width: 20px;
      height: 20px;
    }

    /* State layer */
    .indicator::before {
      content: '';
      position: absolute;
      inset: 0;
      background: currentColor;
      opacity: 0;
      transition: opacity 150ms;
    }
    .item:hover .indicator::before { opacity: var(--mat-sys-hover-state-layer-opacity, .08); }
    .item:focus-visible { outline: none; }
    .item:focus-visible .indicator {
      outline: 2px solid var(--mat-sys-primary);
      outline-offset: 2px;
    }

    :host .item.active {
      color: var(--mat-sys-on-surface);
      cursor: default;
    }
    .item.active .indicator {
      background: color-mix(in srgb, var(--mat-sys-primary) 24%, transparent);
      color: var(--mat-sys-primary);
    }
    .item.active:hover .indicator::before { opacity: 0; }

    /* Expanded rail: labels next to icons, active indicator around icon and label */
    @media (min-width: 600px) {
      :host(.expanded) {
        width: 220px;
        align-items: stretch;
      }
      :host(.expanded) .top {
        flex-direction: row;
        align-items: center;
        gap: 12px;
        padding: 0 12px;
      }
      :host(.expanded) .logo {
        width: 40px;
        height: 40px;
        margin-left: 4px;
      }
      /* Collapse button at the right edge */
      :host(.expanded) .menu-button {
        margin-left: auto;
      }
      :host(.expanded) .items {
        gap: 4px;
      }
      :host(.expanded) .divider {
        align-self: stretch;
        width: auto;
        margin: 4px 28px;
      }
      :host(.expanded) .item {
        position: relative;
        overflow: hidden;
        flex-direction: row;
        gap: 4px;
        flex-shrink: 0;
        width: auto;
        height: 56px;
        margin: 0 12px;
        padding: 0 16px 0 0;
        box-sizing: border-box;
        border-radius: 28px;
        font: var(--mat-sys-label-large);
      }
      :host(.expanded) .item::before {
        content: '';
        position: absolute;
        inset: 0;
        background: currentColor;
        opacity: 0;
        transition: opacity 150ms;
      }
      :host(.expanded) .item:hover::before { opacity: var(--mat-sys-hover-state-layer-opacity, .08); }
      :host(.expanded) .item.active:hover::before { opacity: 0; }
      :host(.expanded) .indicator,
      :host(.expanded) .item.active .indicator {
        width: 48px;
        background: none;
      }
      :host(.expanded) .indicator::before {
        display: none;
      }
      :host(.expanded) .item.active {
        background: color-mix(in srgb, var(--mat-sys-primary) 24%, transparent);
      }
      /* Badge goes to the right edge, as in app drawer */
      :host(.expanded) .indicator-wrap {
        display: contents;
      }
      :host(.expanded) .badge {
        position: static;
        order: 1;
        flex-shrink: 0;
      }
      :host(.expanded) .label {
        flex: 1;
        max-width: none;
        text-align: left;
      }
      :host(.expanded) .item:focus-visible {
        outline: 2px solid var(--mat-sys-primary);
        outline-offset: -2px;
      }
      :host(.expanded) .item:focus-visible .indicator {
        outline: none;
      }
    }

    @media (max-width: 599px) {
      :host {
        top: auto;
        right: 0;
        width: auto;
        height: 80px;
        flex-direction: row;
        padding: 12px 0 16px;
        border-right: 0;
        border-top: 1px solid var(--mat-sys-outline);
        background: var(--mat-sys-surface-container);
      }
      .top {
        display: none;
      }
      .items {
        display: contents;
      }
      :host .item {
        width: auto;
        flex: 1;
      }
      /* Bottom bar has no space for tags, all cameras only */
      :host .item.tag,
      .divider {
        display: none;
      }
    }
  `],
    template: `
    <div class="top">
      <img class="logo" src="assets/img/applogo.png" alt="tinyCam Monitor">
      <button type="button" class="menu-button" (click)="toggleExpanded()"
         [attr.aria-label]="expanded() ? 'Collapse navigation' : 'Expand navigation'"
         [attr.aria-expanded]="expanded()">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="expanded() ? menuOpenIconPath : menuIconPath" fill="currentColor"/></svg>
      </button>
    </div>
    <div class="items" #itemList (scroll)="onItemsScroll()">
      @if (tagItems.length > 0) {
        <!-- Tags as in app drawer. Replace Live item. -->
        @for (item of tagItems; track item.tag; let first = $first) {
          <button type="button" class="item" [class.tag]="!first"
             [class.active]="isTagSelected(item)"
             [attr.aria-current]="isTagSelected(item) ? 'page' : null"
             [matTooltip]="item.label + ' (' + item.count + ')'" matTooltipPosition="right" [matTooltipDisabled]="expanded()" matTooltipTouchGestures="off"
             (click)="selectTag(item)">
            <span class="indicator-wrap">
              <span class="indicator" matRipple [matRippleDisabled]="isTagSelected(item)">
                <svg class="svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="first ? allCamerasIconPath : tagIconPath" fill="currentColor"/></svg>
              </span>
              <span class="badge" [style.background]="item.color">{{ item.count }}</span>
            </span>
            <span class="label">{{ item.label }}</span>
          </button>
        }
        <div class="divider" role="separator"></div>
      }
      @for (item of items; track item.link) {
        @if ((!item.adminOnly || isAdmin()) && !(item.index == 0 && tagItems.length > 0)) {
          <a class="item"
             [class.active]="selected() == item.index"
             [routerLink]="item.link"
             [attr.aria-current]="selected() == item.index ? 'page' : null">
            <span class="indicator" matRipple [matRippleDisabled]="selected() == item.index">
              @if (item.svgPath) {
                <svg class="svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="item.svgPath" fill="currentColor"/></svg>
              } @else {
                <i [class]="item.icon" aria-hidden="true"></i>
              }
            </span>
            <span class="label">{{ item.label }}</span>
          </a>
        }
      }
      <div class="divider" role="separator"></div>
      <button type="button" class="item" (click)="doLogout()">
        <span class="indicator" matRipple>
          <i class="fas fa-sign-out-alt" aria-hidden="true"></i>
        </span>
        <span class="label">Logout</span>
      </button>
    </div>
    `,
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [RouterLink, MatRipple, MatTooltip]
})

export class HeaderComponent implements OnInit {

    private readonly changeDetectorRef = inject(ChangeDetectorRef);
    private readonly camListService = inject(CamListService);

    readonly allCamerasIconPath = ALL_CAMERAS_ICON_PATH;
    readonly tagIconPath = TAG_ICON_PATH;
    readonly menuIconPath = MENU_ICON_PATH;
    readonly menuOpenIconPath = MENU_OPEN_ICON_PATH;

    // Labels next to icons. Remembered between pages and sessions.
    readonly expanded = signal(StorageUtils.getRailExpanded());
    readonly animated = signal(false);

    private readonly itemsEl = viewChild<ElementRef<HTMLElement>>('itemList');

    // "All cameras" and camera tags. Empty if there are no tags (Live item is shown then).
    tagItems: TagItem[] = lastTagItems;

    public readonly selected = input<number>(undefined);
    public readonly isAdmin = input<boolean>(undefined);

    readonly items: NavItem[] = [
        { index: 0, label: 'Live', link: '/live', icon: 'fas fa-square' },
        { index: 1, label: 'Events', link: '/events', icon: '', svgPath: EVENTS_ICON_PATH },
        { index: 2, label: 'Timeline', link: '/timeline', icon: 'fas fa-barcode' },
        { index: 3, label: 'Admin', link: '/admin', icon: 'fas fa-user', adminOnly: true },
    ];

    constructor(
        private router: Router,
        private loginService: LoginService,
        private logoutService: LogoutService) {
        afterNextRender(() => this.restoreScroll());
    }

    ngOnInit() {
        if (!this.loginService.login.succeeded) return;
        this.camListService.getCamList(this.loginService.server, this.loginService.login)
            .subscribe({
                next: (cameras) => {
                    this.updateTags(cameras);
                    this.changeDetectorRef.markForCheck();
                    // Height changes if tags changed
                    setTimeout(() => this.restoreScroll());
                },
                // Page shows the error itself
                error: () => {}
            });
    }

    private updateTags(cameras: CameraSettings[]) {
        const enabled = (cameras ?? []).filter(c => c.enabled);
        const tags = CameraSettings.getTags(enabled);
        // As in app: no tags for a single camera or cameras without tags
        if (enabled.length < 2 || tags.length == 0) {
            this.tagItems = [];
            lastTagItems = [];
            return;
        }
        this.tagItems = [
            { tag: null, label: 'All cameras', count: enabled.length, cameraId: enabled[0].id, color: TAG_COLORS[0] },
            ...tags.map((t, i) => ({
                tag: t.name, label: t.name, count: t.count,
                cameraId: enabled.find(c => c.tags?.includes(t.name)).id,
                color: TAG_COLORS[Math.min(i + 1, TAG_COLORS.length - 1)]
            })),
        ];
        lastTagItems = this.tagItems;
        // Selected tag was removed
        const selected = StorageUtils.getLiveTag();
        if (selected != null && !tags.some(t => t.name == selected))
            StorageUtils.setLiveTag(null);
    }

    isTagSelected(item: TagItem): boolean {
        return this.selected() == 0 && item.tag == StorageUtils.getLiveTag();
    }

    // Shows cameras of the tag in multiple cameras layout, as in app.
    // Tag with a single camera is shown in single camera layout.
    selectTag(item: TagItem) {
        StorageUtils.setLiveTag(item.tag);
        if (item.tag != null && item.count == 1) {
            StorageUtils.setLastCameraSelected(item.cameraId);
            this.router.navigate(['/live'], { queryParams: { tag: item.tag } });
        } else {
            this.router.navigate(['/livem'], { queryParams: { tag: item.tag ?? '' } });
        }
    }

    onItemsScroll() {
        lastScrollTop = this.itemsEl()?.nativeElement.scrollTop ?? 0;
    }

    private restoreScroll() {
        const el = this.itemsEl()?.nativeElement;
        if (el && el.scrollTop != lastScrollTop)
            el.scrollTop = lastScrollTop;
    }

    toggleExpanded() {
        this.animated.set(true);
        this.expanded.update(e => !e);
        StorageUtils.setRailExpanded(this.expanded());
        // Pages lay out views on window resize
        setTimeout(() => window.dispatchEvent(new Event('resize')), 250);
    }

    doLogout() {
        console.log('Logout');
        this.logoutService.getLogout(this.loginService.server, this.loginService.login.token);
        StorageUtils.cleanStorage(this.loginService);
        lastTagItems = [];
        lastScrollTop = 0;
        this.router.navigate(['/login']);
    }

}
