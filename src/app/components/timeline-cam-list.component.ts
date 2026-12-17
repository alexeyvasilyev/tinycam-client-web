import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CamListSelectionComponent } from './cam-list-selection.component';
import { CameraSettings } from '../models';
import { MatCard } from '@angular/material/card';
import { MatButtonToggleGroup, MatButtonToggle } from '@angular/material/button-toggle';
import { MatFormField } from '@angular/material/input';
import { MatSelect, MatOption, MatSelectTrigger } from '@angular/material/select';
import { TimelineComponent } from './timeline.component';
import { RouterLink } from '@angular/router';

@Component({
    selector: 'timeline-cam-list',
    styles: [`
    .timeline-toolbar {
      margin: 10px 10px 12px;
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      gap: 12px;
      overflow-x: auto;
      overflow-y: hidden;
      scrollbar-width: none;
    }
    .timeline-camera {
      flex: 1 1 210px;
      min-width: 180px;
      max-width: 390px;
    }
    .timeline-type {
      flex: 0 0 110px;
    }
    .timeline-cloud {
      flex: none;
    }
    .tag-option {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .tag-badge {
      display: inline-block;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      box-sizing: border-box;
      border-radius: 9px;
      color: #ffffff;
      font-size: 11px;
      line-height: 18px;
      text-align: center;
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
              @if (cameras.length > 1 || smbAccess) {
                <div class="timeline-toolbar">
                  @if (smbAccess) {
                  <mat-form-field class="timeline-type" subscriptSizing="dynamic">
                    <mat-select [(value)]="typeSelected" (selectionChange)="onTypeSelected($event.value)" aria-label="Type">
                      <mat-option value="local">Local</mat-option>
                      <mat-option value="smb">SMB</mat-option>
                      @if (selectedCameraCloudAccess) {
                        <mat-option value="cloud">Cloud</mat-option>
                      }
                    </mat-select>
                  </mat-form-field>
                  }
                  @if (cameras.length > 1) {
                  <mat-form-field color="accent" class="timeline-camera" subscriptSizing="dynamic">
                    <mat-select [(value)]="cameraSelected" (selectionChange)="onSelected($event.value)" placeholder="Camera timeline">
                      <mat-select-trigger>
                        @if (selectedTagItem; as tag) {
                          <span class="tag-option">
                            <span>{{tag.name}}</span>
                            <span class="tag-badge" [style.background]="tag.color">{{tag.count}}</span>
                          </span>
                        } @else {
                          {{selectedCameraName}}
                        }
                      </mat-select-trigger>
                      <mat-option [value]="-1">All cameras</mat-option>
                      @for (tag of tags; track tag.name) {
                        <mat-option [value]="tag.name">
                          <span class="tag-option">
                            <span>{{tag.name}}</span>
                            <span class="tag-badge" [style.background]="tag.color">{{tag.count}}</span>
                          </span>
                        </mat-option>
                      }
                      @for (camera of cameras; track camera) {
                        <mat-option [value]="camera">
                          {{getCameraName(camera)}}
                        </mat-option>
                      }
                    </mat-select>
                  </mat-form-field>
                  }
                  @if (selectedCameraCloudAccess && !smbAccess && cameras.length > 1) {
                    <mat-button-toggle-group class="timeline-cloud" [(value)]="typeSelected">
                      <mat-button-toggle value="local">Local</mat-button-toggle>
                      <mat-button-toggle value="cloud">Cloud</mat-button-toggle>
                    </mat-button-toggle-group>
                  }
                </div>
              }
              <timeline [selectedCameraId]="timelineCameraId" [cameras]="timelineCameras" [multipleTimeline]="timelineMultiple" [type]="typeSelected"></timeline>
            </div>
          } @else {
            <mat-card>No cameras added. Please add cameras via <a routerLink="/account">Account</a> tab or via <a href="https://tinycammonitor.com/">tinyCam Monitor</a> Android app.</mat-card>
          }
        </div>
      } @else {
        <mat-card style="padding: 10px">Loading cameras list...</mat-card>
      }
    
    </div>
    `,
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatCard, MatButtonToggleGroup, MatButtonToggle, MatFormField, MatSelect, MatOption, MatSelectTrigger, TimelineComponent, RouterLink]
})

export class TimelineCamListComponent extends CamListSelectionComponent {

    timelineCameras: CameraSettings[] = [];
    timelineCameraId: number | undefined = undefined;
    timelineMultiple = false;

    ngOnInit() {
        this.allCamerasSupport = true;
        super.ngOnInit();
    }

    override camerasLoaded() {
        super.camerasLoaded();
        this.updateTimelineSelection();
    }

    override onSelected(camera: CameraSettings | number | string): void {
        super.onSelected(camera);
        this.updateTimelineSelection();
    }

    private updateTimelineSelection() {
        if (typeof this.cameraSelected === 'string') {
            this.timelineCameras = CameraSettings.filterByTag(this.cameras, this.cameraSelected);
            this.timelineMultiple = this.timelineCameras.length > 1;
            this.timelineCameraId = this.timelineCameras[0]?.id;
        } else if (this.cameraSelected === -1) {
            this.timelineCameras = this.cameras ?? [];
            this.timelineMultiple = true;
            this.timelineCameraId = undefined;
        } else {
            this.timelineCameras = this.cameras ?? [];
            this.timelineMultiple = false;
            this.timelineCameraId = this.selectedCameraId;
        }
    }

}
