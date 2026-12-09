import { Component, ElementRef, ChangeDetectionStrategy, viewChild, signal, computed, afterEveryRender } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { CamListSelectionComponent } from './cam-list-selection.component';
import { CamListService, GenericService, LoginService, StatusService, WindowRefService } from '../services';
import { PtzCapability, CameraSettings, Status } from '../models'
import { LiveInfoDialogComponent } from './live-info-dialog.component';
import { LiveSetPresetDialogComponent } from './live-set-preset-dialog.component';
import { LiveShareRtspDialogComponent } from './live-share-rtsp-dialog.component';
import { Router, Params, ActivatedRoute, RouterLink } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { HttpErrorResponse } from '@angular/common/http';
import Utils from '../utils';
import StorageUtils from '../utils-storage';
import * as nipplejs from 'nipplejs';
import { Observable } from 'rxjs';
import { MatCard } from '@angular/material/card';
import { MatFormField } from '@angular/material/input';
import { MatSelect, MatOption } from '@angular/material/select';
import { MatTooltip } from '@angular/material/tooltip';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatMenuTrigger, MatMenu, MatMenuItem } from '@angular/material/menu';
import { LiveComponent } from './live.component';

@Component({
    selector: 'live-cam-list',
    host: {
        '(document:keydown)': 'handleKeyDown($event)',
        '(document:keyup)': 'handleKeyUp($event)',
        '(window:resize)': 'updateLiveHeight()',
        '(document:fullscreenchange)': 'onFullScreenChange()',
        '(document:webkitfullscreenchange)': 'onFullScreenChange()'
    },
    styles: [`
    .full-width {
      width: 100%;
    }
    .live-button {
        background-color: #212121;
        border: none;
        color: white;
        padding: 4px 4px;
        text-align: center;
        text-decoration: none;
        margin: 2px 2px;
        font-size: 18px;
    }
    .joystick-icon {
        width: 22px;
        height: 22px;
        vertical-align: middle;
    }
    .rec-icon {
        width: 20px;
        height: 20px;
        vertical-align: middle;
    }
    /* Colors of tinyCam Monitor app buttons: btn_record_on (btn_action_red)
       and btn_audio_receive_on (red theme accent, material_red_400) */
    .rec-button.rec-on:not([disabled]) {
        background-color: #FF0000C8; /* Android #C8FF0000 (ARGB) */
        color: #ffffff;
    }
    .audio-button.audio-on:not([disabled]) {
        background-color: #EF5350;
        color: #ffffff;
    }
    .live-button:hover {
        background-color: #424242;
        box-shadow: 0 0 2px rgba(0,0,0,.12), 0 2px 2px rgba(0,0,0,.2);
    }
    /* Toolbar, same height in live and livem */
    .live-container {
        margin-top: 10px;
        margin-left: 10px;
        margin-right: 10px;
        margin-bottom: 2px;
        min-height: 56px;
        display: flex;
        flex-wrap: nowrap;
        align-items: center;
        justify-content: space-between;
        overflow-x: auto;
        overflow-y: hidden;
        scrollbar-width: none;
     }
    .live-right {
         flex: none;
         margin-left: auto;
         display: flex;
         align-items: center;
         white-space: nowrap;
         text-align: center;
    }
    /* Shrinks before the toolbar scrolls horizontally */
    .live-left {
        flex: 1 1 210px;
        max-width: 390px;
    }
    .live-view {
        position: relative;
        background-color: var(--app-video-background);
        overflow: auto;
    }
    /* Full screen fallback if Fullscreen API is not supported (iPhone) */
    .live-view.pseudo-full-screen {
        position: fixed;
        inset: 0;
        z-index: 1000;
    }
    /* Up to twice the default mat-form-field width (180px) */
    .camera-select {
        width: 100%;
        min-width: 160px;
    }
  `],
    template: `
    <div>
      @if (errorMessage != null) {
        <mat-card class="app-text-center app-card-warning" style="margin-bottom: 30px; padding: 10px">
          {{this.errorMessage}}
        </mat-card>
      }
      @if (cameras) {
        <div>
          @if (cameras.length > 0) {
            <div>
              <div class="live-container">
                @if (cameras.length > 1) {
                  <div class="live-left">
                    <div style="margin:0px 15px;">
                      <mat-form-field color="accent" class="camera-select" subscriptSizing="dynamic">
                        <mat-select [(value)]="cameraSelected" (selectionChange)="onSelected($event.value)" placeholder="Camera view">
                          @for (camera of cameras; track camera) {
                            <mat-option [value]="camera">
                              {{getCameraName(camera)}}
                            </mat-option>
                          }
                        </mat-select>
                      </mat-form-field>
                    </div>
                  </div>
                }
                <div class="live-right">
                  @if (status.motion !== undefined) {
                    <span style="padding: 10px; margin-right:10px">
                      @if (status.motion) {
                        <span matTooltip="Motion detected"><i class="fas fa-walking fa-lg faa-tada faa-slow animated" style="color:red"></i></span>
                      } @else {
                        <span matTooltip="No motion detected"><i class="fas fa-male fa-lg"></i></span>
                      }
                    </span>
                  }
                  @if (isRecordingSupported()) {
                    <span style="margin-right:10px">
                      <!-- Recording works while camera is streamed by web server, not saved on app restart -->
                      <!-- Same icons as recording button in tinyCam Monitor app (btn_record_on/off) -->
                      @if (status.recordingWeb) {
                        <button mat-flat-button class="live-button rec-button rec-on" [disabled]="recRequestRunning" (click)="startStopRecording()" matTooltip="Stop recording">
                          <svg class="rec-icon" viewBox="0 0 256 256" aria-hidden="true"><path [attr.d]="REC_ON_ICON_PATH" fill="currentColor"/></svg>
                        </button>
                      } @else {
                        <button mat-raised-button class="live-button rec-button" [disabled]="recRequestRunning" (click)="startStopRecording()" matTooltip="Start recording while live view is opened">
                          <svg class="rec-icon" viewBox="0 0 256 256" aria-hidden="true"><path [attr.d]="REC_OFF_ICON_PATH" fill="currentColor"/></svg>
                        </button>
                      }
                    </span>
                  }
                  @if (isAudioListeningSupported()) {
                    <span style="margin-right:10px">
                      <!-- Audio is played by live view (MP4 audio track or WAV for MJPEG) -->
                      @if (audioShown) {
                        <button mat-flat-button class="live-button audio-button audio-on" (click)="showHideAudio()" matTooltip="Stop audio"><svg class="rec-icon" viewBox="0 0 256 256" aria-hidden="true"><path [attr.d]="AUDIO_ON_ICON_PATH" fill="currentColor"/></svg></button>
                      } @else {
                        <button mat-raised-button class="live-button" (click)="showHideAudio()" matTooltip="Play audio"><svg class="rec-icon" viewBox="0 0 256 256" aria-hidden="true"><path [attr.d]="AUDIO_OFF_ICON_PATH" fill="currentColor"/></svg></button>
                      }
                    </span>
                  }
                  <span style="margin-right:10px;">
                    @if (nippleShown) {
                      <span>
                        <button mat-flat-button class="live-button" (click)="showHideJoystick()" matTooltip="Hide joystick"><svg class="joystick-icon" viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="JOYSTICK_ICON_PATH" fill="currentColor"/></svg></button>
                      </span>
                    } @else {
                      <button mat-raised-button class="live-button" [disabled]="!isPtzPanTiltSupported()" (click)="showHideJoystick()" matTooltip="Show joystick"><svg class="joystick-icon" viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="JOYSTICK_ICON_PATH" fill="currentColor"/></svg></button>
                    }
                  </span>
                  <button mat-raised-button class="live-button" [disabled]="!isPtzPresetsSupported()" [matMenuTriggerFor]="presetsMenu" matTooltip="Presets">
                    <i class="fas fa-map-marker-alt"></i>
                  </button>
                  <mat-menu #presetsMenu="matMenu">
                    @for (p of presets; track p) {
                      <button mat-menu-item (click)="gotoPreset(p)">
                        <i class="fas fa-map-marker-alt"></i> &nbsp;
                        <span>Preset {{p}}</span>
                      </button>
                    }
                  </mat-menu>
                  <button mat-icon-button [matMenuTriggerFor]="menu" style="margin-left:12px;"><i class="fas fa-ellipsis-v fa-lg" style="color:var(--app-text);"></i></button>
                  <mat-menu #menu="matMenu">
                    <button mat-menu-item (click)="sendCameraMotionEvent()">
                      <i class="fas fa-walking fa-lg"></i> &nbsp;
                      <span>Trigger motion event</span>
                    </button>
                    <button mat-menu-item [matMenuTriggerFor]="led">
                      <i class="far fa-lightbulb fa-lg"></i> &nbsp;
                      <span>LED</span>
                    </button>
                    <mat-menu #led="matMenu">
                      <button mat-menu-item (click)="ledOn()" [disabled]="!isLedOnSupported()" >
                        <i class="far fa-lightbulb fa-lg"></i> &nbsp;
                        <span>LED On</span>
                      </button>
                      <button mat-menu-item (click)="ledOff()" [disabled]="!isLedOffSupported()">
                        <i class="far fa-lightbulb fa-lg"></i> &nbsp;
                        <span>LED Off</span>
                      </button>
                      <button mat-menu-item (click)="ledAuto()" [disabled]="!isLedAutoSupported()">
                        <i class="far fa-lightbulb fa-lg"></i> &nbsp;
                        <span>LED Auto</span>
                      </button>
                    </mat-menu>
                    <button mat-menu-item (click)="openSetPresetDialog()">
                      <i class="fas fa-map-marker-alt"></i> &nbsp;
                      <span>Save preset</span>
                    </button>
                    <button mat-menu-item (click)="shareRtspLiveStream()">
                      <i class="fas fa-link"></i> &nbsp;
                      <span>Share livestream</span>
                    </button>
                    <button mat-menu-item (click)="openInfoDialog()">
                      <i class="fas fa-info fa-lg"></i> &nbsp;
                      <span>Info</span>
                    </button>
                  </mat-menu>
                  <!-- Single camera (e.g. tag with 1 camera) has no multiple cameras layout -->
                  @if (cameras.length > 1) {
                    <button mat-raised-button class="live-button" style="margin-left:20px;" matTooltip="Multiple cameras layout" (click)="showMultipleScreen()">
                      <i class="fas fa-th-large"></i>
                    </button>
                  }
                  <!-- <button mat-raised-button class="live-button" (click)="toggleFullScreen()" style="margin-left:20px;" matTooltip="Full screen">
                  <i class="fas fa-expand-alt"></i>
                </button> -->
              </div>
            </div>
            <div #live class="live-view view-corner-host" [class.pseudo-full-screen]="pseudoFullScreen()"
              [class.controls-visible]="isFullScreen() && controlsVisible()" [style.height.px]="getLiveHeight()"
              (mousemove)="showControls()" animate.enter="app-fade-in">
              <live [cameraId]="cameraSelected.id" [cameraName]="cameraSelected.name" [audio]="audioShown" [viewHeightPx]="getLiveHeight()" [showStatus]="true" [batteryLevel]="status.battery_level" [batteryCharging]="status.battery_charging ?? false" (dblclick)="liveDoubleClick()" (click)="liveSingleClick()"></live>
              <button type="button" class="view-corner-button" [attr.aria-label]="isFullScreen() ? 'Exit full screen' : 'Full screen'"
                [matTooltip]="isFullScreen() ? '' : 'Full screen'" (click)="toggleFullScreen()" (dblclick)="$event.stopPropagation()">
                @if (isFullScreen()) {
                  <span><i class="fas fa-compress"></i></span>
                } @else {
                  <span><i class="fas fa-expand"></i></span>
                }
              </button>
            </div>
          </div>
        } @else {
          <mat-card>No cameras added. Please add cameras via <a routerLink="/account">Account</a> tab or via <a href="https://tinycammonitor.com/">tinyCam Monitor</a> Android app.</mat-card>
        }
      </div>
    } @else {
      <mat-card style="padding: 10px">Loading cameras list...</mat-card>
    }
    
    </div>
    @if (isPtzPanTiltSupported()) {
      <div #joystick style="position: absolute; right: 150px; bottom: 100px;" ></div>
    }
    `,
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatCard, MatFormField, MatSelect, MatOption, MatTooltip, MatButton, MatIconButton, MatMenuTrigger, MatMenu, MatMenuItem, LiveComponent, RouterLink]
})

