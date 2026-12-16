import { Component, OnInit, ChangeDetectionStrategy, input, ChangeDetectorRef, inject } from '@angular/core';
import { LoginService, GenericService } from '../services';
import { MatDialog, MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { VideoDialogComponent, VideoDialogData } from './video-dialog.component';
import { EventRecord } from '../models';
import Utils from "../utils";
import { Observable } from 'rxjs';
import { MatCard, MatCardContent } from '@angular/material/card';
import { NgStyle } from '@angular/common';
import { MatButton } from '@angular/material/button';
import { MatTooltip } from '@angular/material/tooltip';
import { TimeAgoPipe, CalendarTimePipe } from '../pipes/time.pipes';

@Component({
    template: `
    <h2 mat-dialog-title>Delete event</h2>
    <mat-dialog-content class="mat-typography">
      Are you sure you want to delete this event?
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [mat-dialog-close]="false">Cancel</button>
      <button mat-raised-button color="warn" [mat-dialog-close]="true">Delete</button>
    </mat-dialog-actions>
    `,
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, MatButton]
})
class DeleteEventDialogComponent {}

// <video> tag is shown only for Chrome/Firefox/Safari browsers. Not shown for IE.
// For Chrome browser only first 5 events are shown as <video>,
// the rest one are <image> (preventing too many active sockets issue).
@Component({
    selector: 'event',
    // animations: [
    //     trigger('animate', [
    //         transition('* => fadeIn', [
    //             animate(150, keyframes([
    //                 style({opacity: 0, offset: 0}),
    //                 style({opacity: 1, offset: 1})
    //             ]))
    //         ])
    //   ])
    // ],
    // animations: [animateFactory(150, 0, 'ease-in')],
    styles: [`
    .event-image {
      display: block;
      width: 300px;
      min-height: 168px;
      background: #616161;
    }
    /* display: block overrides [hidden] attribute */
    .event-image[hidden], .event-video[hidden] {
      display: none;
    }
    .middle {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      -ms-transform: translate(-50%, -50%);
    }
    .circle:hover {
      opacity: 0;
    }
    .circle {
      position: absolute;
      background-color: #000000;
      width: 80px;
      height: 80px;
      border-radius: 50%;
      transition: .5s ease;
    }
    .event-image-container:hover {
    }
    .event-image-container {
      position: relative;
      max-width: 300px;
      transition: .5s ease;
    }
    .event-video {
      /* Inline video adds a baseline gap below, card grew on hover */
      display: block;
      background: #616161;
      width: 300px;
      /* Video of other aspect ratio than preview is letterboxed */
      object-fit: contain;
    }
    .preloadProgress {
      background: #616161;
      left: 0;
      position: absolute;
      bottom: 0;
      height: 4px;
      transition: width .8s ease;
      -webkit-transition: width .8s ease;
      z-index: 2
    }
    .img {
      position: relative;
      display: block;
    }
    .img:hover {
      cursor: pointer;
    }
    /* Preview, event info and actions (vertically centered at the right, below text on narrow screens) */
    .container {
      display: flex;
      flex-wrap: wrap;
      align-items: stretch;
      gap: 12px 20px;
      padding: 4px 4px;
    }
    .details {
      flex: 1 1 200px;
      min-width: 0;
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 12px 20px;
    }
    .right {
      flex: 1 1 200px;
      min-width: 0;
    }
    .actions {
      display: flex;
      flex: none;
      gap: 15px;
      align-self: center;
      padding-right: 16px;
    }
`],
    template: `
  <div animate.enter="app-fade-in">
    @if (!eventDeleted) {
      <mat-card>
        <mat-card-content [ngStyle]="{'background-color': eventPinned ? 'var(--app-pinned)' : ''}">
          <div class="container" >
            <div (click)="openDialog()" class="left img" (mouseleave)="videoPlaying=false; videoLoading=false; loadedPercent=0;">
              @if (autoplayOnHover) {
                <div>
                  <div class="event-image-container" [hidden]="videoPlaying" (mouseenter)="startPlayer($event)" (mouseleave)="stopProgressBar()">
                    <img class="event-image" alt="Video" src="{{getEventImageUrl()}}" [hidden]="imageFailed" (load)="onImageLoad(true)" (error)="onImageLoad(false)" />
                    <!-- Placeholder of the same size instead of broken image -->
                    @if (imageFailed) {
                      <div class="event-image"></div>
                    }
                    <!-- Play icon is shown only if there is no preview -->
                    @if (!imageLoaded) {
                      <div class="middle circle" [ngStyle]="{'opacity': 0.5 - loadedPercent / 100}">
                        <div class="middle">
                          <i class="fas fa-play-circle fa-5x" style="color:white;"></i>
                        </div>
                      </div>
                    }
                  </div>
                  @if (videoLoading) {
                    <div class="preloadProgress" [ngStyle]="{'width': loadedPercent + 'px'}"></div>
                  }
                  <!-- <div class="marker-overlays">10</div> -->
                  @if (videoPlaying || videoLoading) {
                    <video [hidden]="!videoPlaying"
                      class="event-video" [style.height.px]="previewHeight" autoplay muted [muted]="true" playsinline preload="auto" (mouseleave)="stopPlayer($event)" poster="{{imageUrl}}" (canplaythrough)="videoLoaded($event)">
                      <source src="{{getEventVideoUrl()}}" type="video/mp4">
                      Your browser does not support the video tag.
                    </video>
                  }
                </div>
              }
              @if (!autoplayOnHover) {
                <div>
                  <div class="event-image-container">
                    <img class="event-image" src="{{imageUrl}}" [hidden]="imageFailed" (load)="onImageLoad(true)" (error)="onImageLoad(false)"/>
                    @if (imageFailed) {
                      <div class="event-image"></div>
                    }
                    @if (!imageLoaded) {
                      <div class="middle circle" style="opacity: 0.5;">
                        <div class="middle">
                          <i class="fas fa-play-circle fa-5x" style="color:white;"></i>
                        </div>
                      </div>
                    }
                  </div>
                </div>
              }
            </div>
            <div class="details">
              <div class="right">
                <div>
                  <span style="color:var(--app-text);font-weight:bold;">{{number() + 1}}. @if (cameraName()) {{{cameraName()}} · }{{getEventTitle()}}</span>
                  @if (eventPinned) {
                    <span class="app-chip" style="margin-left:10px; background-color:#0D47A1">Pinned</span>
                  }
                  @if (getEventTitleHint() != null) {
                    <span class="app-chip" style="margin-left:10px; background-color:{{getEventTitleHintColor()}}">{{getEventTitleHint()}}</span>
                  }
                  <div class="app-text-dark-secondary">
                    @if (isThisHour()) {
                      <div >
                        {{getLocalDateTime() | timeAgo}}
                      </div>
                    } @else {
                      @if (isLessThenTwoDays()) {
                        <div >
                          {{getLocalDateTime() | calendarTime}}
                        </div>
                      } @else {
                        {{getLocalDateTimeFormatted()}}
                      }
                    }
                  </div>
                </div>
              </div>
              @if (actionCommands()) {
                <div class="actions">
                  @if (eventPinned) {
                    <button mat-flat-button (click)="pinUnpinEvent(false)" matTooltip="Unpin event"><i class="fas fa-thumbtack fa-lg"></i></button>
                  } @else {
                    <button mat-raised-button (click)="pinUnpinEvent(true)" matTooltip="Pin event"><i class="fas fa-thumbtack fa-lg"></i></button>
                  }
                  <button mat-raised-button (click)="deleteEvent()" matTooltip="Delete event"><i class="fas fa-trash fa-lg"></i></button>
                </div>
              }
            </div>
          </div>
        </mat-card-content>
      </mat-card>
    }
  </div>
  `,
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatCard, MatCardContent, NgStyle, MatButton, MatTooltip, TimeAgoPipe, CalendarTimePipe]
})
//<mat-card-content [ngStyle]="{'background-color': (eventPinned ? '#112233' : 'none')}">

