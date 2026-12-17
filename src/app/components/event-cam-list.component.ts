import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CamListSelectionComponent } from './cam-list-selection.component';
import { MatCard } from '@angular/material/card';
import { MatButtonToggleGroup, MatButtonToggle } from '@angular/material/button-toggle';
import { MatFormField } from '@angular/material/input';
import { MatSelect, MatOption, MatSelectTrigger } from '@angular/material/select';
import { EventListComponent } from './event-list.component';

@Component({
    selector: 'event-cam-list',
    styles: [`
    .events-camera {
      flex: 1 1 210px;
      min-width: 180px;
      max-width: 390px;
    }
    .events-type {
      flex: 0 0 110px;
    }
    .events-cloud {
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
              <event-list [type]="typeSelected" [cameraId]="selectedCameraId" [tag]="selectedTag" [cameras]="cameras">
                @if (smbAccess) {
                  <mat-form-field class="events-type" subscriptSizing="dynamic">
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
                  <mat-form-field color="accent" class="events-camera" subscriptSizing="dynamic">
                    <mat-select [(value)]="cameraSelected" (selectionChange)="onSelected($event.value)" placeholder="Camera events">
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
                  @if (selectedCameraCloudAccess && !smbAccess) {
                    <mat-button-toggle-group class="events-cloud" [(value)]="typeSelected">
                      <mat-button-toggle value="local">Local</mat-button-toggle>
                      <mat-button-toggle value="cloud">Cloud</mat-button-toggle>
                    </mat-button-toggle-group>
                  }
                }
              </event-list>
            </div>
          } @else {
            <mat-card style="padding: 10px">No cameras added.</mat-card>
          }
        </div>
      } @else {
        <mat-card style="padding: 10px">Loading cameras list...</mat-card>
      }
    
    </div>
    `,
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatCard, MatButtonToggleGroup, MatButtonToggle, MatFormField, MatSelect, MatOption, MatSelectTrigger, EventListComponent]
})

export class EventCamListComponent extends CamListSelectionComponent {

    ngOnInit() {
        this.allCamerasSupport = true;
        super.ngOnInit();
    }

}