export class LiveCamListComponent extends CamListSelectionComponent {

    readonly liveEl = viewChild<ElementRef>('live');
    readonly joystickEl = viewChild<ElementRef>('joystick');

    windowInnerHeight = this.windowRef.nativeWindow.innerHeight;
    // Live view height: from its top to the bottom of the viewport
    readonly liveHeight = signal(this.windowRef.nativeWindow.innerHeight);
    // Live view shown full screen via Fullscreen API or CSS fallback (pseudoFullScreen)
    private readonly apiFullScreen = signal(false);
    readonly pseudoFullScreen = signal(false);
    readonly isFullScreen = computed(() => this.apiFullScreen() || this.pseudoFullScreen());
    // Full screen button is shown after mouse move and hidden after CONTROLS_HIDE_MSEC
    readonly controlsVisible = signal(false);
    private controlsTimer = null;
    private static readonly CONTROLS_HIDE_MSEC = 2500;
    private timerSubscription;
    private nipple = null;
    nippleShown = false;
    audioShown = false;
    status: Status = new Status();
    private timerClick;

    REQUEST_PTZ = '/axis-cgi/com/ptz.cgi';
    REQUEST_LED = '/axis-cgi/io/lightcontrol.cgi';

    PARAM_CONT_MOVE   = "continuouspantiltmove";
    PARAM_CONT_ZOOM   = "continuouszoommove";
    PARAM_CONT_FOCUS  = "continuousfocusmove";
    PARAM_CONT_IRIS   = "continuousirismove";
    PARAM_GOTO_PRESET = "gotoserverpresetno";
    PARAM_SET_PRESET  = "setserverpresetno";
    PARAM_ACTION      = "action";