export class EventComponent implements OnInit {

    // Zoneless: async updates must mark the view for check
    private readonly changeDetectorRef = inject(ChangeDetectorRef);

    autoplayOnHover = false;
    // Event preview image loaded. Play icon is shown over the image placeholder otherwise.
    imageLoaded = false;
    imageFailed = false;
    // Height of preview image (or placeholder) replaced by video on hover
    previewHeight: number | null = null;

    onImageLoad(loaded: boolean) {
        this.imageLoaded = loaded;
        this.imageFailed = !loaded;
    }
    videoPlaying = false;
    videoLoading = false;
    private timerSubscription;
    private timerSubscriptionStartedTime;
    loadedPercent = 0;
    private initTime = 0;
    eventDeleted = false;
    eventPinned = false;

    constructor(
        private loginService: LoginService,
        private genericService: GenericService,
        private snackBar: MatSnackBar,
        public dialog: MatDialog) {
    }

    readonly event = input<EventRecord>(undefined);
    readonly number = input<number>(undefined);
    // Shown for events of all cameras, null otherwise
    readonly cameraName = input<string | null>(null);
    readonly actionCommands = input<boolean>(undefined);

    ngOnInit() {
        this.autoplayOnHover = true;//Utils.isBrowserFirefox();
        this.initTime = new Date().getTime();
        this.updateEventPinned();
    }

