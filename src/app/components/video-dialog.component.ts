import { Component, ChangeDetectorRef, OnInit, AfterViewInit, ElementRef, ChangeDetectionStrategy, inject, viewChild } from '@angular/core';
import { MatDialog, MatDialogTitle, MatDialogClose, MAT_DIALOG_DATA } from '@angular/material/dialog';

import videojs from 'video.js';
import { MatIconButton } from '@angular/material/button';

export interface VideoDialogData {
    title: string;
    videoUrl: string;
    imageUrl?: string;
}

@Component({
    selector: 'video-dialog',
    template: `
    <table style="border-spacing:3px;border-collapse:separate;width:100%;">
      <tr>
        <td width="90%">
          <div mat-dialog-title style="margin: auto; font: var(--mat-sys-title-medium);">{{data.title}}
            @if (videoError) {
              <span style="color:red">Video loading error!</span>
            }</div>
          </td>
          <td width="10%" style="text-align:right;">
            <button mat-icon-button mat-dialog-close><i class="fas fa-times" aria-hidden="true"></i></button>
          </td>
        </tr>
      </table>
    
        <!-- Player fills the box. Box height is limited, so the dialog never gets a scrollbar. -->
      <div class="video-box" [style.aspect-ratio]="aspectRatio">
        <video animate.enter="app-fade-in" #component id='mp4video' class="video-js vjs-default-skin vjs-big-play-centered"
          controls (error)="handleVideoError()" (playing)="handleVideoPlaying()" poster="{{data.imageUrl}}"
          data-setup='{"playbackRates": [0.1, 0.5, 1, 2, 5]}'>
        </video>
      </div>
    `,
    styles: [`
    .video-box {
      width: 100%;
      /* Leaves space for the title and dialog paddings */
      max-height: calc(100vh - 160px);
      /* With aspect-ratio, min-height: auto is the content height, which overrides max-height */
      min-height: 0;
      overflow: hidden;
      background: #000;
    }
    `],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatDialogTitle, MatIconButton, MatDialogClose]
})
export class VideoDialogComponent implements OnInit, AfterViewInit {
    readonly data: VideoDialogData = inject(MAT_DIALOG_DATA);
    readonly componentEl = viewChild<ElementRef>('component');

    player: any;
    videoError = false;
    // Updated from video size when loaded
    aspectRatio = '16 / 9';

    private readonly changeDetectorRef = inject(ChangeDetectorRef);

    constructor(public dialog: MatDialog) {
        this.player = false;
    }

    handleVideoError() {
        console.error('Video loading error');
        this.videoError = true;
    }

    handleVideoPlaying() {
        this.videoError = false;
    }

    ngOnInit() {
    }

    ngAfterViewInit() {
      // console.log('ngAfterViewInit');
        // const self = this;
        // Fluid mode made the dialog flicker: video height depends on the dialog width, which changes
        // when the vertical scrollbar appears/disappears. Player fills the box of limited height instead.
        this.player = videojs(document.getElementById('mp4video'), { fill: true });
        this.player.on('loadedmetadata', () => {
            const w = this.player.videoWidth();
            const h = this.player.videoHeight();
            if (w > 0 && h > 0) {
                this.aspectRatio = `${w} / ${h}`;
                this.changeDetectorRef.markForCheck();
            }
        });
        // console.log(this.player);
        this.player.muted(true);
        this.player.src({
            src: this.data.videoUrl,
            type: "video/mp4"
        });
        this.player.play();

        // this.player.on('timeupdate', () => {
        //   let hasDVR = false;
        //   let duration = Math.floor(this.getDuration(this.player) * 1000);
        //   let time;
        //   let seekPercent;
        //   // this.player.controls(true);
        //   console.log(this.player.currentTime(), this.getDuration(this.player));
        // });
    }

    // ngOnDestroy() {
    //   console.log('onDestroy');
    //   this.player.pause();
    // }

    // openDialog() {
    //     this.dialog.open(VideoDialogComponent);
    // }

}