    constructor(
        private dialog: MatDialog,
        private snackBar: MatSnackBar,
        protected router: Router,
        private activatedRoute: ActivatedRoute,
        protected loginService: LoginService,
        private genericService: GenericService,
        private statusService: StatusService,
        protected camListService: CamListService,
        private windowRef: WindowRefService) {
            super(router, loginService, camListService);
            // Toolbar height may change after any render (camera list loaded, buttons shown)
            afterEveryRender({ read: () => this.updateLiveHeight() });
    }

    updateLiveHeight() {
        const el = this.liveEl()?.nativeElement;
        if (!el)
            return;
        if (this.isFullScreen())
            this.liveHeight.set(this.windowRef.nativeWindow.innerHeight);
        else
            this.liveHeight.set(Utils.getHeightToViewportBottom(el));
    }

    toggleFullScreen() {
        const el = this.liveEl()?.nativeElement;
        if (!el)
            return;
        if (this.isFullScreen()) {
            if (this.pseudoFullScreen())
                this.pseudoFullScreen.set(false);
            else
                Utils.cancelFullScreen();
        } else if (Utils.isFullScreenSupported(el)) {
            Utils.startFullScreen(el);
        } else {
            this.pseudoFullScreen.set(true);
        }
        this.updateLiveHeight();
    }