    private updateEventPinned() {
        // /api/v1/get_file?file=/Terrace/2020-09-20%2014.38.56%20613sec%20person_pin.mp4
        this.eventPinned = this.event().video.indexOf('_pin.mp4') > -1;
    }

    ngOnDestroy() {
        this.stopProgressBar();
    }

    getEventTitle(): string {
        const event = this.event();
        if (event.motion === undefined) {
            return 'Recording - ' + Utils.humanReadableDuration(event.duration);
        } else {
            return 'Motion - ' + Utils.humanReadableDuration(event.duration);
        }
    }

    getEventTitleHint(): string {
        const event = this.event();
        if (event.motion === undefined)
            return null;
        // Capitalize first letter
        return event.motion.charAt(0).toUpperCase() + event.motion.slice(1);
    }

    getEventTitleHintColor(): string {
        return Utils.getEventColor(this.event());
    }

    getEventImageUrl(): string {
        const event = this.event();
        if (event.image !== undefined) {
            if (event.image.startsWith('http')) {
                return event.image;
            } else {
                const char = event.image.indexOf('?') == -1 ? '?' : '&';
                return `${this.loginService.server.url}${event.image}${char}token=${this.loginService.login.token}`;
            }
        } else {
            return `assets/img/placeholder.png`;
        }
    }

    getEventVideoUrl(): string {
        const event = this.event();
        if (event.video !== undefined) {
            if (event.video.startsWith("http")) {
                return `${event.video}`;
            } else {
                const char = event.video.indexOf('?') == -1 ? '?' : '&';
                return `${this.loginService.server.url}${event.video}${char}token=${this.loginService.login.token}`;
            }
        }
    }

    getLocalDateTime(): Date {
        return new Date(this.event().time);
        // return new Date(this.date).toLocaleString();
    }

    getLocalDateTimeFormatted(): string {
        return new Date(this.event().time).toLocaleString();
    }

    getUtcNow(): Date {
        var now = new Date();
        return new Date(now.getTime() + now.getTimezoneOffset() * 60000);
    }

    videoLoaded(event): void {
        // console.log("videoLoaded()");
        this.stopProgressBar();
        this.videoLoading = false;
        this.videoPlaying = true;
    }

    private startProgressBar(): void {
        // console.log("startProgressBar()");
        // if (this.timerSubscription)
        //     this.timerSubscription.unsubscribe();
        // let timer = Observable.timer(0, 100).take(50); // 5 sec
        // this.timerSubscription = timer.subscribe(t => this.loadedPercent = Math.min(t * 10, 500));
        // this.loadedPercent = 0;
        this.timerSubscriptionStartedTime = Date.now();
        this.startProgressBarTimer();
    }

    private startProgressBarTimer() {
      // console.log("startProgressBarTimer()");
      if (this.timerSubscription)
          clearTimeout(this.timerSubscription);
      this.timerSubscription = setTimeout(() => {
        //this.loadedPercent = 500;
          let t = (Date.now() - this.timerSubscriptionStartedTime) / 1000;
          this.loadedPercent = Math.min(t * 30, 300); // progress bar width in px, as preview width
          this.changeDetectorRef.markForCheck();
          // console.log('Time: ' + t);
          if (this.timerSubscriptionStartedTime > 0 && this.loadedPercent < 300)
              this.startProgressBarTimer();
      }, 100);
    }

    stopProgressBar(): void {
        // console.log("stopProgressBar()");
        // if (this.timerSubscription)
        //     this.timerSubscription.unsubscribe();
        if (this.timerSubscription)
            clearTimeout(this.timerSubscription);
        this.timerSubscriptionStartedTime = 0;
        this.timerSubscription = null;
        this.loadedPercent = 0;
    }