    onFullScreenChange() {
        const el = this.liveEl()?.nativeElement;
        this.apiFullScreen.set(el != null && Utils.getFullScreenElement() === el);
        this.updateLiveHeight();
    }

    showControls() {
        this.controlsVisible.set(true);
        if (this.controlsTimer)
            clearTimeout(this.controlsTimer);
        this.controlsTimer = setTimeout(() => this.controlsVisible.set(false), LiveCamListComponent.CONTROLS_HIDE_MSEC);
    }

    liveSingleClick() {
        if (this.timerClick)
            clearTimeout(this.timerClick);
        this.timerClick = setTimeout(() => {
            this.showHideToolbar();
        }, 250);
    }

    liveDoubleClick() {
        if (this.timerClick)
            clearTimeout(this.timerClick);
        this.showMultipleScreen();
    }

    getLiveHeight(): number {
        return this.liveHeight();
    }

    isAudioListeningSupported(): boolean {
        if (this.cameraSelected === null)
            return false;
        return (this.cameraSelected as CameraSettings).audioListening;
    }

    isPtzPanTiltSupported(): boolean {
        if (this.cameraSelected === null)
            return false;
        return Utils.hasCapability((this.cameraSelected as CameraSettings).ptzCapabilities, PtzCapability.MoveRel);
    }

    isPtzPresetsSupported(): boolean {
        if (this.cameraSelected === null)
            return false;
        return Utils.hasCapability((this.cameraSelected as CameraSettings).ptzCapabilities, PtzCapability.GotoPresets);
    }

    isLedOnSupported(): boolean {
        if (this.cameraSelected === null)
            return false;
        return Utils.hasCapability((this.cameraSelected as CameraSettings).ptzCapabilities, PtzCapability.LedOn);
    }

    isLedOffSupported(): boolean {
        if (this.cameraSelected === null)
            return false;
        return Utils.hasCapability((this.cameraSelected as CameraSettings).ptzCapabilities, PtzCapability.LedOff);
    }

    isLedAutoSupported(): boolean {
        if (this.cameraSelected === null)
            return false;
        return Utils.hasCapability((this.cameraSelected as CameraSettings).ptzCapabilities, PtzCapability.LedAuto);
    }

    showMultipleScreen() {
        if (this.cameras == null || this.cameras.length <= 1)
            return;
        const queryParams: Params = {};
        const tag = StorageUtils.getLiveTag();
        if (tag != null)
            queryParams['tag'] = tag;
        if (document.documentElement.scrollTop > 0)
            queryParams['bottom'] = 'yes';
        this.router.navigate(['/livem'], Object.keys(queryParams).length ? { queryParams } : undefined);
    }

    showHideJoystick() {
        // console.log('showHideJoystick()');
        this.nippleShown = !this.nippleShown;
        if (this.nippleShown) {
            this.initJoystick();
        } else {
            // nipplejs 1.x breaks its listeners on second destroy()
            this.nipple.destroy();
            this.nipple = null;
        }
    }

    recRequestRunning = false;
    readonly presets = [1, 2, 3, 4, 5, 6, 7, 8];
    // Pan/tilt button icon of tinyCam Monitor app (ic_camera_control_white_24dp)
    readonly JOYSTICK_ICON_PATH = 'M9,12C9,11.19 9.3,10.5 9.89,9.89C10.5,9.3 11.19,9 12,9C12.81,9 13.5,9.3 14.11,9.89C14.7,10.5 15,11.19 15,12C15,12.81 14.7,13.5 14.11,14.11C13.5,14.7 12.81,15 12,15C11.19,15 10.5,14.7 9.89,14.11C9.3,13.5 9,12.81 9,12M5.53,8.44L7.31,10.22L5.53,12L7.31,13.78L5.53,15.56L2,12L5.53,8.44M8.44,18.47L10.22,16.69L12,18.47L13.78,16.69L15.56,18.47L12,22L8.44,18.47M18.47,15.56L16.69,13.78L18.47,12L16.69,10.22L18.47,8.44L22,12L18.47,15.56M15.56,5.53L13.78,7.31L12,5.53L10.22,7.31L8.44,5.53L12,2L15.56,5.53Z';
    // Icons of tinyCam Monitor app (ic_video_camera_fill_white_20dp, ic_video_camera_slash_fill_white_20dp)
    // Audio receive on/off icons of tinyCam Monitor app (ic_speaker_high_fill_white_20dp, ic_speaker_x_fill_white_20dp)
    readonly AUDIO_ON_ICON_PATH = 'M160,32.25L160,223.69a8.29,8.29 0,0 1,-3.91 7.18,8 8,0 0,1 -9,-0.56l-65.57,-51A4,4 0,0 1,80 176.16L80,79.84a4,4 0,0 1,1.55 -3.15l65.57,-51a8,8 0,0 1,10 0.16A8.27,8.27 0,0 1,160 32.25ZM60,80L32,80A16,16 0,0 0,16 96v64a16,16 0,0 0,16 16L60,176a4,4 0,0 0,4 -4L64,84A4,4 0,0 0,60 80ZM186.77,100.84a8,8 0,0 0,-0.72 11.3,24 24,0 0,1 0,31.72 8,8 0,1 0,12 10.58,40 40,0 0,0 0,-52.88A8,8 0,0 0,186.74 100.84ZM227.66,74.67a8,8 0,1 0,-11.92 10.66,64 64,0 0,1 0,85.34 8,8 0,1 0,11.92 10.66,80 80,0 0,0 0,-106.66Z';
    readonly AUDIO_OFF_ICON_PATH = 'M245.66,146.34a8,8 0,0 1,-11.32 11.32L216,139.31l-18.34,18.35a8,8 0,0 1,-11.32 -11.32L204.69,128l-18.35,-18.34a8,8 0,0 1,11.32 -11.32L216,116.69l18.34,-18.35a8,8 0,0 1,11.32 11.32L227.31,128ZM60,80L32,80A16,16 0,0 0,16 96v64a16,16 0,0 0,16 16L60,176a4,4 0,0 0,4 -4L64,84A4,4 0,0 0,60 80ZM157.15,25.85a8,8 0,0 0,-10 -0.16l-65.57,51A4,4 0,0 0,80 79.84v96.32a4,4 0,0 0,1.55 3.15l65.57,51a8,8 0,0 0,9 0.56,8.29 8.29,0 0,0 3.91,-7.18L160.03,32.25A8.27,8.27 0,0 0,157.12 25.85Z';
    readonly REC_ON_ICON_PATH = 'M192,72L192,184a16,16 0,0 1,-16 16L32,200a16,16 0,0 1,-16 -16L16,72A16,16 0,0 1,32 56L176,56A16,16 0,0 1,192 72ZM250,72.25a8.23,8.23 0,0 0,-6.63 1.22L209.78,95.86A4,4 0,0 0,208 99.19v57.62a4,4 0,0 0,1.78 3.33l33.78,22.52a8,8 0,0 0,8.58 0.19,8.33 8.33,0 0,0 3.86,-7.17L256,80A8,8 0,0 0,250 72.25Z';
    readonly REC_OFF_ICON_PATH = 'M256,80.23v95.45a8.33,8.33 0,0 1,-3.86 7.17,8 8,0 0,1 -8.58,-0.19l-33.78,-22.52a4,4 0,0 1,-1.78 -3.33V99.19a4,4 0,0 1,1.78 -3.32l33.78,-22.53a8,8 0,0 1,9.73 0.66A8.23,8.23 0,0 1,256 80.23ZM53.92,34.62A8,8 0,1 0,42.08 45.38L51.73,56H32A16,16 0,0 0,16 72V184a16,16 0,0 0,16 16H182.64l19.44,21.38a8,8 0,1 0,11.84 -10.76ZM185,155.07a4,4 0,0 0,7 -2.7V72a16,16 0,0 0,-16 -16H104a4,4 0,0 0,-3 6.69Z';