    startPlayer(event): void {
        //console.log("startPlayer()");
        // var target = event.target || event.srcElement;
        // Video takes the same height as the preview, so the card height doesn't change
        const target = event.target as HTMLElement;
        if (target && target.offsetHeight > 0)
            this.previewHeight = target.offsetHeight;
        this.videoLoading = true;
        this.startProgressBar();
        //target.hidden = true;
        //target.play();
        // HACK: Preventing Chrome loading keeping connection for video elements.
        // http://stackoverflow.com/questions/16137381/html5-video-element-request-stay-pending-forever-on-chrome
        // if (this.browserChrome && new Date().getTime() - this.initTime > 5000) {
        //     this.windowRef.nativeWindow.stop();
        //     this.imageUrl = this.imageUrl;
        // }
    }

    stopPlayer(event): void {
        //console.log("stopPlayer()");
        var target = event.target || event.srcElement;
        target.pause();
        this.videoPlaying = false;
    }

    // config: MatDialogConfig = {
        // disableClose: false,
        // hasBackdrop: false,
        // backdropClass: '',
        // width: '',
        // height: '',
        // position: {
        //   top: '',
        //   bottom: '',
        //   left: '',
        //   right: ''
        // },
        // data: {
        //   message: 'Jazzy jazz jazz'
        // }
    // };

    isThisHour() {
        return this.initTime - new Date(this.event().time).getTime() < 1800000;
    }

    isLessThenTwoDays() {
        return this.initTime - new Date(this.event().time).getTime() < 86400000; // 2 days in msec
    }

    // From '/api/v1/get_file?file=/Doorbell/2020-09-20%2017.15.55%2043sec%20person.mp4'
    // To '/Doorbell/2020-09-20%2017.15.55%2043sec%20person.mp4'
    getPlainFilename(filename: string): string {
        return filename.replace("/api/v1/get_file?file=", "");
    }

    deleteEvent() {
        this.dialog.open(DeleteEventDialogComponent).afterClosed().subscribe((confirmed: boolean) => {
            if (!confirmed) return;
            const url = `/param.cgi?action=delete&root.Filename=${this.getPlainFilename(this.event().video)}`;
            this.sendHttpGetRequest(url)
                .subscribe({
                    next: () => {
                        this.eventDeleted = true;
                        this.changeDetectorRef.markForCheck();
                        this.snackBar.open('Event deleted', null, {
                            duration: 4000
                        });
                    }
                });
        });
    }

    pinUnpinEvent(pin: boolean) {
        console.log(`pinEvent(pin=${pin})`);
        const ch = pin ? 'pin' : 'unpin';
        const url = `/param.cgi?action=${ch}&root.Filename=${this.getPlainFilename(this.event().video)}`;
        this.sendHttpGetRequest(url)
            .subscribe({
                next: () => {
                    if (pin) {
                        const event = this.event();
                        event.video = event.video.replace('.mp4', '_pin.mp4');
                        event.image = event.image.replace('.mp4', '_pin.mp4');
                    } else {
                        const event = this.event();
                        event.video = event.video.replace('_pin.mp4', '.mp4');
                        event.image = event.image.replace('_pin.mp4', '.mp4');
                    }
                    this.eventPinned = pin;
                    this.changeDetectorRef.markForCheck();
                    this.snackBar.open(`Event ${ch}ned`, null, {
                        duration: 4000,
                    })
                }
             });
      }

    sendHttpGetRequest(request: string): Observable<any> {
        return this.genericService.getRequest(this.loginService.server, this.loginService.login, request);
    }

    openDialog() {
        // console.log("openDialog()");
        // this.stopPlayer(event);
        this.videoPlaying = false;
        // const config = {
        //   width: '100%',
        // };
        const title = (this.cameraName() ? this.cameraName() + ' · ' : '') + this.getEventTitle();
        const data: VideoDialogData = {
            title: (title == null ? "" : title) +
                " (" + this.getLocalDateTimeFormatted() + ")",//'Duration - ' + (this.duration / 1000).toFixed() + ' sec';
            videoUrl: this.getEventVideoUrl(),
            //imageUrl: this.getEventImageUrl(),
        };
        this.dialog.open(VideoDialogComponent, { data, width: '80vw', maxWidth: '80vw' });
    }

}