    // Recording control is for admins only. Old servers don't send recording status and return 404 on request.
    isRecordingSupported(): boolean {
        return this.cameraSelected !== null && this.loginService.login.isAdmin();
    }

    startStopRecording() {
        const camera = this.cameraSelected as CameraSettings;
        const start = !this.status.recordingWeb;
        this.recRequestRunning = true;
        this.sendHttpGetRequest(`/api/v1/${start ? 'start' : 'stop'}_recording?cameraId=${camera.id}`)
            .subscribe({
                next: () => {
                    this.recRequestRunning = false;
                    // Camera could be switched while waiting
                    if (this.cameraSelected === camera) {
                        this.status.recordingWeb = start;
                    }
                    this.changeDetectorRef.markForCheck();
                    this.snackBar.open(start ? `Recording started` : `Recording stopped`, null, {
                        duration: 3000,
                    });
                },
                error: (e: HttpErrorResponse) => {
                    this.recRequestRunning = false;
                    this.changeDetectorRef.markForCheck();
                    const message = typeof e.error === 'string' && e.error.length > 0 ? e.error : e.message;
                    this.snackBar.open(`Failed to ${start ? 'start' : 'stop'} recording. ${message}`, null, {
                        duration: 6000,
                    });
                }
            });
    }

    showHideAudio() {
        // console.log('showHideJoystick()');
        this.audioShown = !this.audioShown;
    }

    initJoystick() {
        this.nipple = nipplejs.create({
            zone: this.joystickEl().nativeElement,
            size: 150,
            mode: 'static',
            restOpacity: 0.7,
            position: {right: '20%', bottom: '20%'}
        });
  
        this.nipple.on('dir:up', function () {
            this.moveUp(false);
        }.bind(this))

        this.nipple.on('dir:down', function () {
            this.moveDown(false);
        }.bind(this))

        this.nipple.on('dir:left', function () {
            this.moveLeft(false);
        }.bind(this))

        this.nipple.on('dir:right', function () {
            this.moveRight(false);
        }.bind(this))

        this.nipple.on('end', function () {
            this.moveStop();
        }.bind(this));
    }

    ngOnInit() {
        super.ngOnInit();
        this.startUpdateTimer(100);
        // Check if '/live?bottom'
        this.activatedRoute.queryParams.subscribe((params: Params) => {
            let bottom = params['bottom'];
            if (bottom)
                this.scrollBottom();
            // '/live?tag=<name>' from navigation rail for tag with a single camera.
            // Page is reused if another tag is selected while it is opened.
            if (params['tag'] !== undefined && this.allCameras != null)
                this.applyTag();
        });
    }

    ngOnDestroy() {
        super.ngOnDestroy();
        this.stopUpdateTimer();
        if (this.controlsTimer)
            clearTimeout(this.controlsTimer);
    }

    openInfoDialog() {
        this.dialog.open(LiveInfoDialogComponent);
    }

    openSetPresetDialog() {
        let dialog = this.dialog.open(LiveSetPresetDialogComponent);
        dialog.afterClosed().subscribe(result => {
            if (result > -1)
                this.setPreset(result);
        });
    }

    // toggleFullScreen() {
    //    Utils.toggleFullScreen(this.liveEl.nativeElement);
    // }

    getRtspUrl() {
        const httpBase = this.loginService.server.url || window.location.origin;
        const rtspBase = httpBase.replace(/^https?:\/\//, 'rtsp://');
        return `${rtspBase}/axis-media/media.amp?cameraId=${(this.cameraSelected as CameraSettings).id}&token=${this.loginService.login.token}`;
    }

    getMjpegUrl() {
        const httpBase = this.loginService.server.url || window.location.origin;
        return `${httpBase}/axis-cgi/mjpg/video.cgi?cameraId=${(this.cameraSelected as CameraSettings).id}&token=${this.loginService.login.token}`;
    }

    shareRtspLiveStream() {
        this.dialog.open(LiveShareRtspDialogComponent, {
            data: { rtspUrl: this.getRtspUrl(), mjpegUrl: this.getMjpegUrl() },
            width: '900px',
            maxWidth: '90vw'
        });
    }

    sendCameraMotionEvent() {
        this.sendHttpGetRequest(`/api/v1/trigger_motion?cameraId=${(this.cameraSelected as CameraSettings).id}`)
            .subscribe({
                next: () => {
                    this.snackBar.open(`Motion event triggered`, null, {
                        duration: 4000,
                    })
                }
            });
    }

    sendHttpGetRequest(request: string): Observable<any> {
        //console.log(`Request ${request}`);
        return this.genericService.getRequest(this.loginService.server, this.loginService.login, request);
    }

    moveUp(showTip: boolean) {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_MOVE}=0,100`)
            .subscribe({
                next: () => {
                    if (showTip) this.snackBar.open(`Move up`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    moveDown(showTip: boolean) {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_MOVE}=0,-100`)
            .subscribe({
                next: () => {
                    if (showTip) this.snackBar.open(`Move down`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    moveLeft(showTip: boolean) {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_MOVE}=-100,0`)
            .subscribe({
                next: () => {
                    if (showTip) this.snackBar.open(`Move left`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    moveRight(showTip: boolean) {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_MOVE}=100,0`)
            .subscribe({
                next: () => {
                    if (showTip) this.snackBar.open(`Move right`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    moveStop() {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_MOVE}=0,0`)
            .subscribe();
    }

    ledOn() {
        this.sendHttpGetRequest(`${this.REQUEST_LED}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_ACTION}=L1:-100`)
            .subscribe({
                next: () => {
                    this.snackBar.open(`LED On`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    ledOff() {
        this.sendHttpGetRequest(`${this.REQUEST_LED}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_ACTION}=L1:-0`)
            .subscribe({
                next: () => {
                    this.snackBar.open(`LED Off`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    ledAuto() {
        this.sendHttpGetRequest(`${this.REQUEST_LED}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_ACTION}=L1:-50`)
            .subscribe({
                next: () => {
                    this.snackBar.open(`LED Auto`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    zoomIn() {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_ZOOM}=100`)
            .subscribe({
                next: () => {
                    this.snackBar.open(`Zoom In`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    zoomOut() {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_ZOOM}=-100`)
            .subscribe({
                next: () => {
                    this.snackBar.open(`Zoom Out`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    zoomStop() {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_ZOOM}=0`)
            .subscribe();
    }
  
    focusNear() {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_FOCUS}=100`)
            .subscribe({
                next: () => {
                    this.snackBar.open(`Focus Near`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    focusFar() {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_FOCUS}=-100`)
            .subscribe({
                next: () => {
                    this.snackBar.open(`Focus Far`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    focusStop() {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_FOCUS}=0`)
            .subscribe();
    }

    irisOpen() {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_IRIS}=100`)
            .subscribe({
                next: () => {
                    this.snackBar.open(`Iris Open`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    irisClose() {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_IRIS}=-100`)
            .subscribe({
                next: () => {
                    this.snackBar.open(`Iris Close`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    irisStop() {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_CONT_IRIS}=0`)
            .subscribe();
    }

    gotoPreset(preset: number) {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_GOTO_PRESET}=${preset}`)
            .subscribe({
                next: () => {
                    this.snackBar.open(`Preset ${preset}`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    setPreset(preset: number) {
        this.sendHttpGetRequest(`${this.REQUEST_PTZ}?cameraId=${(this.cameraSelected as CameraSettings).id}&${this.PARAM_SET_PRESET}=${preset}`)
            .subscribe({
                next: () => {
                    this.snackBar.open(`Saved preset ${preset}`, null, {
                        duration: 3000,
                    })
                }
            });
    }

    private getCameraIndex(camera: CameraSettings): number {
        let i = 0;
        for (let camera of this.cameras) {
            if (camera == this.cameraSelected)
                return i;
            i++;
        }
        return 0;
    }

    showCurrentCamera() {
        this.snackBar.open(`Camera '${(this.cameraSelected as CameraSettings).name}'`, null, {
            duration: 3000,
        });
    }

    switchPrevCamera(showTip: boolean) {
        let index = this.getCameraIndex((this.cameraSelected as CameraSettings));
        if (--index >= 0) {
            this.cameraSelected = this.cameras[index];
            if (showTip)
                this.showCurrentCamera();
        }
    }

    switchNextCamera(showTip: boolean) {
        let index = this.getCameraIndex((this.cameraSelected as CameraSettings));
        if (++index < this.cameras.length) {
            this.cameraSelected = this.cameras[index];
            if (showTip)
                this.showCurrentCamera();
        }
    }

    handleKeyDown(event: KeyboardEvent) {
        if (event.repeat) return;
        // console.log("Key down: " + event.key);
        switch(event.key) {
            // Browser exits Fullscreen API mode on Escape itself
            case "Escape": if (this.pseudoFullScreen()) this.toggleFullScreen(); break;
            case "ArrowUp": this.scrollTop(); event.preventDefault(); break;
            case "ArrowDown": this.scrollBottom(); event.preventDefault(); break;
            case "ArrowLeft": this.switchPrevCamera(true); break;
            case "ArrowRight": this.switchNextCamera(true); break;
            case "a": this.moveLeft(true); break;
            // case "ArrowLeft": this.moveLeft(); break;
            case "d": this.moveRight(true); break;
            // case "ArrowRight": this.moveRight(); break;
            case "w": this.moveUp(true); break;
            case "s": this.moveDown(true); break;
            case "1": this.gotoPreset(1); break;
            case "2": this.gotoPreset(2); break;
            case "3": this.gotoPreset(3); break;
            case "4": this.gotoPreset(4); break;
            case "5": this.gotoPreset(5); break;
            case "6": this.gotoPreset(6); break;
            case "7": this.gotoPreset(7); break;
            case "8": this.gotoPreset(8); break;
            case "9": this.gotoPreset(9); break;
            case "=": this.zoomIn(); break;
            case "-": this.zoomOut(); break;
            case "f": this.focusFar(); break;
            case "n": this.focusNear(); break;
            case "o": this.irisOpen(); break;
            case "c": this.irisClose(); break;
            case " ": this.showHideToolbar(); event.preventDefault(); break;
        };
    }

    handleKeyUp(event: KeyboardEvent) {
        // console.log("Key up: " + event.key);
        switch(event.key) {
            case "ArrowLeft":
            case "ArrowRight":
            case "a":
            case "s":
            case "d":
            case "w": this.moveStop(); break;
            // case "ArrowLeft":
            // case "ArrowRight": this.moveStop(); break;
            case "=":
            case "-": this.zoomStop(); break;
            case "f":
            case "n": this.focusStop(); break;
            case "o":
            case "c": this.irisStop(); break;
        }
    }

    scrollTop() {
        // Scroll to top
        window.scrollTo({
            top: 0,
            left: 0,
            behavior: 'smooth'
        });
    }

    scrollBottom() {
        // Scroll to bottom
        window.scrollTo({
            top: 10000,
            left: 0,
            behavior: 'smooth'
        });
    }

    showHideToolbar() {
      console.log('showHideToolbar(): ' + document.documentElement.scrollTop);
      if (document.documentElement.scrollTop > 0)
          this.scrollTop();
      else
          this.scrollBottom();
    }

    onSelected(camera: CameraSettings): void {
        // Check if joystick and shown and remove it
        this.nippleShown = false;
        if (this.nipple) {
            this.nipple.destroy();
            this.nipple = null;
        }
        this.audioShown = false;
        // Previous camera status (motion, recording, battery) is not shown till the next status update
        this.status = new Status();
        super.onSelected(camera);
        if (this.timerSubscription)
            this.startUpdateTimer(100);
    }

    // All cameras, cameras of the selected tag are shown
    private allCameras: CameraSettings[] = null;

    // Cameras of the tag selected in navigation rail, as in app single camera view
    override processCamList(cameras: CameraSettings[]) {
        this.allCameras = cameras;
        super.processCamList(CameraSettings.filterByTag(cameras, StorageUtils.getLiveTag()));
    }

    // Selected tag changed, shows camera selected in navigation rail
    private applyTag() {
        this.cameras = CameraSettings.filterByTag(this.allCameras, StorageUtils.getLiveTag());
        const camId = StorageUtils.getLastCameraSelected();
        const camera = this.cameras.find(c => c.id === camId) ?? this.cameras[0];
        if (camera != null && camera !== this.cameraSelected) {
            this.cameraSelected = camera;
            this.onSelected(camera);
        }
        this.changeDetectorRef.markForCheck();
    }

    processStatus(status: Status) {
        this.status = status;
        this.changeDetectorRef.markForCheck();
        // this.backgroundMode = status.backgroundMode;
        // this.streamProfile = status.streamProfile;
        // this.powerSafeMode = status.powerSafeMode;
        // this.notifications = status.notifications;
        if (this.timerSubscription)
            this.startUpdateTimer(3000);
    }

    processStatusError(error: HttpErrorResponse) {
        if (this.timerSubscription)
            this.startUpdateTimer(10000);
    }

    private startUpdateTimer(timeout: number) {
        console.log(`startUpdateTimer(timeout=${timeout})`);
        if (this.timerSubscription)
            clearTimeout(this.timerSubscription);
        this.timerSubscription = setTimeout(() => {
            if (this.cameraSelected != null) {
                const cameraId = (this.cameraSelected as CameraSettings).id;
                this.statusService
                    .getStatusCamera(this.loginService.server, this.loginService.login, cameraId)
                    .subscribe({
                        next: (status) => {
                            if ((this.cameraSelected as CameraSettings)?.id === cameraId)
                                this.processStatus(status);
                            else if (this.timerSubscription)
                                this.startUpdateTimer(100);
                        },
                        error: (e) => this.processStatusError(e)
                    });
            } else if (this.timerSubscription) {
                // Camera list is still loading, retry until a camera is selected
                this.startUpdateTimer(500);
            }
        }, timeout);
    }

    private stopUpdateTimer() {
        console.log("stopUpdateTimer()");
        if (this.timerSubscription)
            clearTimeout(this.timerSubscription);
        this.timerSubscription = null;
    }

}

